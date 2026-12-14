const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Complaint = require('../models/Complaint');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');
const Team = require('../models/Team');
const { protect, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

const PHONE_REGEX = /^[6-9]\d{9}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * GET /api/users/workers
 * Admin fetches all management workers along with their active task count.
 */
router.get('/workers', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const [workers, teams, assignedComplaints] = await Promise.all([
      User.find({ role: 'worker' })
        .select('_id name email phone createdAt')
        .sort({ name: 1 }),
      Team.find().select('_id workers'),
      Complaint.find({
        $or: [{ assignedTo: { $ne: null } }, { assignedTeam: { $ne: null } }],
      }).select('assignedTo assignedTeam status'),
    ]);

    const teamMembersMap = {};
    teams.forEach((t) => {
      teamMembersMap[t._id.toString()] = (t.workers || []).map((id) => id.toString());
    });

    const activeCountMap = {};
    const verifiedCountMap = {};

    assignedComplaints.forEach((c) => {
      const targetMap = c.status === 'Resolved' ? verifiedCountMap : activeCountMap;
      if (c.assignedTo) {
        const wId = c.assignedTo.toString();
        targetMap[wId] = (targetMap[wId] || 0) + 1;
      } else if (c.assignedTeam) {
        const members = teamMembersMap[c.assignedTeam.toString()] || [];
        members.forEach((wId) => {
          targetMap[wId] = (targetMap[wId] || 0) + 1;
        });
      }
    });

    const workersWithCounts = workers.map((w) => ({
      _id: w._id,
      name: w.name,
      email: w.email,
      phone: w.phone,
      createdAt: w.createdAt,
      activeTasks: activeCountMap[w._id.toString()] || 0,
      verifiedTasks: verifiedCountMap[w._id.toString()] || 0,
    }));

    return res.status(200).json({ workers: workersWithCounts });
  } catch (error) {
    console.error('Fetch workers error:', error);
    return res.status(500).json({ message: 'Failed to load workers list.' });
  }
});

/**
 * POST /api/users/workers
 * Admin creates a new worker/employee account with Name, Email, Phone, Password.
 */
router.post('/workers', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;

    if (!name || name.trim().length < 2) {
      return res.status(400).json({ message: 'Worker name must be at least 2 characters.' });
    }

    const cleanEmail = (email || '').trim().toLowerCase();
    if (!EMAIL_REGEX.test(cleanEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const cleanPhone = (phone || '').replace(/\D/g, '');
    if (!PHONE_REGEX.test(cleanPhone)) {
      return res.status(400).json({
        message: 'Phone number must be 10 digits starting with 6, 7, 8, or 9.',
      });
    }

    if (!password || password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const existing = await User.findOne({
      $or: [{ email: cleanEmail }, { phone: cleanPhone }],
    });
    if (existing) {
      return res.status(400).json({
        message: `An account with this email or phone already exists (${existing.role}).`,
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const worker = await User.create({
      name: name.trim(),
      email: cleanEmail,
      phone: cleanPhone,
      password: hashedPassword,
      role: 'worker',
    });

    await ActivityLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: 'WORKER_CREATED',
      details: `Created worker account for ${worker.name} (${worker.email})`,
      targetId: worker._id.toString(),
    });

    return res.status(201).json({
      message: `Worker account created for ${worker.name}!`,
      worker: {
        _id: worker._id,
        name: worker.name,
        email: worker.email,
        phone: worker.phone,
        role: worker.role,
        activeTasks: 0,
        createdAt: worker.createdAt,
      },
    });
  } catch (error) {
    console.error('Create worker error:', error);
    return res.status(500).json({ message: 'Failed to create worker account.' });
  }
});

/**
 * DELETE /api/users/workers/:id
 * Admin deletes a worker account and unassigns their pending tasks.
 */
router.delete('/workers/:id', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid worker ID.' });
    }

    const worker = await User.findOne({ _id: id, role: 'worker' });
    if (!worker) {
      return res.status(404).json({ message: 'Worker account not found.' });
    }

    // Unassign pending complaints so they remain active for Admin to reassign
    await Complaint.updateMany(
      { assignedTo: worker._id, status: { $ne: 'Resolved' } },
      { $set: { assignedTo: null, status: 'Verified' } }
    );
    await Team.updateMany({}, { $pull: { workers: worker._id } });
    await Notification.deleteMany({ user: worker._id });
    await worker.deleteOne();

    await ActivityLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: 'WORKER_DELETED',
      details: `Deleted worker account: ${worker.name} (${worker.email})`,
      targetId: id,
    });

    return res.status(200).json({ message: `Worker ${worker.name} deleted.` });
  } catch (error) {
    console.error('Delete worker error:', error);
    return res.status(500).json({ message: 'Failed to delete worker.' });
  }
});

