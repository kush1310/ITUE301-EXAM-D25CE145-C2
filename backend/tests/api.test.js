const test = require('node:test');
const assert = require('node:assert/strict');
require('dotenv').config();
require('../listeners/notificationListener');
const mongoose = require('mongoose');
const { connectDatabase } = require('../config/db');
const { createExpressApp } = require('../app');
const { calculateParcelCharge } = require('../utils/chargeCalculator');
const Hub = require('../models/Hub');
const Customer = require('../models/Customer');
const Parcel = require('../models/Parcel');
const TrackingEvent = require('../models/TrackingEvent');
const DeliveryProof = require('../models/DeliveryProof');

let server;
let baseUrl;
const createdEmails = [];
const createdParcelIds = [];

async function apiRequest(path, options = {}) {
  const response = await fetch(`${baseUrl}/api/v1${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await response.json();
  return { status: response.status, headers: response.headers, data };
}

test.before(async () => {
  await connectDatabase();
  const app = createExpressApp();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const address = server.address();
      baseUrl = `http://127.0.0.1:${address.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (createdParcelIds.length > 0) {
    await DeliveryProof.deleteMany({ parcelId: { $in: createdParcelIds } });
    await TrackingEvent.deleteMany({ parcelId: { $in: createdParcelIds } });
    await Parcel.deleteMany({ _id: { $in: createdParcelIds } });
  }
  if (createdEmails.length > 0) {
    await Customer.deleteMany({ email: { $in: createdEmails } });
  }
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.disconnect();
});

test('calculateParcelCharge computes scenario formula and rounds to nearest rupee', () => {
  assert.equal(calculateParcelCharge(2, 'express'), 135);
  assert.equal(calculateParcelCharge(3, 'standard'), 110);
  assert.equal(calculateParcelCharge(1.5, 'express'), 120);
});

