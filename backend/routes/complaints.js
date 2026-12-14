const express = require('express');
const mongoose = require('mongoose');
const Complaint = require('../models/Complaint');
const User = require('../models/User');
const Team = require('../models/Team');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');
const { CATEGORIES, STATUSES, PRIORITIES } = require('../models/Complaint');
const { protect, authorizeRoles } = require('../middleware/auth');
const { uploadMultipleImages } = require('../middleware/upload');
const { uploadBufferToCloudinary } = require('../config/cloudinary');

const router = express.Router();

function parsePagination(query) {
  if (query.limit === undefined && query.page === undefined) return null;
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 100);
  return { page, limit, skip: (page - 1) * limit };
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildComplaintFilter(baseFilter, query) {
  const filter = { ...baseFilter };
  if (query.status && STATUSES.includes(query.status)) {
    filter.status = query.status;
  }
  if (query.category && CATEGORIES.includes(query.category)) {
    filter.category = query.category;
  }
  if (query.priority && PRIORITIES.includes(query.priority)) {
    filter.priority = query.priority;
  }
  if (query.search && query.search.trim()) {
    const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
    filter.$or = [{ title: regex }, { description: regex }, { address: regex }];
  }
  return filter;
}

function getDefaultDueDate(priority) {
  const days = priority === 'Urgent' ? 2 : priority === 'Normal' ? 5 : 7;
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

const ASSIGNED_TEAM_POPULATE = {
  path: 'assignedTeam',
  select: 'name category workers',
  populate: { path: 'workers', select: 'name phone' },
};

async function populateFullComplaint(doc) {
  await doc.populate('createdBy', 'name email phone');
  await doc.populate('assignedTo', 'name phone');
  await doc.populate('completionUploadedBy', 'name phone');
  await doc.populate('verifiedBy', 'name');
  await doc.populate('verifiedTeamMembers', 'name phone');
  await doc.populate(ASSIGNED_TEAM_POPULATE);
  return doc;
}

async function getWorkerTaskFilter(workerId) {
  const teamIds = await Team.find({ workers: workerId }).distinct('_id');
  return { $or: [{ assignedTo: workerId }, { assignedTeam: { $in: teamIds } }] };
}

async function isWorkerAssigned(workerId, complaint) {
  const directId = complaint.assignedTo?._id || complaint.assignedTo;
  if (directId && directId.toString() === workerId.toString()) return true;

  const teamId = complaint.assignedTeam?._id || complaint.assignedTeam;
  if (!teamId) return false;
  const team = await Team.findById(teamId).select('workers');
  return Boolean(team && team.workers.some((wId) => wId.toString() === workerId.toString()));
}

async function notifyAssignedParty(complaint, message) {
  if (complaint.assignedTo) {
    await notifyUser(complaint.assignedTo._id || complaint.assignedTo, complaint._id, message);
    return;
  }
  if (complaint.assignedTeam) {
    const teamId = complaint.assignedTeam._id || complaint.assignedTeam;
    const team = await Team.findById(teamId).select('workers');
    if (team && team.workers.length > 0) {
      await Promise.all(
        team.workers.map((wId) => notifyUser(wId, complaint._id, message))
      );
    }
  }
}

async function notifyUser(userId, complaintId, message) {
  if (!userId) return;
  const target = await User.findById(userId).select('notificationsEnabled');
  if (!target || target.notificationsEnabled === false) return;
  await Notification.create({ user: userId, complaint: complaintId, message });
}

async function notifyAdmins(complaintId, message) {
  const admins = await User.find({
    role: 'admin',
    notificationsEnabled: { $ne: false },
  }).select('_id');
  if (admins.length === 0) return;
  await Notification.insertMany(
    admins.map((admin) => ({
      user: admin._id,
      complaint: complaintId,
      message,
    }))
  );
}

async function logActivity(actor, action, details, targetId = '') {
  try {
    await ActivityLog.create({
      actor: actor?._id || null,
      actorName: actor?.name || 'System',
      actorRole: actor?.role || 'system',
      action,
      details,
      targetId: targetId ? String(targetId) : '',
    });
  } catch {
    // Non-blocking audit log
  }
}

/**
 * POST /api/complaints
 * Customer submits a new safety complaint with photo and GPS coordinates.
 */
router.post(
  '/',
  protect,
  authorizeRoles('customer'),
  uploadMultipleImages('photos', 3),
  async (req, res) => {
    try {
      const { title, category, description, address, lat, lng } = req.body;

      if (!CATEGORIES.includes(category)) {
        return res.status(400).json({ message: 'Please select a valid safety category.' });
      }
      if (!title || title.trim().length < 4) {
        return res.status(400).json({ message: 'Title must be at least 4 characters long.' });
      }
      if (!description || description.trim().length < 10) {
        return res.status(400).json({ message: 'Description must be at least 10 characters long.' });
      }

      const parsedLat = Number(lat);
      const parsedLng = Number(lng);
      if (
        lat === undefined ||
        lng === undefined ||
        Number.isNaN(parsedLat) ||
        Number.isNaN(parsedLng) ||
        parsedLat < -90 ||
        parsedLat > 90 ||
        parsedLng < -180 ||
        parsedLng > 180
      ) {
        return res.status(400).json({ message: 'Please pin the issue location on the map.' });
      }

      const files = req.files || [];
      if (files.length < 1 || files.length > 3) {
        return res.status(400).json({ message: 'Please upload 1 to 3 photos of the problem.' });
      }

      const photoUrls = await Promise.all(
        files.map((file) => uploadBufferToCloudinary(file.buffer, 'safehood/complaints'))
      );

      const complaint = await Complaint.create({
        title: title.trim(),
        category,
        description: description.trim(),
        address: (address || '').trim(),
        photoUrl: photoUrls[0],
        photos: photoUrls,
        location: { lat: parsedLat, lng: parsedLng },
        status: 'Reported',
        createdBy: req.user._id,
        statusHistory: [
          {
            status: 'Reported',
            changedBy: req.user._id,
            note: 'Complaint reported by citizen',
          },
        ],
      });

      await notifyAdmins(
        complaint._id,
        `New complaint reported: "${complaint.title}" by ${req.user.name}.`
      );
      await logActivity(
        req.user,
        'REPORT_CREATED',
        `Reported "${complaint.title}" (${complaint.category})`,
        complaint._id
      );

      return res.status(201).json({
        message: 'Complaint reported successfully!',
        complaint,
      });
    } catch (error) {
      console.error('Create complaint error:', error);
      return res.status(500).json({
        message: error.message || 'Failed to submit complaint. Please try again.',
      });
    }
  }
);

/**
 * GET /api/complaints
 * Admin fetches all complaints with optional search/filter/sort.
 */
router.get('/', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const filter = buildComplaintFilter({}, req.query);
    const sortDir = req.query.sort === 'oldest' ? 1 : -1;
    const paging = parsePagination(req.query);

    const query = Complaint.find(filter)
      .populate('createdBy', 'name email phone')
      .populate('assignedTo', 'name phone')
      .populate('completionUploadedBy', 'name phone')
      .populate('verifiedBy', 'name')
      .populate('verifiedTeamMembers', 'name phone')
      .populate(ASSIGNED_TEAM_POPULATE)
      .sort({ createdAt: sortDir });

    if (paging) {
      const [totalCount, complaints] = await Promise.all([
        Complaint.countDocuments(filter),
        query.skip(paging.skip).limit(paging.limit),
      ]);
      const totalPages = Math.max(1, Math.ceil(totalCount / paging.limit));
      return res.status(200).json({
        complaints,
        totalCount,
        page: paging.page,
        totalPages,
        hasMore: paging.skip + complaints.length < totalCount,
      });
    }

    const complaints = await query;
    return res.status(200).json({ complaints });
  } catch (error) {
    console.error('Fetch all complaints error:', error);
    return res.status(500).json({ message: 'Failed to load complaints.' });
  }
});

