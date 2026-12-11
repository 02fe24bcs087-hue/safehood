const mongoose = require('mongoose');

const CATEGORIES = [
  'Streetlight',
  'Footpath',
  'Garbage',
  'Water',
  'Drain',
  'Park',
  'Road damage',
  'Other safety issue',
];
const STATUSES = ['Reported', 'Verified', 'In Progress', 'Resolved'];
const PRIORITIES = ['Urgent', 'Normal', 'Low'];

/**
 * Complaint Schema: stores each neighbourhood safety issue reported by citizens.
 */
const complaintSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [4, 'Title must be at least 4 characters'],
      maxlength: [120, 'Title cannot exceed 120 characters'],
    },
    category: {
      type: String,
      enum: CATEGORIES,
      required: [true, 'Category is required'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    address: {
      type: String,
      default: '',
      trim: true,
      maxlength: 200,
    },
    photoUrl: {
      type: String,
      required: [true, 'Problem photo is required'],
    },
    photos: {
      type: [String],
      default: [], // Stores 1 to 3 problem photos
    },
    completionPhotoUrl: {
      type: String,
      default: '',
    },
    completionPhotos: {
      type: [String],
      default: [], // Stores 1 to 3 completion proof photos
    },
    completionUploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    completionUploadedAt: {
      type: Date,
      default: null,
    },
    teamVerified: {
      type: Boolean,
      default: false,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedTeamMembers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    rejectionNote: {
      type: String,
      default: '', // Shown to worker if Admin rejects the completion photo
    },
    location: {
      lat: {
        type: Number,
        required: [true, 'Latitude is required'],
        min: -90,
        max: 90,
      },
      lng: {
        type: Number,
        required: [true, 'Longitude is required'],
        min: -180,
        max: 180,
      },
    },
    status: {
      type: String,
      enum: STATUSES,
      default: 'Reported',
    },
    priority: {
      type: String,
      enum: PRIORITIES,
      default: 'Normal',
    },
    dueDate: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    assignedTeam: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      default: null,
    },
    statusHistory: [
      {
        status: { type: String, enum: STATUSES, required: true },
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        note: { type: String, default: '' },
        changedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('Complaint', complaintSchema);
module.exports.CATEGORIES = CATEGORIES;
module.exports.STATUSES = STATUSES;
module.exports.PRIORITIES = PRIORITIES;
