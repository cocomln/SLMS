/**
 * Automated Phase 5 API & RBAC Integration Test Suite
 * Requires the SLMS backend server running on http://localhost:5000 (or API_BASE env var)
 * and PostgreSQL initialized via `npm run db:init`.
 */
import assert from 'node:assert/strict';

const API_BASE = process.env.API_BASE || 'http://localhost:5000/api';

async function apiCall(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

async function runTests() {
  console.log(`Running SLMS Phase 5 API tests against ${API_BASE}...`);

  // 1. Health Check
  const health = await apiCall('/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.database, 'connected');
  console.log('✓ Health & PostgreSQL connection verified');

  // 2. Authentication & Error Handling
  const badLogin = await apiCall('/auth/login', {
    method: 'POST',
    body: { email: 'admin@slms.local', password: 'WrongPassword!' },
  });
  assert.equal(badLogin.status, 401);

  const inactiveLogin = await apiCall('/auth/login', {
    method: 'POST',
    body: { email: 'devansh.p@slms.local', password: 'Viewer@123' },
  });
  assert.equal(inactiveLogin.status, 403);

  const adminLogin = await apiCall('/auth/login', {
    method: 'POST',
    body: { email: 'admin@slms.local', password: 'Admin@123' },
  });
  assert.equal(adminLogin.status, 200);
  assert.ok(adminLogin.data.token);
  const adminToken = adminLogin.data.token;

  const viewerLogin = await apiCall('/auth/login', {
    method: 'POST',
    body: { email: 'viewer@slms.local', password: 'Viewer@123' },
  });
  assert.equal(viewerLogin.status, 200);
  const viewerToken = viewerLogin.data.token;

  const invLogin = await apiCall('/auth/login', {
    method: 'POST',
    body: { email: 'inventory@slms.local', password: 'Inventory@123' },
  });
  assert.equal(invLogin.status, 200);
  const invToken = invLogin.data.token;
  console.log('✓ Authentication, inactive account block, and JWT issuance verified');

  // 3. RBAC Enforcement
  const viewerCreateBranch = await apiCall('/branches', {
    method: 'POST',
    token: viewerToken,
    body: { code: 'BR-TST-99', name: 'Unauthorized Branch', city: 'Test', declaredCapacityM3: 100 },
  });
  assert.equal(viewerCreateBranch.status, 403);

  const invListUsers = await apiCall('/users', { token: invToken });
  assert.equal(invListUsers.status, 403);

  const adminListUsers = await apiCall('/users', { token: adminToken });
  assert.equal(adminListUsers.status, 200);
  assert.ok(adminListUsers.data.data.length >= 5);
  console.log('✓ Role-based access control (RBAC) verified');

  // 4. Cargo Volume Validation & CRUD + Delete Safeguard
  const invalidCargo = await apiCall('/cargo-records', {
    method: 'POST',
    token: invToken,
    body: {
      categoryId: 1,
      description: 'Invalid Zero Dim Cargo',
      lengthCm: 0,
      widthCm: 50,
      heightCm: 40,
      quantity: 10,
      branchId: 1,
    },
  });
  assert.equal(invalidCargo.status, 400);

  const createdCargo = await apiCall('/cargo-records', {
    method: 'POST',
    token: invToken,
    body: {
      categoryId: 1,
      description: 'Automated Test Freight Units',
      lengthCm: 100,
      widthCm: 100,
      heightCm: 50,
      quantity: 4,
      branchId: 1,
      status: 'Assigned',
    },
  });
  assert.equal(createdCargo.status, 201);
  // (100 * 100 * 50) / 1,000,000 = 0.5 m³ * 4 = 2.0 m³
  assert.equal(createdCargo.data.data.packageVolumeM3, 0.5);
  assert.equal(createdCargo.data.data.totalVolumeM3, 2);
  const cargoId = createdCargo.data.data.id;

  // Safeguard: cannot delete Assigned cargo
  const blockedDelete = await apiCall(`/cargo-records/${cargoId}`, {
    method: 'DELETE',
    token: invToken,
  });
  assert.equal(blockedDelete.status, 409);

  // Update to Archived then delete cleanly
  const archivedCargo = await apiCall(`/cargo-records/${cargoId}`, {
    method: 'PUT',
    token: invToken,
    body: {
      categoryId: 1,
      description: 'Automated Test Freight Units',
      lengthCm: 100,
      widthCm: 100,
      heightCm: 50,
      quantity: 4,
      branchId: 1,
      status: 'Archived',
    },
  });
  assert.equal(archivedCargo.status, 200);

  const cleanDelete = await apiCall(`/cargo-records/${cargoId}`, {
    method: 'DELETE',
    token: invToken,
  });
  assert.equal(cleanDelete.status, 200);
  console.log('✓ Cargo volumetric calculations, validation, and deletion safeguards verified');

  // 5. Capacity Summaries, Notifications & Audit Logs
  const capSummary = await apiCall('/capacity-summaries', { token: adminToken });
  assert.equal(capSummary.status, 200);
  assert.ok(Array.isArray(capSummary.data.branches));
  assert.ok(Array.isArray(capSummary.data.vehicles));

  const notifRes = await apiCall('/notifications', { token: adminToken });
  assert.equal(notifRes.status, 200);

  const auditRes = await apiCall('/audit-logs', { token: adminToken });
  assert.equal(auditRes.status, 200);
  assert.ok(auditRes.data.data.length > 0);
  console.log('✓ Capacity summaries, notifications, and audit logs verified');

  console.log('\nAll SLMS Phase 5 API tests passed successfully!');
}

runTests().catch((err) => {
  console.error('API test suite failed:', err);
  process.exit(1);
});
