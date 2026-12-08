/**
 * Automated Phase 5 API, RBAC, CRUD Safeguards & Notification Integration Test Suite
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

  const logLogin = await apiCall('/auth/login', {
    method: 'POST',
    body: { email: 'logistics@slms.local', password: 'Logistics@123' },
  });
  assert.equal(logLogin.status, 200);
  const logToken = logLogin.data.token;
  console.log('✓ Authentication for all 4 roles & inactive account block verified');

  // 3. RBAC Enforcement
  const viewerCreateBranch = await apiCall('/branches', {
    method: 'POST',
    token: viewerToken,
    body: { code: 'BR-TST-99', name: 'Unauthorized Branch', city: 'Test', declaredCapacityM3: 100 },
  });
  assert.equal(viewerCreateBranch.status, 403);

  const invListUsers = await apiCall('/users', { token: invToken });
  assert.equal(invListUsers.status, 403);

  const logAuditLogs = await apiCall('/audit-logs', { token: logToken });
  assert.equal(logAuditLogs.status, 403);

  const adminListUsers = await apiCall('/users', { token: adminToken });
  assert.equal(adminListUsers.status, 200);
  assert.ok(adminListUsers.data.data.length >= 5);
  console.log('✓ Role-based access control (RBAC) verified');

  // 4. Branch CRUD + Delete Safeguard
  const blockedBranchDelete = await apiCall('/branches/1', {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(blockedBranchDelete.status, 409);

  const newBranch = await apiCall('/branches', {
    method: 'POST',
    token: adminToken,
    body: {
      code: 'BR-TST-99',
      name: 'Test Verification Depot',
      city: 'Nagpur',
      state: 'Maharashtra',
      declaredCapacityM3: 500,
    },
  });
  assert.equal(newBranch.status, 201);
  const testBranchId = newBranch.data.data.id;

  const toggledBranch = await apiCall(`/branches/${testBranchId}/toggle-status`, {
    method: 'PATCH',
    token: adminToken,
  });
  assert.equal(toggledBranch.status, 200);
  assert.equal(toggledBranch.data.data.status, 'Inactive');

  const deletedBranch = await apiCall(`/branches/${testBranchId}`, {
    method: 'DELETE',
    token: adminToken,
  });
  assert.equal(deletedBranch.status, 200);
  console.log('✓ Branch CRUD, status toggle, and delete safeguard verified');

  // 5. Fleet CRUD
  const newVehicle = await apiCall('/vehicles', {
    method: 'POST',
    token: logToken,
    body: {
      registrationNumber: 'MH-99-TEST-01',
      category: 'Medium Van',
      model: 'Test Carrier 10T',
      declaredCapacityM3: 40,
      branchId: 1,
    },
  });
  assert.equal(newVehicle.status, 201);
  const testVehId = newVehicle.data.data.id;

  const delVehicle = await apiCall(`/vehicles/${testVehId}`, {
    method: 'DELETE',
    token: logToken,
  });
  assert.equal(delVehicle.status, 200);
  console.log('✓ Fleet CRUD verified');

  // 6. Cargo Volume Validation & CRUD + Delete Safeguard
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
  assert.equal(createdCargo.data.data.packageVolumeM3, 0.5);
  assert.equal(createdCargo.data.data.totalVolumeM3, 2);
  const cargoId = createdCargo.data.data.id;

  const blockedDelete = await apiCall(`/cargo-records/${cargoId}`, {
    method: 'DELETE',
    token: invToken,
  });
  assert.equal(blockedDelete.status, 409);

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

  // 7. Capacity Summaries, Notifications, Reports, Settings & Audit Logs
  const capSummary = await apiCall('/capacity-summaries', { token: adminToken });
  assert.equal(capSummary.status, 200);
  assert.ok(Array.isArray(capSummary.data.branches));
  assert.ok(Array.isArray(capSummary.data.vehicles));

  const broadcast = await apiCall('/notifications/broadcast', {
    method: 'POST',
    token: adminToken,
    body: { title: 'Phase 5 Test Notice', message: 'Automated broadcast check.' },
  });
  assert.equal(broadcast.status, 201);

  const reportLog = await apiCall('/reports/log-export', {
    method: 'POST',
    token: adminToken,
    body: { reportTitle: 'Phase 5 Verification Report', format: 'csv' },
  });
  assert.equal(reportLog.status, 201);

  const settingsRes = await apiCall('/settings', { token: adminToken });
  assert.equal(settingsRes.status, 200);

  const auditRes = await apiCall('/audit-logs', { token: adminToken });
  assert.equal(auditRes.status, 200);
  assert.ok(auditRes.data.data.length > 0);
  console.log('✓ Capacity summaries, notifications, report logging, settings, and audit logs verified');

  console.log('\nAll SLMS Phase 5 API tests passed successfully!');
}

runTests().catch((err) => {
  console.error('API test suite failed:', err);
  process.exit(1);
});