/**
 * GET /api/users/customers
 * Admin fetches all registered citizens (customers) with their report counts.
 */
router.get('/customers', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const search = (req.query.search || '').trim();
    const filter = { role: 'customer' };
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
    }

    const hasPaging = req.query.limit !== undefined || req.query.page !== undefined;
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const skip = (page - 1) * limit;

    const query = User.find(filter)
      .select('_id name email phone createdAt')
      .sort({ createdAt: -1 });

    const [totalCount, customers] = hasPaging
      ? await Promise.all([
          User.countDocuments(filter),
          query.skip(skip).limit(limit),
        ])
      : [null, await query];

    const counts = await Complaint.aggregate([
      { $group: { _id: '$createdBy', count: { $sum: 1 } } },
    ]);
    const countMap = {};
    counts.forEach((row) => {
      if (row._id) countMap[row._id.toString()] = row.count;
    });

    const list = customers.map((u) => ({
      _id: u._id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      createdAt: u.createdAt,
      reportCount: countMap[u._id.toString()] || 0,
    }));

    if (hasPaging) {
      const totalPages = Math.max(1, Math.ceil(totalCount / limit));
      return res.status(200).json({
        users: list,
        totalCount,
        page,
        totalPages,
        hasMore: skip + list.length < totalCount,
      });
    }

    return res.status(200).json({ users: list });
  } catch (error) {
    console.error('Fetch customers error:', error);
    return res.status(500).json({ message: 'Failed to load users list.' });
  }
});

/**
 * DELETE /api/users/customers/:id
 * Admin deletes a citizen user AND removes all their reported complaints.
 */
router.delete('/customers/:id', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid user ID.' });
    }

    const customer = await User.findOne({ _id: id, role: 'customer' });
    if (!customer) {
      return res.status(404).json({ message: 'User account not found.' });
    }

    const userComplaints = await Complaint.find({ createdBy: customer._id }).select('_id');
    const complaintIds = userComplaints.map((c) => c._id);

    await Complaint.deleteMany({ createdBy: customer._id });
    await Notification.deleteMany({
      $or: [{ user: customer._id }, { complaint: { $in: complaintIds } }],
    });
    await customer.deleteOne();

    await ActivityLog.create({
      actor: req.user._id,
      actorName: req.user.name,
      actorRole: req.user.role,
      action: 'USER_DELETED',
      details: `Deleted user ${customer.name} and ${complaintIds.length} report(s)`,
      targetId: id,
    });

    return res.status(200).json({
      message: `User ${customer.name} and ${complaintIds.length} report(s) deleted.`,
    });
  } catch (error) {
    console.error('Delete customer error:', error);
    return res.status(500).json({ message: 'Failed to delete user.' });
  }
});

/**
 * PATCH /api/users/me
 * Logged-in user updates profile details (name, phone) or settings (language, notifications).
 */
router.patch('/me', protect, async (req, res) => {
  try {
    const { name, phone, notificationsEnabled, language } = req.body;

    if (name !== undefined) {
      if (name.trim().length < 2) {
        return res.status(400).json({ message: 'Name must be at least 2 characters.' });
      }
      req.user.name = name.trim();
    }

    if (phone !== undefined) {
      const trimmed = phone.trim();
      if (trimmed !== '' && !PHONE_REGEX.test(trimmed.replace(/\D/g, ''))) {
        return res.status(400).json({
          message: 'Phone number must be 10 digits starting with 6, 7, 8, or 9.',
        });
      }
      req.user.phone = trimmed ? trimmed.replace(/\D/g, '') : '';
    }

    if (typeof notificationsEnabled === 'boolean') {
      req.user.notificationsEnabled = notificationsEnabled;
    }

    if (language !== undefined) {
      if (!['en', 'hi'].includes(language)) {
        return res.status(400).json({ message: 'Language must be English (en) or Hindi (hi).' });
      }
      req.user.language = language;
    }

    await req.user.save();

    return res.status(200).json({
      message: 'Profile and settings updated!',
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        phone: req.user.phone,
        role: req.user.role,
        notificationsEnabled: req.user.notificationsEnabled,
        language: req.user.language,
      },
    });
  } catch (error) {
    console.error('Update profile error:', error);
    return res.status(500).json({ message: 'Failed to update profile.' });
  }
});

module.exports = router;