/**
 * GET /api/complaints/mine
 * Customer fetches their own reported complaints with search/filter/sort.
 */
router.get('/mine', protect, authorizeRoles('customer'), async (req, res) => {
  try {
    const filter = buildComplaintFilter({ createdBy: req.user._id }, req.query);
    const sortDir = req.query.sort === 'oldest' ? 1 : -1;
    const paging = parsePagination(req.query);

    const query = Complaint.find(filter)
      .populate('assignedTo', 'name phone')
      .populate('completionUploadedBy', 'name phone')
      .populate('verifiedBy', 'name')
      .populate('verifiedTeamMembers', 'name phone')
      .populate(ASSIGNED_TEAM_POPULATE)
      .sort({ createdAt: sortDir });

    if (paging) {
      const [totalCount, complaints] = await Promise.all([
        Complaint.countDocuments(filter),
        query.skip(paging.skip).limit(paging.limit),
      ]);
      const totalPages = Math.max(1, Math.ceil(totalCount / paging.limit));
      return res.status(200).json({
        complaints,
        totalCount,
        page: paging.page,
        totalPages,
        hasMore: paging.skip + complaints.length < totalCount,
      });
    }

    const complaints = await query;
    return res.status(200).json({ complaints });
  } catch (error) {
    console.error('Fetch my complaints error:', error);
    return res.status(500).json({ message: 'Failed to load your complaints.' });
  }
});

