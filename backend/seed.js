require('dotenv').config();
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const { connectDatabase } = require('./config/db');
const Hub = require('./models/Hub');
const Customer = require('./models/Customer');

const INITIAL_HUBS = [
  {
    name: 'Anand Central Hub',
    city: 'Anand',
    pincode: '388001',
    isOperational: true,
  },
  {
    name: 'Vadodara Express Hub',
    city: 'Vadodara',
    pincode: '390001',
    isOperational: true,
  },
  {
    name: 'Ahmedabad Airport Hub',
    city: 'Ahmedabad',
    pincode: '380003',
    isOperational: true,
  },
  {
    name: 'Surat Maintenance Hub',
    city: 'Surat',
    pincode: '395003',
    isOperational: false,
  },
];

/**
 * seedDatabase
 *
 * Populates MongoDB with baseline dispatch hubs (including one non-operational
 * hub for booking validation testing) and idempotently provisions sample
 * customer and agent accounts so role-based endpoints can be exercised.
 *
 * @returns {Promise<void>} - Disconnects cleanly after seeding completes.
 * @edge-cases              - Avoids duplicating existing hubs or users on re-run.
 */
async function seedDatabase() {
  const agentPassword = process.env.SEED_AGENT_PASSWORD;
  const customerPassword = process.env.SEED_CUSTOMER_PASSWORD;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;

  if (!agentPassword || !customerPassword) {
    throw new Error(
      'SEED_AGENT_PASSWORD and SEED_CUSTOMER_PASSWORD must be defined in backend/.env before running seed.js.'
    );
  }

  await connectDatabase();

  for (const hubRecord of INITIAL_HUBS) {
    await Hub.findOneAndUpdate(
      { name: hubRecord.name, pincode: hubRecord.pincode },
      { $set: hubRecord },
      { upsert: true, new: true, runValidators: true }
    );
  }

  const saltRounds = 10;
  const agentPasswordHash = await bcrypt.hash(agentPassword, saltRounds);
  const customerPasswordHash = await bcrypt.hash(customerPassword, saltRounds);

  await Customer.findOneAndUpdate(
    { email: 'agent@swiftparcel.in' },
    {
      $setOnInsert: {
        name: 'SwiftParcel Dispatch Agent',
        email: 'agent@swiftparcel.in',
        password: agentPasswordHash,
        phone: '9876543210',
        role: 'agent',
      },
    },
    { upsert: true, new: true, runValidators: true }
  );

  await Customer.findOneAndUpdate(
    { email: 'kush@swiftparcel.in' },
    {
      $setOnInsert: {
        name: 'Kush Shah',
        email: 'kush@swiftparcel.in',
        password: customerPasswordHash,
        phone: '9876501234',
        role: 'customer',
      },
    },
    { upsert: true, new: true, runValidators: true }
  );

  if (adminPassword) {
    const adminPasswordHash = await bcrypt.hash(adminPassword, saltRounds);
    await Customer.findOneAndUpdate(
      { email: 'admin@swiftparcel.in' },
      {
        $setOnInsert: {
          name: 'SwiftParcel Operations Admin',
          email: 'admin@swiftparcel.in',
          password: adminPasswordHash,
          phone: '9876509999',
          role: 'admin',
        },
      },
      { upsert: true, new: true, runValidators: true }
    );
  }

  const hubCount = await Hub.countDocuments();
  console.log(`[SEED] Seed completed successfully. Total hubs in database: ${hubCount}`);
  await mongoose.disconnect();
}

seedDatabase().catch((error) => {
  console.error(`[SEED] Failed to seed database: ${error.message}`);
  process.exit(1);
});
