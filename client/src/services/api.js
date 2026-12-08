const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
export const TOKEN_STORAGE_KEY = 'slms_jwt_token';

async function request(path, options = {}) {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(payload.message || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }

  return payload;
}

export const api = {
  // Auth
  login: (email, password) =>
    request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  getMe: () => request('/auth/me'),
  logout: () => request('/auth/logout', { method: 'POST' }),

  // Branches
  getBranches: () => request('/branches'),
  createBranch: (data) =>
    request('/branches', { method: 'POST', body: JSON.stringify(data) }),
  updateBranch: (id, data) =>
    request(`/branches/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  toggleBranchStatus: (id) =>
    request(`/branches/${id}/toggle-status`, { method: 'PATCH' }),
  deleteBranch: (id) => request(`/branches/${id}`, { method: 'DELETE' }),

  // Fleet & Maintenance
  getVehicles: () => request('/vehicles'),
  getMaintenanceRecords: () => request('/vehicles/maintenance'),
  createVehicle: (data) =>
    request('/vehicles', { method: 'POST', body: JSON.stringify(data) }),
  updateVehicle: (id, data) =>
    request(`/vehicles/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  toggleVehicleActive: (id) =>
    request(`/vehicles/${id}/toggle-active`, { method: 'PATCH' }),
  deleteVehicle: (id) => request(`/vehicles/${id}`, { method: 'DELETE' }),

  // Cargo
  getCargoCategories: () => request('/cargo-records/categories'),
  getCargoRecords: () => request('/cargo-records'),
  createCargoRecord: (data) =>
    request('/cargo-records', { method: 'POST', body: JSON.stringify(data) }),
  updateCargoRecord: (id, data) =>
    request(`/cargo-records/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  deleteCargoRecord: (id) =>
    request(`/cargo-records/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // Capacity
  getCapacitySummaries: () => request('/capacity-summaries'),

  // Notifications
  getNotifications: () => request('/notifications'),
  markNotificationRead: (id) =>
    request(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllNotificationsRead: () =>
    request('/notifications/read-all', { method: 'PATCH' }),
  sendAdminBroadcast: (title, message) =>
    request('/notifications/broadcast', {
      method: 'POST',
      body: JSON.stringify({ title, message }),
    }),

  // Reports
  logReportExport: (reportTitle, format) =>
    request('/reports/log-export', {
      method: 'POST',
      body: JSON.stringify({ reportTitle, format }),
    }),

  // Users & Roles
  getRoles: () => request('/users/roles'),
  getUsers: () => request('/users'),
  createUser: (data) =>
    request('/users', { method: 'POST', body: JSON.stringify(data) }),
  updateUser: (id, data) =>
    request(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  // Audit Logs & Settings
  getAuditLogs: () => request('/audit-logs'),
  getSettings: () => request('/settings'),
  updateSettings: (data) =>
    request('/settings', { method: 'PUT', body: JSON.stringify(data) }),
};