/**
 * GET /api/complaints/assigned
 * Worker fetches only tasks assigned to them, sorted Urgent -> Normal -> Low and due date.
 */
router.get('/assigned', protect, authorizeRoles('worker'), async (req, res) => {
  try {
    const workerFilter = await getWorkerTaskFilter(req.user._id);
    const queryFilter = buildComplaintFilter({}, req.query);
    const combinedFilter =
      Object.keys(queryFilter).length > 0
        ? { $and: [workerFilter, queryFilter] }
        : workerFilter;
    const paging = parsePagination(req.query);

    const allComplaints = await Complaint.find(combinedFilter)
      .populate('createdBy', 'name phone')
      .populate('assignedTo', 'name phone')
      .populate('completionUploadedBy', 'name phone')
      .populate('verifiedBy', 'name')
      .populate('verifiedTeamMembers', 'name phone')
      .populate(ASSIGNED_TEAM_POPULATE)
      .sort({ createdAt: -1 });

    const priorityRank = { Urgent: 1, Normal: 2, Low: 3 };
    allComplaints.sort((a, b) => {
      const pDiff = (priorityRank[a.priority] || 9) - (priorityRank[b.priority] || 9);
      if (pDiff !== 0) return pDiff;
      if (a.dueDate && b.dueDate) return new Date(a.dueDate) - new Date(b.dueDate);
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

    if (paging) {
      const totalCount = allComplaints.length;
      const complaints = allComplaints.slice(paging.skip, paging.skip + paging.limit);
      const totalPages = Math.max(1, Math.ceil(totalCount / paging.limit));
      return res.status(200).json({
        complaints,
        totalCount,
        page: paging.page,
        totalPages,
        hasMore: paging.skip + complaints.length < totalCount,
      });
    }

    return res.status(200).json({ complaints: allComplaints });
  } catch (error) {
    console.error('Fetch assigned tasks error:', error);
    return res.status(500).json({ message: 'Failed to load assigned tasks.' });
  }
});

/**
 * GET /api/complaints/stats
 * Live database stats for User, Admin (including Users & Employees + analytics), and Worker.
 */
router.get('/stats', protect, async (req, res) => {
  try {
    let filter = {};
    if (req.user.role === 'customer') {
      filter = { createdBy: req.user._id };
    } else if (req.user.role === 'worker') {
      filter = await getWorkerTaskFilter(req.user._id);
    }

    const complaints = await Complaint.find(filter).select(
      'status priority category createdAt updatedAt dueDate completionPhotoUrl'
    );

    const total = complaints.length;
    const reported = complaints.filter((c) => c.status === 'Reported').length;
    const verified = complaints.filter((c) => c.status === 'Verified').length;
    const inProgress = complaints.filter((c) => c.status === 'In Progress').length;
    const resolved = complaints.filter((c) => c.status === 'Resolved').length;
    const pending = total - resolved;
    const urgent = complaints.filter((c) => c.priority === 'Urgent').length;

    const byStatus = {};
    STATUSES.forEach((s) => {
      byStatus[s] = 0;
    });

    const byCategory = {};
    CATEGORIES.forEach((cat) => {
      byCategory[cat] = 0;
    });

    complaints.forEach((c) => {
      if (byStatus[c.status] !== undefined) byStatus[c.status] += 1;
      if (byCategory[c.category] !== undefined) byCategory[c.category] += 1;
    });

    const responseData = {
      total,
      reported,
      verified,
      inProgress,
      resolved,
      pending,
      urgent,
      byStatus,
      byCategory,
    };

    if (req.user.role === 'admin') {
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

      const [totalUsers, totalEmployees, usersThisWeek, employeesThisWeek] =
        await Promise.all([
          User.countDocuments({ role: 'customer' }),
          User.countDocuments({ role: 'worker' }),
          User.countDocuments({ role: 'customer', createdAt: { $gte: sevenDaysAgo } }),
          User.countDocuments({ role: 'worker', createdAt: { $gte: sevenDaysAgo } }),
        ]);

      const newToday = complaints.filter(
        (c) => new Date(c.createdAt) >= startOfToday
      ).length;
      const needsVerify = reported;
      const resolvedThisWeek = complaints.filter(
        (c) => c.status === 'Resolved' && new Date(c.updatedAt) >= sevenDaysAgo
      ).length;

      // Average days to resolve
      const resolvedList = complaints.filter((c) => c.status === 'Resolved');
      const avgResolveDays =
        resolvedList.length > 0
          ? Number(
              (
                resolvedList.reduce(
                  (sum, c) => sum + (new Date(c.updatedAt) - new Date(c.createdAt)),
                  0
                ) /
                resolvedList.length /
                (1000 * 60 * 60 * 24)
              ).toFixed(1)
            )
          : 0;

      // 7-day trend
      const weeklyTrend = [];
      for (let i = 6; i >= 0; i--) {
        const day = new Date();
        day.setHours(0, 0, 0, 0);
        day.setDate(day.getDate() - i);
        const nextDay = new Date(day);
        nextDay.setDate(nextDay.getDate() + 1);

        const count = complaints.filter((c) => {
          const d = new Date(c.createdAt);
          return d >= day && d < nextDay;
        }).length;

        weeklyTrend.push({
          label: day.toLocaleDateString('en-US', { weekday: 'short' }),
          count,
        });
      }

      responseData.totalUsers = totalUsers;
      responseData.totalEmployees = totalEmployees;
      responseData.usersThisWeek = usersThisWeek;
      responseData.employeesThisWeek = employeesThisWeek;
      responseData.newToday = newToday;
      responseData.needsVerify = needsVerify;
      responseData.resolvedThisWeek = resolvedThisWeek;
      responseData.avgResolveDays = avgResolveDays;
      responseData.weeklyTrend = weeklyTrend;
    }

    if (req.user.role === 'worker') {
      const now = new Date();
      const twoDaysLater = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
      responseData.completed = complaints.filter(
        (c) => c.status === 'Resolved' || Boolean(c.completionPhotoUrl)
      ).length;
      responseData.verifiedCount = resolved;
      responseData.overdueCount = complaints.filter(
        (c) => c.status !== 'Resolved' && c.dueDate && new Date(c.dueDate) < now
      ).length;
      responseData.dueSoonCount = complaints.filter(
        (c) =>
          c.status !== 'Resolved' &&
          c.dueDate &&
          new Date(c.dueDate) >= now &&
          new Date(c.dueDate) <= twoDaysLater
      ).length;
    }

    return res.status(200).json(responseData);
  } catch (error) {
    console.error('Fetch stats error:', error);
    return res.status(500).json({ message: 'Failed to load dashboard stats.' });
  }
});

/**
 * GET /api/complaints/activity
 * Admin fetches recent audit log entries ("who did what, when").
 */
router.get('/activity', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const logs = await ActivityLog.find().sort({ createdAt: -1 }).limit(50);
    return res.status(200).json({ logs });
  } catch (error) {
    console.error('Fetch activity log error:', error);
    return res.status(500).json({ message: 'Failed to load activity log.' });
  }
});

