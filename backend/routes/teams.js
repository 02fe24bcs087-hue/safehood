const express = require('express');
const mongoose = require('mongoose');
const Team = require('../models/Team');
const { TEAM_CATEGORIES } = require('../models/Team');
const User = require('../models/User');
const Complaint = require('../models/Complaint');
const ActivityLog = require('../models/ActivityLog');
const { protect, authorizeRoles } = require('../middleware/auth');

const router = express.Router();

async function attachTeamTaskCounts(teams) {
  if (!teams || teams.length === 0) return [];
  const teamIds = teams.map((t) => t._id);
  const stats = await Complaint.aggregate([
    { $match: { assignedTeam: { $in: teamIds } } },
    {
      $group: {
        _id: '$assignedTeam',
        activeTasks: {
          $sum: { $cond: [{ $ne: ['$status', 'Resolved'] }, 1, 0] },
        },
        verifiedTasks: {
          $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] },
        },
      },
    },
  ]);

  const statsMap = {};
  stats.forEach((row) => {
    statsMap[row._id.toString()] = {
      activeTasks: row.activeTasks || 0,
      verifiedTasks: row.verifiedTasks || 0,
    };
  });

  return teams.map((t) => {
    const obj = t.toObject();
    const counts = statsMap[t._id.toString()] || { activeTasks: 0, verifiedTasks: 0 };
    return {
      ...obj,
      activeTasks: counts.activeTasks,
      verifiedTasks: counts.verifiedTasks,
    };
  });
}

/**
 * GET /api/teams
 * Admin fetches all category teams with populated worker details.
 */
router.get('/', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const teams = await Team.find()
      .populate('workers', '_id name email phone')
      .sort({ category: 1, name: 1 });

    const teamsWithStats = await attachTeamTaskCounts(teams);
    return res.status(200).json({ teams: teamsWithStats });
  } catch (error) {
    console.error('Fetch teams error:', error);
    return res.status(500).json({ message: 'Failed to load teams.' });
  }
});

/**
 * GET /api/teams/my
 * Worker fetches the team(s) they belong to (shown on Worker Profile page).
 */
router.get('/my', protect, authorizeRoles('worker'), async (req, res) => {
  try {
    const teams = await Team.find({ workers: req.user._id })
      .populate('workers', '_id name phone')
      .sort({ name: 1 });

    const teamsWithStats = await attachTeamTaskCounts(teams);
    return res.status(200).json({ teams: teamsWithStats });
  } catch (error) {
    console.error('Fetch my teams error:', error);
    return res.status(500).json({ message: 'Failed to load your team info.' });
  }
});

/**
 * POST /api/teams
 * Admin creates a new category-specific team and selects workers.
 */
router.post('/', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const { name, category, workers = [] } = req.body;

    if (!name || name.trim().length < 2) {
      return res.status(400).json({ message: 'Team name must be at least 2 characters.' });
    }
    if (!TEAM_CATEGORIES.includes(category)) {
      return res.status(400).json({ message: 'Please choose a valid category.' });
    }

    const validIds = Array.isArray(workers)
      ? workers.filter((id) => mongoose.Types.ObjectId.isValid(id))
      : [];

    const validWorkers = await User.find({
      _id: { $in: validIds },
      role: 'worker',
    }).select('_id');

    const team = await Team.create({
      name: name.trim(),
      category,
      workers: validWorkers.map((w) => w._id),
    });

    await team.populate('workers', '_id name email phone');

    try {
      await ActivityLog.create({
        actor: req.user._id,
        actorName: req.user.name,
        actorRole: req.user.role,
        action: 'TEAM_CREATED',
        details: `Created ${team.category} team "${team.name}" (${team.workers.length} worker(s))`,
        targetId: team._id.toString(),
      });
    } catch {
      // Non-blocking audit log
    }

    return res.status(201).json({
      message: `Team "${team.name}" created!`,
      team: { ...team.toObject(), activeTasks: 0, verifiedTasks: 0 },
    });
  } catch (error) {
    console.error('Create team error:', error);
    return res.status(500).json({ message: 'Failed to create team.' });
  }
});

/**
 * PATCH /api/teams/:id
 * Admin edits a team (name, category, add/remove workers).
 */
router.patch('/:id', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { name, category, workers } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid team ID.' });
    }

    const team = await Team.findById(id);
    if (!team) {
      return res.status(404).json({ message: 'Team not found.' });
    }

    if (name !== undefined) {
      if (name.trim().length < 2) {
        return res.status(400).json({ message: 'Team name must be at least 2 characters.' });
      }
      team.name = name.trim();
    }

    if (category !== undefined) {
      if (!TEAM_CATEGORIES.includes(category)) {
        return res.status(400).json({ message: 'Please choose a valid category.' });
      }
      team.category = category;
    }

    if (Array.isArray(workers)) {
      const validIds = workers.filter((wId) => mongoose.Types.ObjectId.isValid(wId));
      const validWorkers = await User.find({
        _id: { $in: validIds },
        role: 'worker',
      }).select('_id');
      team.workers = validWorkers.map((w) => w._id);
    }

    await team.save();
    await team.populate('workers', '_id name email phone');
    const [teamWithStats] = await attachTeamTaskCounts([team]);

    try {
      await ActivityLog.create({
        actor: req.user._id,
        actorName: req.user.name,
        actorRole: req.user.role,
        action: 'TEAM_UPDATED',
        details: `Updated team "${team.name}" (${team.category}) — ${team.workers.length} worker(s)`,
        targetId: team._id.toString(),
      });
    } catch {
      // Non-blocking audit log
    }

    return res.status(200).json({
      message: `Team "${team.name}" updated!`,
      team: teamWithStats,
    });
  } catch (error) {
    console.error('Update team error:', error);
    return res.status(500).json({ message: 'Failed to update team.' });
  }
});

/**
 * DELETE /api/teams/:id
 * Admin deletes a team.
 */
router.delete('/:id', protect, authorizeRoles('admin'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid team ID.' });
    }

    const team = await Team.findById(id);
    if (!team) {
      return res.status(404).json({ message: 'Team not found.' });
    }

    await Complaint.updateMany(
      { assignedTeam: team._id, status: { $ne: 'Resolved' } },
      { $set: { assignedTeam: null, status: 'Verified' } }
    );
    await team.deleteOne();

    try {
      await ActivityLog.create({
        actor: req.user._id,
        actorName: req.user.name,
        actorRole: req.user.role,
        action: 'TEAM_DELETED',
        details: `Deleted team "${team.name}" (${team.category})`,
        targetId: id,
      });
    } catch {
      // Non-blocking audit log
    }

    return res.status(200).json({ message: `Team "${team.name}" deleted.` });
  } catch (error) {
    console.error('Delete team error:', error);
    return res.status(500).json({ message: 'Failed to delete team.' });
  }
});

module.exports = router;
