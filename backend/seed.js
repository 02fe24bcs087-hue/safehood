require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('./config/db');
const User = require('./models/User');

/**
 * Seed script: creates or updates default Admin and Worker accounts in MongoDB
 * with bcrypt-hashed passwords.
 * Run using: npm run seed
 */
const seedAccounts = [
  {
    name: 'Civic Admin',
    email: 'admin@safehood.local',
    phone: '9999999999',
    passwordPlain: 'Admin@123',
    role: 'admin',
  },
  {
    name: 'Ramesh Kumar',
    email: 'ramesh@safehood.local',
    phone: '9888888881',
    passwordPlain: 'Worker@123',
    role: 'worker',
  },
  {
    name: 'Suresh Patel',
    email: 'suresh@safehood.local',
    phone: '9888888882',
    passwordPlain: 'Worker@123',
    role: 'worker',
  },
];

async function runSeed() {
  await connectDB();

  for (const account of seedAccounts) {
    const hashedPassword = await bcrypt.hash(account.passwordPlain, 10);
    await User.findOneAndUpdate(
      { email: account.email },
      {
        $set: {
          name: account.name,
          email: account.email,
          phone: account.phone,
          password: hashedPassword,
          role: account.role,
        },
      },
      { upsert: true, returnDocument: 'after' }
    );
    console.log(
      `Seeded ${account.role.toUpperCase()}: ${account.name} | ${account.email} / ${account.phone} | Password: ${account.passwordPlain}`
    );
  }

  await mongoose.connection.close();
  console.log('Seeding complete!');
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