/**
 * GET /api/complaints/map
 * Returns complaint pins visible on the Map View:
 * - Admin: all complaints
 * - Worker: active/assigned tasks ordered for Day Route Map
 * - Customer: all neighbourhood complaints (stops duplicate reports)
 */
router.get('/map', protect, async (req, res) => {
  try {
    let filter = {};
    if (req.user.role === 'worker') {
      const workerFilter = await getWorkerTaskFilter(req.user._id);
      filter = { ...workerFilter, status: { $ne: 'Resolved' } };
    }

    const complaints = await Complaint.find(filter)
      .select('title category status priority location address createdAt dueDate createdBy')
      .sort({ createdAt: -1 })
      .limit(200);

    if (req.user.role === 'worker') {
      const priorityRank = { Urgent: 1, Normal: 2, Low: 3 };
      complaints.sort(
        (a, b) => (priorityRank[a.priority] || 9) - (priorityRank[b.priority] || 9)
      );
    }

    return res.status(200).json({ complaints });
  } catch (error) {
    console.error('Fetch map complaints error:', error);
    return res.status(500).json({ message: 'Failed to load map pins.' });
  }
});

/**
 * GET /api/complaints/:id
 * Fetch full details of one complaint.
 */
router.get('/:id', protect, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid complaint ID.' });
    }

    const complaint = await Complaint.findById(id)
      .populate('createdBy', 'name email phone')
      .populate('assignedTo', 'name phone')
      .populate('completionUploadedBy', 'name phone')
      .populate('verifiedBy', 'name')
      .populate('verifiedTeamMembers', 'name phone')
      .populate(ASSIGNED_TEAM_POPULATE)
      .populate('statusHistory.changedBy', 'name role');

    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found.' });
    }

    const isAdmin = req.user.role === 'admin';
    const isOwner = complaint.createdBy?._id?.toString() === req.user._id.toString();
    const isAssignedWorker =
      req.user.role === 'worker' && (await isWorkerAssigned(req.user._id, complaint));

    if (!isAdmin && !isOwner && !isAssignedWorker) {
      // Allow customers viewing public map pins without exposing reporter phone/email
      if (req.user.role === 'customer') {
        const publicView = complaint.toObject();
        if (publicView.createdBy) {
          publicView.createdBy = { _id: publicView.createdBy._id, name: publicView.createdBy.name };
        }
        return res.status(200).json({ complaint: publicView });
      }
      return res.status(403).json({ message: 'You do not have permission to view this complaint.' });
    }

    return res.status(200).json({ complaint });
  } catch (error) {
    console.error('Fetch complaint detail error:', error);
    return res.status(500).json({ message: 'Failed to load complaint details.' });
  }
});

