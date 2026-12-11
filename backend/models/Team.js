const mongoose = require('mongoose');

const TEAM_CATEGORIES = ['Streetlight', 'Footpath', 'Garbage', 'Water', 'Drain', 'Park'];

/**
 * Team Schema: groups workers by safety category (e.g. Streetlight Team).
 */
const teamSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Team name is required'],
      trim: true,
      minlength: [2, 'Team name must be at least 2 characters'],
      maxlength: [80, 'Team name cannot exceed 80 characters'],
    },
    category: {
      type: String,
      enum: TEAM_CATEGORIES,
      required: [true, 'Category is required'],
    },
    workers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Team', teamSchema);
module.exports.TEAM_CATEGORIES = TEAM_CATEGORIES;
