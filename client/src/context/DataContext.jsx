import { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { io } from 'socket.io-client';
import { api, SOCKET_URL, TOKEN_STORAGE_KEY } from '../services/api';
import { useAuth } from './AuthContext';
import { ROLES } from '../utils/permissions';

const DataContext = createContext(null);

export function DataProvider({ children }) {
  const { user, refreshSessionUser } = useAuth();

  const [branches, setBranches] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [maintenanceRecords, setMaintenanceRecords] = useState([]);
  const [cargoCategories, setCargoCategories] = useState([]);
  const [cargoRecords, setCargoRecords] = useState([]);
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [settings, setSettings] = useState({
    organizationName: 'SLMS Commercial Freight Administration',
    capacityWarningThresholdPct: 85,
    maintenanceReminderDays: 14,
    defaultVolumeUnit: 'm³',
    dimensionInputUnit: 'cm',
    enableLiveNotifications: true,
  });

  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');

  const fetchAllData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setApiError('');

    try {
      const baseRequests = [
        api.getBranches(),
        api.getVehicles(),
        api.getMaintenanceRecords(),
        api.getCargoCategories(),
        api.getCargoRecords(),
        api.getNotifications(),
        api.getSettings(),
      ];

      const isAdmin = user.role === ROLES.ADMIN;
      if (isAdmin) {
        baseRequests.push(api.getUsers(), api.getRoles(), api.getAuditLogs());
      }

      const results = await Promise.all(baseRequests);
      setBranches(results[0].data || []);
      setVehicles(results[1].data || []);
      setMaintenanceRecords(results[2].data || []);
      setCargoCategories(results[3].data || []);
      setCargoRecords(results[4].data || []);
      setNotifications(results[5].data || []);
      if (results[6]?.data) setSettings(results[6].data);

      if (isAdmin) {
        setUsers(results[7].data || []);
        setRoles(results[8].data || []);
        setAuditLogs(results[9].data || []);
      } else {
        setUsers([]);
        setRoles([]);
        setAuditLogs([]);
      }
    } catch (err) {
      setApiError(err.message || 'Unable to connect to the SLMS backend server.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setBranches([]);
      setVehicles([]);
      setMaintenanceRecords([]);
      setCargoCategories([]);
      setCargoRecords([]);
      setUsers([]);
      setNotifications([]);
      setAuditLogs([]);
      return;
    }
    fetchAllData();
  }, [user, fetchAllData]);

  // Real-time Socket.IO administrative notifications
  useEffect(() => {
    if (!user) return;
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!token) return;

    const socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    socket.on('notification:new', (incoming) => {
      setNotifications((prev) => {
        if (prev.some((n) => n.id === incoming.id)) return prev;
        return [incoming, ...prev];
      });
    });

    return () => {
      socket.disconnect();
    };
  }, [user]);

  const accessibleBranchIds = useMemo(() => {
    if (!user) return [];
    if (user.role === ROLES.ADMIN) return branches.map((b) => b.id);
    return user.branchIds || [];
  }, [user, branches]);

  const refreshAuditLogsIfAdmin = async () => {
    if (user?.role === ROLES.ADMIN) {
      try {
        const res = await api.getAuditLogs();
        setAuditLogs(res.data || []);
      } catch {
        // Ignore silent audit refresh failures
      }
    }
  };

  // --- BRANCHES ---
  const createBranch = async (payload) => {
    try {
      const res = await api.createBranch(payload);
      setBranches((prev) => [...prev, res.data]);
      await refreshAuditLogsIfAdmin();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const updateBranch = async (id, payload) => {
    try {
      const res = await api.updateBranch(id, payload);
      setBranches((prev) => prev.map((b) => (b.id === id ? res.data : b)));
      await refreshAuditLogsIfAdmin();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const deleteOrDeactivateBranch = async (id, mode = 'deactivate') => {
    try {
      if (mode === 'delete') {
        await api.deleteBranch(id);
        setBranches((prev) => prev.filter((b) => b.id !== id));
      } else {
        const res = await api.toggleBranchStatus(id);
        setBranches((prev) => prev.map((b) => (b.id === id ? res.data : b)));
      }
      await refreshAuditLogsIfAdmin();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  // --- FLEET ---
  const createVehicle = async (payload) => {
    try {
      const res = await api.createVehicle(payload);
      setVehicles((prev) => [res.data, ...prev]);
      await refreshAuditLogsIfAdmin();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const updateVehicle = async (id, payload) => {
    try {
      const res = await api.updateVehicle(id, payload);
      setVehicles((prev) => prev.map((v) => (v.id === id ? res.data : v)));
      await refreshAuditLogsIfAdmin();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const deleteOrToggleVehicle = async (id, mode = 'deactivate') => {
    try {
      if (mode === 'delete') {
        await api.deleteVehicle(id);
        setVehicles((prev) => prev.filter((v) => v.id !== id));
      } else {
        const res = await api.toggleVehicleActive(id);
        setVehicles((prev) => prev.map((v) => (v.id === id ? res.data : v)));
      }
      await refreshAuditLogsIfAdmin();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  // --- CARGO ---
  const createCargoRecord = async (payload) => {
    try {
      const res = await api.createCargoRecord(payload);
      setCargoRecords((prev) => [res.data, ...prev]);
      await refreshAuditLogsIfAdmin();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const updateCargoRecord = async (id, payload) => {
    try {
      const res = await api.updateCargoRecord(id, payload);
      setCargoRecords((prev) => prev.map((c) => (c.id === id ? res.data : c)));
      await refreshAuditLogsIfAdmin();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const deleteCargoRecord = async (id) => {
    try {
      await api.deleteCargoRecord(id);
      setCargoRecords((prev) => prev.filter((c) => c.id !== id));
      await refreshAuditLogsIfAdmin();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  // --- USERS ---
  const createUser = async (payload) => {
    try {
      const res = await api.createUser(payload);
      setUsers((prev) => [...prev, res.data]);
      await refreshAuditLogsIfAdmin();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const updateUser = async (id, payload) => {
    try {
      const res = await api.updateUser(id, payload);
      setUsers((prev) => prev.map((u) => (u.id === id ? res.data : u)));
      refreshSessionUser(res.data);
      await refreshAuditLogsIfAdmin();
      return { ok: true, data: res.data };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  // --- NOTIFICATIONS, REPORTS & SETTINGS ---
  const markNotificationRead = async (id) => {
    try {
      await api.markNotificationRead(id);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch {
      // Ignore transient errors
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // Ignore transient errors
    }
  };

  const sendAdminBroadcast = async (title, message) => {
    try {
      const res = await api.sendAdminBroadcast(title, message);
      setNotifications((prev) => {
        if (prev.some((n) => n.id === res.data.id)) return prev;
        return [res.data, ...prev];
      });
      await refreshAuditLogsIfAdmin();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  const logReportExport = async (reportTitle, format) => {
    try {
      await api.logReportExport(reportTitle, format);
      await refreshAuditLogsIfAdmin();
    } catch {
      // Report file already downloaded; audit log best effort
    }
  };

  const updateSettings = async (nextSettings) => {
    try {
      const res = await api.updateSettings(nextSettings);
      setSettings(res.data);
      await refreshAuditLogsIfAdmin();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  };

  return (
    <DataContext.Provider
      value={{
        branches,
        vehicles,
        maintenanceRecords,
        cargoCategories,
        cargoRecords,
        users,
        roles,
        notifications,
        auditLogs,
        settings,
        loading,
        apiError,
        refreshAllData: fetchAllData,
        accessibleBranchIds,
        createBranch,
        updateBranch,
        deleteOrDeactivateBranch,
        createVehicle,
        updateVehicle,
        deleteOrToggleVehicle,
        createCargoRecord,
        updateCargoRecord,
        deleteCargoRecord,
        createUser,
        updateUser,
        markNotificationRead,
        markAllNotificationsRead,
        sendAdminBroadcast,
        logReportExport,
        updateSettings,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