/**
 * PATCH /api/complaints/:id/verify
 * Admin quick-verifies a Reported complaint and sets priority.
 */
router.patch('/:id/verify', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { priority } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid complaint ID.' });
    }

    const complaint = await Complaint.findById(id);
    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found.' });
    }

    if (priority && PRIORITIES.includes(priority)) {
      complaint.priority = priority;
    }

    if (complaint.status === 'Reported') {
      complaint.status = 'Verified';
      if (!complaint.dueDate) {
        complaint.dueDate = getDefaultDueDate(complaint.priority);
      }
      complaint.statusHistory.push({
        status: 'Verified',
        changedBy: req.user._id,
        note: `Verified by ${req.user.name} (${complaint.priority} priority)`,
      });
    }

    await complaint.save();
    await populateFullComplaint(complaint);

    await notifyUser(
      complaint.createdBy?._id,
      complaint._id,
      `Your report "${complaint.title}" has been verified by Admin.`
    );
    await logActivity(
      req.user,
      'COMPLAINT_VERIFIED',
      `Verified "${complaint.title}" (${complaint.priority})`,
      complaint._id
    );

    return res.status(200).json({
      message: 'Complaint verified!',
      complaint,
    });
  } catch (error) {
    console.error('Verify complaint error:', error);
    return res.status(500).json({ message: 'Failed to verify complaint.' });
  }
});

/**
 * PATCH /api/complaints/:id/assign
 * Admin verifies complaint, sets priority & due date, and assigns EITHER:
 * - a whole Team (assignedTeam), OR
 * - a Single Worker (assignedTo) — never both at the same time.
 */
