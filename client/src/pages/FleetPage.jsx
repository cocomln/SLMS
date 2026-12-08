import { useState, useMemo } from 'react';
import { Truck, Plus, Search, Pencil, Power, Trash2, Wrench } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { hasPermission } from '../utils/permissions';
import { formatNumber } from '../utils/capacity';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import InformationalNotice from '../components/InformationalNotice';

const CATEGORIES = ['Heavy Box Truck', 'Medium Van', 'Container Carrier', 'Refrigerated Unit', 'Light Commercial'];
const AVAILABILITY_OPTIONS = ['Available', 'Assigned', 'Maintenance', 'Deactivated'];
const MAINTENANCE_OPTIONS = ['Up to Date', 'Due Soon', 'In Service', 'Overdue'];

const EMPTY_VEHICLE = {
  registrationNumber: '',
  category: 'Heavy Box Truck',
  model: '',
  declaredCapacityM3: '',
  branchId: '',
  availabilityStatus: 'Available',
  maintenanceStatus: 'Up to Date',
  registrationExpiry: '',
  lastMaintenanceDate: '',
  nextMaintenanceDate: '',
  notes: '',
};

export default function FleetPage() {
  const { user } = useAuth();
  const {
    vehicles,
    branches,
    accessibleBranchIds,
    createVehicle,
    updateVehicle,
    deleteOrToggleVehicle,
  } = useData();

  const canManage = hasPermission(user?.role, 'manageFleet');
  const canDelete = hasPermission(user?.role, 'deleteFleet');

  const scopedBranches = useMemo(
    () => branches.filter((b) => accessibleBranchIds.includes(b.id)),
    [branches, accessibleBranchIds]
  );

  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState(null);
  const [form, setForm] = useState(EMPTY_VEHICLE);
  const [formError, setFormError] = useState('');
  const [alert, setAlert] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);

  const filteredVehicles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehicles
      .filter((v) => accessibleBranchIds.includes(v.branchId))
      .filter((v) => (branchFilter === 'All' ? true : v.branchId === Number(branchFilter)))
      .filter((v) => (statusFilter === 'All' ? true : v.availabilityStatus === statusFilter))
      .filter((v) => {
        if (!q) return true;
        return (
          v.registrationNumber.toLowerCase().includes(q) ||
          v.model.toLowerCase().includes(q) ||
          v.category.toLowerCase().includes(q)
        );
      });
  }, [vehicles, accessibleBranchIds, search, branchFilter, statusFilter]);

  const branchName = (id) => branches.find((b) => b.id === id)?.name || 'Unassigned';

  const openCreate = () => {
    setEditingVehicle(null);
    setForm({
      ...EMPTY_VEHICLE,
      branchId: scopedBranches[0]?.id ? String(scopedBranches[0].id) : '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (v) => {
    setEditingVehicle(v);
    setForm({
      registrationNumber: v.registrationNumber,
      category: v.category,
      model: v.model,
      declaredCapacityM3: v.declaredCapacityM3,
      branchId: String(v.branchId),
      availabilityStatus: v.availabilityStatus,
      maintenanceStatus: v.maintenanceStatus,
      registrationExpiry: v.registrationExpiry || '',
      lastMaintenanceDate: v.lastMaintenanceDate || '',
      nextMaintenanceDate: v.nextMaintenanceDate || '',
      notes: v.notes || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!form.registrationNumber.trim() || !form.model.trim() || !form.branchId) {
      setFormError('Registration number, model, and branch association are required.');
      return;
    }

    const cap = Number(form.declaredCapacityM3);
    if (!Number.isFinite(cap) || cap <= 0) {
      setFormError('Declared capacity must be a positive number in m³.');
      return;
    }

    const res = editingVehicle ? await updateVehicle(editingVehicle.id, form) : await createVehicle(form);
    if (!res.ok) {
      setFormError(res.error);
      return;
    }

    setAlert({
      type: 'success',
      text: editingVehicle
        ? `Vehicle ${form.registrationNumber} updated.`
        : `Vehicle ${form.registrationNumber} registered.`,
    });
    setModalOpen(false);
  };

  const handleConfirm = async () => {
    if (!confirmTarget) return;
    const res = await deleteOrToggleVehicle(confirmTarget.vehicle.id, confirmTarget.mode);
    if (!res.ok) {
      setAlert({ type: 'error', text: res.error });
    } else {
      setAlert({
        type: 'success',
        text:
          confirmTarget.mode === 'delete'
            ? `Vehicle ${confirmTarget.vehicle.registrationNumber} deleted.`
            : `Vehicle ${confirmTarget.vehicle.registrationNumber} status updated.`,
      });
    }
    setConfirmTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Fleet Management</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Administrative vehicle records, declared capacities, branch assignments, and maintenance status.
          </p>
        </div>
        {canManage && (
          <button type="button" onClick={openCreate} className="btn-primary">
            <Plus className="h-4 w-4" />
            Add Vehicle
          </button>
        )}
      </div>

      <InformationalNotice text="Vehicle declared capacities are informational administrative fields only. SLMS does not perform GPS tracking, route dispatch, or physical loading optimization." />

      {alert && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-medium ${
            alert.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          <span>{alert.text}</span>
          <button type="button" onClick={() => setAlert(null)} className="ml-4 underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="enterprise-card flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search registration no., model, or category..."
            className="input-field pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="input-field w-48"
          >
            <option value="All">All Branches</option>
            {scopedBranches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field w-44"
          >
            <option value="All">All Availability</option>
            {AVAILABILITY_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      {filteredVehicles.length === 0 ? (
        <EmptyState
          title="No fleet records found"
          description="Adjust your search or branch filter, or register a new commercial vehicle."
        />
      ) : (
        <div className="enterprise-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Registration & Model</th>
                  <th className="px-5 py-3.5 font-semibold">Category</th>
                  <th className="px-5 py-3.5 font-semibold">Branch Association</th>
                  <th className="px-5 py-3.5 font-semibold">Declared Capacity</th>
                  <th className="px-5 py-3.5 font-semibold">Availability</th>
                  <th className="px-5 py-3.5 font-semibold">Maintenance</th>
                  <th className="px-5 py-3.5 font-semibold">Reg. / Next Service</th>
                  <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVehicles.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                          <Truck className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">{v.registrationNumber}</p>
                          <p className="text-[11px] text-slate-500">{v.model}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{v.category}</td>
                    <td className="px-5 py-3.5 font-medium text-slate-800">{branchName(v.branchId)}</td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {formatNumber(v.declaredCapacityM3, 1)} m³
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={v.availabilityStatus} />
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={v.maintenanceStatus} />
                    </td>
                    <td className="px-5 py-3.5 text-[11px] text-slate-500">
                      <p>Reg Exp: {v.registrationExpiry || '—'}</p>
                      <p className="flex items-center gap-1">
                        <Wrench className="h-3 w-3" /> Next: {v.nextMaintenanceDate || '—'}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {canManage ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(v)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-brand-50 hover:text-brand-700"
                            title="Edit vehicle"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmTarget({ vehicle: v, mode: 'deactivate' })}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-700"
                            title={v.isActive ? 'Deactivate' : 'Activate'}
                          >
                            <Power className="h-4 w-4" />
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setConfirmTarget({ vehicle: v, mode: 'delete' })}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                              title="Delete vehicle"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">Read-only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editingVehicle
            ? `Edit Vehicle — ${editingVehicle.registrationNumber}`
            : 'Register Fleet Vehicle'
        }
        subtitle="Administrative vehicle record and declared volumetric capacity"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Registration Number *
              </label>
              <input
                type="text"
                value={form.registrationNumber}
                onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })}
                placeholder="MH-02-CF-9021"
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Vehicle Category *
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="input-field"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Vehicle Model *
              </label>
              <input
                type="text"
                value={form.model}
                onChange={(e) => setForm({ ...form, model: e.target.value })}
                placeholder="Tata Prima 5530.S"
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Declared Capacity (m³) *
              </label>
              <input
                type="number"
                step="0.1"
                min="0.5"
                value={form.declaredCapacityM3}
                onChange={(e) => setForm({ ...form, declaredCapacityM3: e.target.value })}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Branch Association *
              </label>
              <select
                value={form.branchId}
                onChange={(e) => setForm({ ...form, branchId: e.target.value })}
                className="input-field"
                required
              >
                <option value="">Select branch...</option>
                {scopedBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Availability Status
              </label>
              <select
                value={form.availabilityStatus}
                onChange={(e) => setForm({ ...form, availabilityStatus: e.target.value })}
                className="input-field"
              >
                {AVAILABILITY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Maintenance Status
              </label>
              <select
                value={form.maintenanceStatus}
                onChange={(e) => setForm({ ...form, maintenanceStatus: e.target.value })}
                className="input-field"
              >
                {MAINTENANCE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Registration Expiry
              </label>
              <input
                type="date"
                value={form.registrationExpiry}
                onChange={(e) => setForm({ ...form, registrationExpiry: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Last Maintenance Date
              </label>
              <input
                type="date"
                value={form.lastMaintenanceDate}
                onChange={(e) => setForm({ ...form, lastMaintenanceDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Next Maintenance Due
              </label>
              <input
                type="date"
                value={form.nextMaintenanceDate}
                onChange={(e) => setForm({ ...form, nextMaintenanceDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Administrative Notes
              </label>
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {editingVehicle ? 'Save Changes' : 'Register Vehicle'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleConfirm}
        title={
          confirmTarget?.mode === 'delete'
            ? 'Delete Vehicle Record'
            : confirmTarget?.vehicle?.isActive
            ? 'Deactivate Vehicle'
            : 'Activate Vehicle'
        }
        message={
          confirmTarget?.mode === 'delete'
            ? `Permanently delete ${confirmTarget?.vehicle?.registrationNumber}? This is prevented if active cargo records reference this vehicle.`
            : `Toggle active state for ${confirmTarget?.vehicle?.registrationNumber}?`
        }
        confirmLabel={confirmTarget?.mode === 'delete' ? 'Delete Vehicle' : 'Confirm'}
        tone={confirmTarget?.mode === 'delete' ? 'danger' : 'warning'}
      />
    </div>
  );
}
