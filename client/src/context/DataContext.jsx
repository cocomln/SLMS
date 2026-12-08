import { createContext, useContext, useState, useMemo } from 'react';
import {
  INITIAL_BRANCHES,
  INITIAL_VEHICLES,
  INITIAL_MAINTENANCE_RECORDS,
  INITIAL_CARGO_CATEGORIES,
  INITIAL_CARGO_RECORDS,
  INITIAL_USERS,
  INITIAL_ROLES,
  INITIAL_NOTIFICATIONS,
  INITIAL_AUDIT_LOGS,
} from '../services/mockData';
import { calculateTotalRecordedVolumeM3 } from '../utils/capacity';
import { useAuth } from './AuthContext';
import { ROLES } from '../utils/permissions';

const DataContext = createContext(null);

export function DataProvider({ children }) {
  const { user, refreshSessionUser } = useAuth();

  const [branches, setBranches] = useState(INITIAL_BRANCHES);
  const [vehicles, setVehicles] = useState(INITIAL_VEHICLES);
  const [maintenanceRecords, setMaintenanceRecords] = useState(INITIAL_MAINTENANCE_RECORDS);
  const [cargoCategories, setCargoCategories] = useState(INITIAL_CARGO_CATEGORIES);
  const [cargoRecords, setCargoRecords] = useState(INITIAL_CARGO_RECORDS);
  const [users, setUsers] = useState(INITIAL_USERS);
  const [roles] = useState(INITIAL_ROLES);
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);
  const [auditLogs, setAuditLogs] = useState(INITIAL_AUDIT_LOGS);
  const [settings, setSettings] = useState({
    organizationName: 'SLMS Commercial Freight Administration',
    capacityWarningThresholdPct: 85,
    maintenanceReminderDays: 14,
    defaultVolumeUnit: 'm³',
    dimensionInputUnit: 'cm',
    enableLiveNotifications: true,
  });

  // Enrich cargo records with calculated package and total volume in m³
  const enrichedCargoRecords = useMemo(() => {
    return cargoRecords.map((rec) => {
      const calc = calculateTotalRecordedVolumeM3(
        rec.lengthCm,
        rec.widthCm,
        rec.heightCm,
        rec.quantity
      );
      return {
        ...rec,
        packageVolumeM3: calc.valid ? calc.packageVolumeM3 : 0,
        totalVolumeM3: calc.valid ? calc.totalVolumeM3 : 0,
        volumeValid: calc.valid,
      };
    });
  }, [cargoRecords]);

  // Filter records by user's branch access (Admins see all branches)
  const accessibleBranchIds = useMemo(() => {
    if (!user) return [];
    if (user.role === ROLES.ADMIN) return branches.map((b) => b.id);
    return user.branchIds || [];
  }, [user, branches]);

  const addAuditLog = (action, entityType, entityId, description, actorOverride) => {
    const actor = actorOverride || user;
    const entry = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      action,
      entityType,
      entityId: String(entityId),
      description,
      performedBy: actor ? actor.fullName : 'System',
      role: actor ? actor.role : 'System',
      createdAt: new Date().toISOString(),
    };
    setAuditLogs((prev) => [entry, ...prev]);
  };

  const addNotification = (type, title, message, actorOverride) => {
    const actor = actorOverride || user;
    const item = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      type,
      title,
      message,
      isRead: false,
      createdAt: new Date().toISOString(),
      actor: actor ? actor.fullName : 'System',
    };
    setNotifications((prev) => [item, ...prev]);
  };

  const markNotificationRead = (id) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const recordLoginAudit = (loggedInUser) => {
    addAuditLog(
      'USER_LOGIN',
      'Auth',
      `USR-${loggedInUser.id}`,
      `${loggedInUser.role} ${loggedInUser.fullName} signed in.`,
      loggedInUser
    );
  };

  // --- BRANCH CRUD ---
  const createBranch = (payload) => {
    const codeExists = branches.some(
      (b) => b.code.toLowerCase() === payload.code.trim().toLowerCase()
    );
    if (codeExists) {
      return { ok: false, error: `Branch code "${payload.code}" already exists.` };
    }
    const newBranch = {
      ...payload,
      id: Math.max(0, ...branches.map((b) => b.id)) + 1,
      declaredCapacityM3: Number(payload.declaredCapacityM3),
      createdAt: new Date().toISOString(),
    };
    setBranches((prev) => [newBranch, ...prev]);
    addAuditLog('RECORD_CREATED', 'Branch', newBranch.code, `Created branch ${newBranch.name} (${newBranch.code}).`);
    addNotification('branch', `Branch Created: ${newBranch.code}`, `${newBranch.name} added with ${newBranch.declaredCapacityM3} m³ declared capacity.`);
    return { ok: true, data: newBranch };
  };

  const updateBranch = (id, payload) => {
    const codeExists = branches.some(
      (b) => b.id !== id && b.code.toLowerCase() === payload.code.trim().toLowerCase()
    );
    if (codeExists) {
      return { ok: false, error: `Another branch already uses code "${payload.code}".` };
    }
    setBranches((prev) =>
      prev.map((b) =>
        b.id === id ? { ...b, ...payload, declaredCapacityM3: Number(payload.declaredCapacityM3) } : b
      )
    );
    addAuditLog('RECORD_UPDATED', 'Branch', payload.code, `Updated branch ${payload.name} (${payload.code}).`);
    addNotification('branch', `Branch Updated: ${payload.code}`, `${payload.name} administrative details were updated.`);
    return { ok: true };
  };

  const deleteOrDeactivateBranch = (id, mode = 'deactivate') => {
    const branch = branches.find((b) => b.id === id);
    if (!branch) return { ok: false, error: 'Branch not found.' };

    const linkedVehicles = vehicles.filter((v) => v.branchId === id);
    const linkedCargo = cargoRecords.filter((c) => c.branchId === id && c.status !== 'Archived');

    if (mode === 'delete') {
      if (linkedVehicles.length > 0 || linkedCargo.length > 0) {
        return {
          ok: false,
          error: `Cannot delete ${branch.name}: ${linkedVehicles.length} vehicle(s) and ${linkedCargo.length} active cargo record(s) are associated with it. Deactivate the branch instead.`,
        };
      }
      setBranches((prev) => prev.filter((b) => b.id !== id));
      addAuditLog('RECORD_DELETED', 'Branch', branch.code, `Deleted branch ${branch.name} (${branch.code}).`);
      return { ok: true };
    }

    const nextStatus = branch.status === 'Active' ? 'Inactive' : 'Active';
    setBranches((prev) => prev.map((b) => (b.id === id ? { ...b, status: nextStatus } : b)));
    addAuditLog('RECORD_UPDATED', 'Branch', branch.code, `Changed branch ${branch.code} status to ${nextStatus}.`);
    addNotification('branch', `Branch ${nextStatus}: ${branch.code}`, `${branch.name} was marked ${nextStatus}.`);
    return { ok: true };
  };

  // --- FLEET CRUD ---
  const createVehicle = (payload) => {
    const regExists = vehicles.some(
      (v) => v.registrationNumber.toLowerCase() === payload.registrationNumber.trim().toLowerCase()
    );
    if (regExists) {
      return { ok: false, error: `Registration number "${payload.registrationNumber}" already exists.` };
    }
    const newVehicle = {
      ...payload,
      id: Math.max(0, ...vehicles.map((v) => v.id)) + 1,
      branchId: Number(payload.branchId),
      declaredCapacityM3: Number(payload.declaredCapacityM3),
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    setVehicles((prev) => [newVehicle, ...prev]);
    addAuditLog('RECORD_CREATED', 'Vehicle', newVehicle.registrationNumber, `Registered vehicle ${newVehicle.registrationNumber} (${newVehicle.model}).`);
    addNotification('fleet', `Vehicle Added: ${newVehicle.registrationNumber}`, `${newVehicle.model} (${newVehicle.declaredCapacityM3} m³) added to fleet.`);
    return { ok: true, data: newVehicle };
  };

  const updateVehicle = (id, payload) => {
    const regExists = vehicles.some(
      (v) => v.id !== id && v.registrationNumber.toLowerCase() === payload.registrationNumber.trim().toLowerCase()
    );
    if (regExists) {
      return { ok: false, error: `Another vehicle uses registration "${payload.registrationNumber}".` };
    }
    setVehicles((prev) =>
      prev.map((v) =>
        v.id === id
          ? {
              ...v,
              ...payload,
              branchId: Number(payload.branchId),
              declaredCapacityM3: Number(payload.declaredCapacityM3),
            }
          : v
      )
    );
    addAuditLog('RECORD_UPDATED', 'Vehicle', payload.registrationNumber, `Updated vehicle record ${payload.registrationNumber}.`);
    addNotification('fleet', `Vehicle Updated: ${payload.registrationNumber}`, `Status: ${payload.availabilityStatus} • Maintenance: ${payload.maintenanceStatus}.`);
    return { ok: true };
  };

  const deleteOrToggleVehicle = (id, mode = 'deactivate') => {
    const vehicle = vehicles.find((v) => v.id === id);
    if (!vehicle) return { ok: false, error: 'Vehicle not found.' };

    const activeCargo = cargoRecords.filter((c) => c.vehicleId === id && c.status !== 'Archived');
    if (mode === 'delete') {
      if (activeCargo.length > 0) {
        return {
          ok: false,
          error: `Cannot delete ${vehicle.registrationNumber}: ${activeCargo.length} active cargo record(s) reference this vehicle. Reassign or archive cargo first, or deactivate the vehicle.`,
        };
      }
      setVehicles((prev) => prev.filter((v) => v.id !== id));
      addAuditLog('RECORD_DELETED', 'Vehicle', vehicle.registrationNumber, `Deleted vehicle ${vehicle.registrationNumber}.`);
      return { ok: true };
    }

    const nextActive = !vehicle.isActive;
    setVehicles((prev) =>
      prev.map((v) =>
        v.id === id
          ? {
              ...v,
              isActive: nextActive,
              availabilityStatus: nextActive ? 'Available' : 'Deactivated',
            }
          : v
      )
    );
    addAuditLog('RECORD_UPDATED', 'Vehicle', vehicle.registrationNumber, `${nextActive ? 'Activated' : 'Deactivated'} vehicle ${vehicle.registrationNumber}.`);
    return { ok: true };
  };

  // --- CARGO CRUD ---
  const createCargoRecord = (payload) => {
    const calc = calculateTotalRecordedVolumeM3(
      payload.lengthCm,
      payload.widthCm,
      payload.heightCm,
      payload.quantity
    );
    if (!calc.valid) {
      return { ok: false, error: calc.error };
    }

    const cat = cargoCategories.find((c) => c.id === Number(payload.categoryId));
    const nextNum = 1001 + cargoRecords.length + Math.floor(Math.random() * 50);
    const newId = `CRG-2026-${nextNum}`;

    const newRecord = {
      id: newId,
      categoryId: Number(payload.categoryId),
      categoryName: cat ? cat.name : 'General Freight',
      description: payload.description.trim(),
      lengthCm: Number(payload.lengthCm),
      widthCm: Number(payload.widthCm),
      heightCm: Number(payload.heightCm),
      quantity: Number(payload.quantity),
      branchId: Number(payload.branchId),
      vehicleId: payload.vehicleId ? Number(payload.vehicleId) : null,
      status: payload.status || 'Recorded',
      createdBy: user ? user.fullName : 'System',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setCargoRecords((prev) => [newRecord, ...prev]);
    addAuditLog('RECORD_CREATED', 'CargoRecord', newRecord.id, `Created cargo record ${newRecord.id} (${calc.totalVolumeM3.toFixed(2)} m³).`);
    addNotification('cargo', `New Cargo Record ${newRecord.id}`, `${newRecord.description} (${newRecord.quantity} units, ${calc.totalVolumeM3.toFixed(2)} m³) recorded.`);
    return { ok: true, data: newRecord };
  };

  const updateCargoRecord = (id, payload) => {
    const calc = calculateTotalRecordedVolumeM3(
      payload.lengthCm,
      payload.widthCm,
      payload.heightCm,
      payload.quantity
    );
    if (!calc.valid) {
      return { ok: false, error: calc.error };
    }

    const cat = cargoCategories.find((c) => c.id === Number(payload.categoryId));
    setCargoRecords((prev) =>
      prev.map((rec) =>
        rec.id === id
          ? {
              ...rec,
              categoryId: Number(payload.categoryId),
              categoryName: cat ? cat.name : rec.categoryName,
              description: payload.description.trim(),
              lengthCm: Number(payload.lengthCm),
              widthCm: Number(payload.widthCm),
              heightCm: Number(payload.heightCm),
              quantity: Number(payload.quantity),
              branchId: Number(payload.branchId),
              vehicleId: payload.vehicleId ? Number(payload.vehicleId) : null,
              status: payload.status,
              updatedAt: new Date().toISOString(),
            }
          : rec
      )
    );
    addAuditLog('RECORD_UPDATED', 'CargoRecord', id, `Updated cargo record ${id} (${calc.totalVolumeM3.toFixed(2)} m³).`);
    addNotification('cargo', `Cargo Record Updated: ${id}`, `Updated record status to ${payload.status} (${calc.totalVolumeM3.toFixed(2)} m³).`);
    return { ok: true };
  };

  const deleteCargoRecord = (id) => {
    const rec = cargoRecords.find((c) => c.id === id);
    if (!rec) return { ok: false, error: 'Cargo record not found.' };
    if (rec.status === 'Assigned') {
      return {
        ok: false,
        error: `Safeguard: Cargo record ${id} is currently "Assigned". Change its status to "Archived" or "Hold" before deleting.`,
      };
    }
    setCargoRecords((prev) => prev.filter((c) => c.id !== id));
    addAuditLog('RECORD_DELETED', 'CargoRecord', id, `Deleted cargo record ${id} (${rec.description}).`);
    return { ok: true };
  };

  // --- USER MANAGEMENT ---
  const createUser = (payload) => {
    const emailExists = users.some(
      (u) => u.email.toLowerCase() === payload.email.trim().toLowerCase()
    );
    if (emailExists) {
      return { ok: false, error: `User with email "${payload.email}" already exists.` };
    }
    const newUser = {
      id: Math.max(0, ...users.map((u) => u.id)) + 1,
      fullName: payload.fullName.trim(),
      email: payload.email.trim().toLowerCase(),
      passwordDemo: payload.password || 'Welcome@123',
      role: payload.role,
      status: payload.status || 'Active',
      branchIds: payload.branchIds || [],
      department: payload.department || 'Logistics Operations',
      lastLoginAt: null,
      createdAt: new Date().toISOString(),
    };
    setUsers((prev) => [newUser, ...prev]);
    addAuditLog('RECORD_CREATED', 'User', `USR-${newUser.id}`, `Created user ${newUser.fullName} with role ${newUser.role}.`);
    addNotification('permission', `New User Account: ${newUser.fullName}`, `Assigned role ${newUser.role} across ${newUser.branchIds.length} branch(es).`);
    return { ok: true, data: newUser };
  };

  const updateUser = (id, payload) => {
    const existing = users.find((u) => u.id === id);
    if (!existing) return { ok: false, error: 'User not found.' };

    const emailExists = users.some(
      (u) => u.id !== id && u.email.toLowerCase() === payload.email.trim().toLowerCase()
    );
    if (emailExists) {
      return { ok: false, error: `Email "${payload.email}" is already used by another account.` };
    }

    const updated = {
      ...existing,
      fullName: payload.fullName.trim(),
      email: payload.email.trim().toLowerCase(),
      role: payload.role,
      status: payload.status,
      branchIds: payload.branchIds,
      department: payload.department,
      ...(payload.password ? { passwordDemo: payload.password } : {}),
    };

    setUsers((prev) => prev.map((u) => (u.id === id ? updated : u)));
    refreshSessionUser(updated);

    const roleOrBranchChanged =
      existing.role !== updated.role ||
      JSON.stringify([...existing.branchIds].sort()) !== JSON.stringify([...updated.branchIds].sort()) ||
      existing.status !== updated.status;

    addAuditLog(
      roleOrBranchChanged ? 'PERMISSION_CHANGED' : 'RECORD_UPDATED',
      'User',
      `USR-${id}`,
      `Updated user ${updated.fullName} (Role: ${updated.role}, Status: ${updated.status}).`
    );

    if (roleOrBranchChanged) {
      addNotification(
        'permission',
        `Permissions Updated: ${updated.fullName}`,
        `Role set to ${updated.role}, Status: ${updated.status}, Branches: ${updated.branchIds.length}.`
      );
    }

    return { ok: true };
  };

  const sendAdminBroadcast = (title, message) => {
    addNotification('admin', title, message);
    addAuditLog('ADMIN_MESSAGE', 'Notification', `MSG-${Date.now()}`, `Sent administrative broadcast: "${title}".`);
    return { ok: true };
  };

  const logReportExport = (reportTitle, format) => {
    addAuditLog('REPORT_GENERATED', 'Report', format.toUpperCase(), `Generated ${reportTitle} (${format.toUpperCase()}).`);
    addNotification('report', `Report Generated (${format.toUpperCase()})`, `${reportTitle} was exported by ${user?.fullName || 'User'}.`);
  };

  const updateSettings = (nextSettings) => {
    setSettings((prev) => ({ ...prev, ...nextSettings }));
    addAuditLog('RECORD_UPDATED', 'Settings', 'SYSTEM', 'Updated administrative system thresholds & preferences.');
  };

  return (
    <DataContext.Provider
      value={{
        branches,
        vehicles,
        maintenanceRecords,
        cargoCategories,
        cargoRecords: enrichedCargoRecords,
        users,
        roles,
        notifications,
        auditLogs,
        settings,
        accessibleBranchIds,
        recordLoginAudit,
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