router.patch('/:id/assign', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { priority, assignedTo, assignedTeam, dueDate } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid complaint ID.' });
    }
    if (!PRIORITIES.includes(priority)) {
      return res.status(400).json({ message: 'Priority must be Urgent, Normal, or Low.' });
    }
    if (assignedTo && assignedTeam) {
      return res.status(400).json({
        message: 'Choose either a Team or a Single Worker — never both.',
      });
    }
    if (!assignedTo && !assignedTeam) {
      return res.status(400).json({
        message: 'Please select a Team or a Single Worker to assign.',
      });
    }

    const complaint = await Complaint.findById(id);
    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found.' });
    }
    if (complaint.status === 'Resolved') {
      return res.status(400).json({ message: 'Resolved complaints cannot be reassigned.' });
    }

    const previousStatus = complaint.status;
    const nextStatus = previousStatus === 'Reported' ? 'Verified' : previousStatus;
    let assigneeLabel = '';
    let teamDoc = null;
    let workerDoc = null;

    if (assignedTeam) {
      if (!mongoose.Types.ObjectId.isValid(assignedTeam)) {
        return res.status(400).json({ message: 'Invalid team selected.' });
      }
      teamDoc = await Team.findById(assignedTeam);
      if (!teamDoc) {
        return res.status(404).json({ message: 'Selected team not found.' });
      }
      complaint.assignedTeam = teamDoc._id;
      complaint.assignedTo = null;
      assigneeLabel = `team ${teamDoc.name}`;
    } else {
      if (!mongoose.Types.ObjectId.isValid(assignedTo)) {
        return res.status(400).json({ message: 'Invalid worker selected.' });
      }
      workerDoc = await User.findOne({ _id: assignedTo, role: 'worker' });
      if (!workerDoc) {
        return res.status(404).json({ message: 'Selected worker account not found.' });
      }
      complaint.assignedTo = workerDoc._id;
      complaint.assignedTeam = null;
      assigneeLabel = workerDoc.name;
    }

    complaint.priority = priority;
    complaint.status = nextStatus;
    complaint.dueDate = dueDate ? new Date(dueDate) : getDefaultDueDate(priority);
    complaint.statusHistory.push({
      status: nextStatus,
      changedBy: req.user._id,
      note:
        previousStatus === 'Reported'
          ? `Verified and assigned to ${assigneeLabel} (${priority} priority)`
          : `Assigned to ${assigneeLabel} (${priority} priority)`,
    });

    await complaint.save();
    await populateFullComplaint(complaint);

    if (teamDoc) {
      await Promise.all(
        (teamDoc.workers || []).map((wId) =>
          notifyUser(
            wId,
            complaint._id,
            `New team task (${teamDoc.name}): "${complaint.title}" (${priority} priority)`
          )
        )
      );
      await notifyUser(
        complaint.createdBy?._id,
        complaint._id,
        `Team assigned: ${teamDoc.name} will fix "${complaint.title}".`
      );
      await logActivity(
        req.user,
        'TEAM_ASSIGNED',
        `Assigned "${complaint.title}" to team ${teamDoc.name} (${priority})`,
        complaint._id
      );
    } else if (workerDoc) {
      await notifyUser(
        workerDoc._id,
        complaint._id,
        `New task assigned: "${complaint.title}" (${priority} priority)`
      );
      await notifyUser(
        complaint.createdBy?._id,
        complaint._id,
        `Worker assigned: ${workerDoc.name} will fix "${complaint.title}".`
      );
      await logActivity(
        req.user,
        'WORKER_ASSIGNED',
        `Assigned "${complaint.title}" to ${workerDoc.name} (${priority})`,
        complaint._id
      );
    }

    return res.status(200).json({
      message: teamDoc
        ? `Assigned to ${teamDoc.name}!`
        : `Assigned to ${workerDoc.name}!`,
      complaint,
    });
  } catch (error) {
    console.error('Assign complaint error:', error);
    return res.status(500).json({ message: 'Failed to assign complaint.' });
  }
});

/**
 * PATCH /api/complaints/:id/review
 * Admin reviews worker's completion photo: marks Resolved or rejects back to In Progress.
 */
