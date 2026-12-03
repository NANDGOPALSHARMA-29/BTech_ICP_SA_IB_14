require('dotenv').config();
const mongoose = require('mongoose');
const connectDatabase = require('../src/config/db');
const User = require('../src/models/User');
const { getEnv } = require('../src/config/env');

async function seedAdmin() {
  const env = getEnv();
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be set to seed an administrator');
  }

  await connectDatabase(env.MONGODB_URI);
  const email = env.ADMIN_EMAIL.toLowerCase();
  let user = await User.findOne({ email });
  if (user) {
    if (user.role !== 'ADMIN') {
      user.role = 'ADMIN';
      await user.save();
    }
    console.log(`Administrator role is ready for ${email}`);
    return;
  }

  user = new User({ name: env.ADMIN_NAME, email, role: 'ADMIN' });
  await user.setPassword(env.ADMIN_PASSWORD);
  await user.save();
  console.log(`Administrator account created for ${email}`);
}

seedAdmin()
  .catch((error) => {
    console.error('Admin seed failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
