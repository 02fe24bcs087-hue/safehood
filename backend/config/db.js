const mongoose = require('mongoose');

/**
 * Connects the Express backend to MongoDB Atlas using Mongoose.
 */
async function connectDB() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;

  if (!uri) {
    console.error('ERROR: MONGODB_URI (or MONGO_URI) is missing in backend/.env');
    process.exit(1);
  }

  try {
    const conn = await mongoose.connect(uri);
    console.log(`MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    console.error('Tip: Check MONGO_URI in backend/.env and ensure 0.0.0.0/0 is allowed in Atlas Network Access.');
    process.exit(1);
  }
}

module.exports = connectDB;