router.patch('/:id/review', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { action, note } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid complaint ID.' });
    }
    if (!['resolve', 'rework'].includes(action)) {
      return res.status(400).json({ message: 'Action must be resolve or rework.' });
    }

    const complaint = await Complaint.findById(id);
    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found.' });
    }

    let teamDoc = null;
    if (action === 'resolve') {
      if (!complaint.completionPhotoUrl) {
        return res.status(400).json({
          message: 'Worker must upload a completion photo before marking Resolved.',
        });
      }
      if (complaint.assignedTeam) {
        teamDoc = await Team.findById(complaint.assignedTeam).select('name workers');
      }
      complaint.status = 'Resolved';
      complaint.rejectionNote = '';
      complaint.verifiedAt = new Date();
      complaint.verifiedBy = req.user._id;
      if (teamDoc) {
        complaint.teamVerified = true;
        complaint.verifiedTeamMembers = teamDoc.workers || [];
      } else {
        complaint.teamVerified = false;
        complaint.verifiedTeamMembers = [];
      }
      complaint.statusHistory.push({
        status: 'Resolved',
        changedBy: req.user._id,
        note:
          note?.trim() ||
          (teamDoc
            ? `Completion photo approved by Admin — entire team "${teamDoc.name}" (${teamDoc.workers.length} members) marked Verified`
            : 'Completion photo verified by Admin and marked Resolved'),
      });
    } else {
      const rejectMsg = note?.trim() || 'Photo is not clear, send again';
      complaint.status = 'In Progress';
      complaint.completionPhotoUrl = '';
      complaint.completionPhotos = [];
      complaint.completionUploadedBy = null;
      complaint.completionUploadedAt = null;
      complaint.teamVerified = false;
      complaint.verifiedAt = null;
      complaint.verifiedBy = null;
      complaint.verifiedTeamMembers = [];
      complaint.rejectionNote = rejectMsg;
      complaint.statusHistory.push({
        status: 'In Progress',
        changedBy: req.user._id,
        note: `Proof rejected by Admin: ${rejectMsg}`,
      });
    }

    await complaint.save();
    await populateFullComplaint(complaint);

    if (action === 'resolve') {
      await notifyUser(
        complaint.createdBy?._id,
        complaint._id,
        `Resolved — see photo! "${complaint.title}" has been fixed and verified.`
      );
      if (teamDoc) {
        const memberCount = (teamDoc.workers || []).length;
        await notifyAssignedParty(
          complaint,
          `Admin approved the completion photo for "${complaint.title}". All ${memberCount} members of ${teamDoc.name} are now Verified!`
        );
        await logActivity(
          req.user,
          'TEAM_VERIFIED',
          `Approved proof and verified entire team "${teamDoc.name}" (${memberCount} members) for "${complaint.title}"`,
          complaint._id
        );
      } else {
        await notifyAssignedParty(
          complaint,
          `Admin verified your completion photo for "${complaint.title}".`
        );
        await logActivity(
          req.user,
          'COMPLAINT_RESOLVED',
          `Approved proof and resolved "${complaint.title}"`,
          complaint._id
        );
      }
    } else {
      await notifyAssignedParty(
        complaint,
        `Proof rejected for "${complaint.title}": ${complaint.rejectionNote}`
      );
      await notifyUser(
        complaint.createdBy?._id,
        complaint._id,
        `Status update: "${complaint.title}" is back In Progress.`
      );
      await logActivity(
        req.user,
        'PROOF_REJECTED',
        `Requested new photo for "${complaint.title}": ${complaint.rejectionNote}`,
        complaint._id
      );
    }

    return res.status(200).json({
      message:
        action === 'resolve'
          ? teamDoc
            ? `Approved! Whole team "${teamDoc.name}" (${teamDoc.workers.length} members) is now Verified.`
            : 'Complaint marked as Resolved!'
          : 'Sent back to worker for clearer photo.',
      complaint,
    });
  } catch (error) {
    console.error('Review complaint error:', error);
    return res.status(500).json({ message: 'Failed to update review decision.' });
  }
});

/**
 * DELETE /api/complaints/:id
 * - Admin can delete any complaint
 * - Customer can delete ONLY their own complaint while status is still 'Reported'
 */
router.delete('/:id', protect, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid complaint ID.' });
    }

    const complaint = await Complaint.findById(id);
    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found.' });
    }

    const isAdmin = req.user.role === 'admin';
    const isOwner = complaint.createdBy?.toString() === req.user._id.toString();

    if (!isAdmin) {
      if (!isOwner) {
        return res.status(403).json({ message: 'You cannot delete another user’s report.' });
      }
      if (complaint.status !== 'Reported') {
        return res.status(403).json({
          message: 'You can only delete a report while its status is still Reported.',
        });
      }
    }

    await Notification.deleteMany({ complaint: complaint._id });
    await complaint.deleteOne();

    await logActivity(
      req.user,
      'COMPLAINT_DELETED',
      `Deleted complaint "${complaint.title}"`,
      id
    );

    return res.status(200).json({ message: 'Complaint deleted permanently.' });
  } catch (error) {
    console.error('Delete complaint error:', error);
    return res.status(500).json({ message: 'Failed to delete complaint.' });
  }
});

/**
 * PATCH /api/complaints/:id/start
 * Assigned worker marks a Verified task as In Progress.
 */
router.patch('/:id/start', protect, authorizeRoles('worker'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid complaint ID.' });
    }

    const complaint = await Complaint.findById(id);
    if (!complaint) {
      return res.status(404).json({ message: 'Complaint not found.' });
    }
    if (!(await isWorkerAssigned(req.user._id, complaint))) {
      return res.status(403).json({ message: 'This task is not assigned to you or your team.' });
    }
    if (complaint.status === 'Resolved') {
      return res.status(400).json({ message: 'This complaint is already Resolved.' });
    }

    if (complaint.status !== 'In Progress') {
      complaint.status = 'In Progress';
      complaint.rejectionNote = '';
      complaint.statusHistory.push({
        status: 'In Progress',
        changedBy: req.user._id,
        note: `Work started by ${req.user.name}`,
      });
      await complaint.save();

      await notifyUser(
        complaint.createdBy,
        complaint._id,
        `Work is now In Progress on "${complaint.title}".`
      );
      await logActivity(
        req.user,
        'TASK_STARTED',
        `Started work on "${complaint.title}"`,
        complaint._id
      );
    }

    await populateFullComplaint(complaint);

    return res.status(200).json({
      message: 'Task marked as In Progress!',
      complaint,
    });
  } catch (error) {
    console.error('Start task error:', error);
    return res.status(500).json({ message: 'Failed to start task.' });
  }
});