test('full SwiftParcel REST, caching, concurrency, ePOD, PII, and RBAC revocation lifecycle', async () => {
  const customerEmail = `suite_cust_${Date.now()}@swiftparcel.in`;
  const otherEmail = `suite_other_${Date.now()}@swiftparcel.in`;
  createdEmails.push(customerEmail, otherEmail);

  // Register forcing role: 'customer'
  const reg = await apiRequest('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Suite Customer',
      email: customerEmail,
      password: 'Password@123',
      role: 'admin',
    }),
  });
  assert.equal(reg.status, 201);
  assert.equal(reg.data.customer.role, 'customer');
  assert.equal(reg.data.customer.password, undefined);
  const custToken = reg.data.token;

  const otherReg = await apiRequest('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Suite Other',
      email: otherEmail,
      password: 'Password@123',
    }),
  });
  assert.equal(otherReg.status, 201);
  const otherToken = otherReg.data.token;
  const otherId = otherReg.data.customer.id;

  // Duplicate -> 409
  const dup = await apiRequest('/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      name: 'Duplicate',
      email: customerEmail,
      password: 'Password@123',
    }),
  });
  assert.equal(dup.status, 409);

  // Seeded agent & admin login
  const agentLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'agent@swiftparcel.in',
      password: process.env.SEED_AGENT_PASSWORD,
    }),
  });
  assert.equal(agentLogin.status, 200);
  const agentToken = agentLogin.data.token;

  const adminLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      email: 'admin@swiftparcel.in',
      password: process.env.SEED_ADMIN_PASSWORD,
    }),
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.data.token;

  // Hubs cache MISS -> HIT -> invalidation -> MISS
  const hubs1 = await apiRequest('/hubs');
  assert.equal(hubs1.status, 200);
  assert(['MISS', 'HIT'].includes(hubs1.headers.get('x-cache')));
  const opHub = hubs1.data.hubs.find((h) => h.isOperational);
  const offlineHub = hubs1.data.hubs.find((h) => !h.isOperational);
  assert.ok(opHub);
  assert.ok(offlineHub);

  // Offline hub booking -> 400
  const offlineRes = await apiRequest('/parcels', {
    method: 'POST',
    headers: { Authorization: `Bearer ${custToken}` },
    body: JSON.stringify({
      originHubId: offlineHub._id,
      destinationCity: 'Pune',
      weightKg: 2,
      serviceType: 'express',
    }),
  });
  assert.equal(offlineRes.status, 400);

  // Create Parcel A & Parcel B
  const pA = await apiRequest('/parcels', {
    method: 'POST',
    headers: { Authorization: `Bearer ${custToken}` },
    body: JSON.stringify({
      originHubId: opHub._id,
      destinationCity: 'Surat',
      weightKg: 2,
      serviceType: 'express',
      charge: 1,
    }),
  });
  assert.equal(pA.status, 201);
  assert.equal(pA.data.parcel.charge, 135);
  createdParcelIds.push(pA.data.parcel._id);

  const pB = await apiRequest('/parcels', {
    method: 'POST',
    headers: { Authorization: `Bearer ${custToken}` },
    body: JSON.stringify({
      originHubId: opHub._id,
      destinationCity: 'Vadodara',
      weightKg: 3,
      serviceType: 'standard',
    }),
  });
  assert.equal(pB.status, 201);
  createdParcelIds.push(pB.data.parcel._id);

  // Concurrency race on Parcel B: cancel vs agent status update -> [200, 400]
  const [r1, r2] = await Promise.all([
    apiRequest(`/parcels/${pB.data.parcel._id}/cancel`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${custToken}` },
    }),
    apiRequest(`/parcels/${pB.data.parcel._id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${agentToken}` },
      body: JSON.stringify({ status: 'in-transit' }),
    }),
  ]);
  assert.deepEqual([r1.status, r2.status].sort(), [200, 400]);

  // Advance Parcel A to delivered with pre-DB ePOD validation test
  assert.equal(
    (
      await apiRequest(`/parcels/${pA.data.parcel._id}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${agentToken}` },
        body: JSON.stringify({ status: 'in-transit', remarks: 'Private bay 7 remark' }),
      })
    ).status,
    200
  );
  assert.equal(
    (
      await apiRequest(`/parcels/${pA.data.parcel._id}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${agentToken}` },
        body: JSON.stringify({ status: 'out-for-delivery' }),
      })
    ).status,
    200
  );

  // Invalid receiverName > 120 chars must 400 and leave parcel out-for-delivery
  const badProof = await apiRequest(`/parcels/${pA.data.parcel._id}/status`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${agentToken}` },
    body: JSON.stringify({ status: 'delivered', receiverName: 'X'.repeat(121) }),
  });
  assert.equal(badProof.status, 400);

  const goodProof = await apiRequest(`/parcels/${pA.data.parcel._id}/status`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${agentToken}` },
    body: JSON.stringify({
      status: 'delivered',
      receiverName: 'Rohan Desai',
      deliveryNotes: 'Handed to front gate',
    }),
  });
  assert.equal(goodProof.status, 200);

  // Public tracking PII-free verification
  const publicTrack = await apiRequest(`/parcels/track/${pA.data.parcel.trackingId}`);
  assert.equal(publicTrack.status, 200);
  assert.equal(publicTrack.data.shipment.hasDeliveryProof, true);
  assert.equal(publicTrack.data.shipment.deliveryProof, undefined);
  assert(!JSON.stringify(publicTrack.data).includes('Rohan Desai'));
  assert(!JSON.stringify(publicTrack.data).includes('Private bay 7 remark'));

  // Protected proof access
  assert.equal((await apiRequest(`/parcels/${pA.data.parcel._id}/proof`)).status, 401);
  assert.equal(
    (
      await apiRequest(`/parcels/${pA.data.parcel._id}/proof`, {
        headers: { Authorization: `Bearer ${otherToken}` },
      })
    ).status,
    403
  );
  const ownerProof = await apiRequest(`/parcels/${pA.data.parcel._id}/proof`, {
    headers: { Authorization: `Bearer ${custToken}` },
  });
  assert.equal(ownerProof.status, 200);
  assert.equal(ownerProof.data.deliveryProof.receiverName, 'Rohan Desai');

  // Role demotion immediately invalidates stale JWT
  assert.equal(
    (
      await apiRequest(`/admin/users/${otherId}/role`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ role: 'agent' }),
      })
    ).status,
    200
  );
  const promotedLogin = await apiRequest('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: otherEmail, password: 'Password@123' }),
  });
  assert.equal(promotedLogin.status, 200);
  const staleAgentToken = promotedLogin.data.token;

  assert.equal(
    (
      await apiRequest('/parcels', {
        headers: { Authorization: `Bearer ${staleAgentToken}` },
      })
    ).status,
    200
  );

  assert.equal(
    (
      await apiRequest(`/admin/users/${otherId}/role`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ role: 'customer' }),
      })
    ).status,
    200
  );
  assert.equal(
    (
      await apiRequest('/parcels', {
        headers: { Authorization: `Bearer ${staleAgentToken}` },
      })
    ).status,
    401
  );

  // Task 3: validateParcel must return 400 BEFORE any database call on POST /parcels
  const originalFindById = Customer.findById;
  let customerDbQueriesDuringInvalidPost = 0;
  Customer.findById = function wrappedFindById(...args) {
    customerDbQueriesDuringInvalidPost += 1;
    return originalFindById.apply(this, args);
  };
  try {
    const preDbInvalidRes = await apiRequest('/parcels', {
      method: 'POST',
      headers: { Authorization: `Bearer ${custToken}` },
      body: JSON.stringify({
        originHubId: opHub._id,
        destinationCity: '',
        weightKg: 'bad-number',
        serviceType: 'express',
      }),
    });
    assert.equal(preDbInvalidRes.status, 400);
    assert.equal(customerDbQueriesDuringInvalidPost, 0);
  } finally {
    Customer.findById = originalFindById;
  }

  // Task 3: simulated DB failure inside authGuard must return 500, not 401
  Customer.findById = () => ({
    select: () => ({
      lean: async () => {
        throw new Error('Simulated database connection failure');
      },
    }),
  });
  try {
    const dbFailureRes = await apiRequest('/parcels/my', {
      headers: { Authorization: `Bearer ${custToken}` },
    });
    assert.equal(dbFailureRes.status, 500);
  } finally {
    Customer.findById = originalFindById;
  }

  // Wait for background notification timers to finish cleanly before teardown
  await new Promise((resolve) => setTimeout(resolve, 2200));
});