/**
 * POST /api/complaints/:id/complete
 * Assigned worker uploads a completion photo as proof.
 * Status stays "In Progress" while waiting for Admin verification.
 */
router.post(
  '/:id/complete',
  protect,
  authorizeRoles('worker'),
  uploadMultipleImages('completionPhotos', 3),
  async (req, res) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ message: 'Invalid complaint ID.' });
      }

      const complaint = await Complaint.findById(id);
      if (!complaint) {
        return res.status(404).json({ message: 'Complaint not found.' });
      }
      if (!(await isWorkerAssigned(req.user._id, complaint))) {
        return res.status(403).json({ message: 'This task is not assigned to you or your team.' });
      }
      if (complaint.status === 'Resolved') {
        return res.status(400).json({ message: 'This task is already Resolved.' });
      }

      const files = req.files || [];
      if (files.length < 1 || files.length > 3) {
        return res.status(400).json({
          message: 'Please select 1 to 3 completion proof photos.',
        });
      }

      const completionUrls = await Promise.all(
        files.map((file) => uploadBufferToCloudinary(file.buffer, 'safehood/completions'))
      );

      let assignedTeamDoc = null;
      if (complaint.assignedTeam) {
        assignedTeamDoc = await Team.findById(complaint.assignedTeam).select('name workers');
      }

      // Automatically move Verified -> In Progress if worker uploads proof directly
      if (complaint.status === 'Verified') {
        complaint.status = 'In Progress';
      }
      complaint.completionPhotoUrl = completionUrls[0];
      complaint.completionPhotos = completionUrls;
      complaint.completionUploadedBy = req.user._id;
      complaint.completionUploadedAt = new Date();
      complaint.teamVerified = false;
      complaint.verifiedAt = null;
      complaint.verifiedBy = null;
      complaint.verifiedTeamMembers = [];
      complaint.rejectionNote = '';
      complaint.statusHistory.push({
        status: 'In Progress',
        changedBy: req.user._id,
        note: assignedTeamDoc
          ? `Completion photo uploaded by ${req.user.name} and shared with team ${assignedTeamDoc.name} (waiting for Admin verification)`
          : `Completion photo uploaded by ${req.user.name} (waiting for Admin verification)`,
      });

      await complaint.save();
      await populateFullComplaint(complaint);

      await notifyAdmins(
        complaint._id,
        `Completion photo uploaded for "${complaint.title}" by ${req.user.name}${
          assignedTeamDoc ? ` (Team: ${assignedTeamDoc.name})` : ''
        }.`
      );
      await notifyUser(
        complaint.createdBy?._id,
        complaint._id,
        `Repair finished for "${complaint.title}" — waiting for Admin verification.`
      );
      if (assignedTeamDoc && assignedTeamDoc.workers.length > 0) {
        const teammates = assignedTeamDoc.workers.filter(
          (wId) => wId.toString() !== req.user._id.toString()
        );
        if (teammates.length > 0) {
          await Promise.all(
            teammates.map((wId) =>
              notifyUser(
                wId,
                complaint._id,
                `${req.user.name} uploaded the completion photo for "${complaint.title}" — shared with ${assignedTeamDoc.name}. Waiting for Admin verification.`
              )
            )
          );
        }
      }
      await logActivity(
        req.user,
        'PROOF_UPLOADED',
        `Uploaded completion proof for "${complaint.title}"${
          assignedTeamDoc ? ` (shared with team ${assignedTeamDoc.name})` : ''
        }`,
        complaint._id
      );

      return res.status(200).json({
        message: assignedTeamDoc
          ? `Completion photo uploaded and shared with ${assignedTeamDoc.name}! Admin will verify before marking Resolved.`
          : 'Completion photo uploaded! Admin will verify your photo before marking Resolved.',
        complaint,
      });
    } catch (error) {
      console.error('Upload completion photo error:', error);
      return res.status(500).json({ message: error.message || 'Failed to upload completion photo.' });
    }
  }
);

module.exports = router;
