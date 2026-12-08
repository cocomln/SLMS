import { useState, useMemo } from 'react';
import { Building2, Plus, Search, Pencil, Power, Trash2, Eye } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { hasPermission } from '../utils/permissions';
import { formatNumber } from '../utils/capacity';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';

const EMPTY_FORM = {
  code: '',
  name: '',
  city: '',
  state: '',
  address: '',
  managerName: '',
  contactPhone: '',
  contactEmail: '',
  declaredCapacityM3: '',
  status: 'Active',
};

export default function BranchesPage() {
  const { user } = useAuth();
  const {
    branches,
    vehicles,
    cargoRecords,
    accessibleBranchIds,
    createBranch,
    updateBranch,
    deleteOrDeactivateBranch,
  } = useData();

  const canManage = hasPermission(user?.role, 'manageBranches');
  const canDelete = hasPermission(user?.role, 'deleteBranches');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBranch, setEditingBranch] = useState(null);
  const [viewingBranch, setViewingBranch] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [actionAlert, setActionAlert] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);

  const filteredBranches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return branches
      .filter((b) => accessibleBranchIds.includes(b.id))
      .filter((b) => (statusFilter === 'All' ? true : b.status === statusFilter))
      .filter((b) => {
        if (!q) return true;
        return (
          b.name.toLowerCase().includes(q) ||
          b.code.toLowerCase().includes(q) ||
          b.city.toLowerCase().includes(q) ||
          b.managerName.toLowerCase().includes(q)
        );
      });
  }, [branches, accessibleBranchIds, search, statusFilter]);

  const openCreateModal = () => {
    setEditingBranch(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (branch) => {
    setEditingBranch(branch);
    setForm({
      code: branch.code,
      name: branch.name,
      city: branch.city,
      state: branch.state,
      address: branch.address,
      managerName: branch.managerName,
      contactPhone: branch.contactPhone,
      contactEmail: branch.contactEmail,
      declaredCapacityM3: branch.declaredCapacityM3,
      status: branch.status,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!form.code.trim() || !form.name.trim() || !form.city.trim()) {
      setFormError('Branch code, name, and city are required.');
      return;
    }
    const cap = Number(form.declaredCapacityM3);
    if (!Number.isFinite(cap) || cap <= 0) {
      setFormError('Declared administrative capacity must be a positive number (m³).');
      return;
    }

    const res = editingBranch
      ? await updateBranch(editingBranch.id, form)
      : await createBranch(form);

    if (!res.ok) {
      setFormError(res.error);
      return;
    }

    setActionAlert({
      type: 'success',
      text: editingBranch ? 'Branch record updated.' : 'New branch registered successfully.',
    });
    setModalOpen(false);
  };

  const handleConfirmAction = async () => {
    if (!confirmTarget) return;
    const res = await deleteOrDeactivateBranch(confirmTarget.branch.id, confirmTarget.mode);
    if (!res.ok) {
      setActionAlert({ type: 'error', text: res.error });
    } else {
      setActionAlert({
        type: 'success',
        text:
          confirmTarget.mode === 'delete'
            ? `Branch ${confirmTarget.branch.code} deleted.`
            : `Branch ${confirmTarget.branch.code} status updated.`,
      });
    }
    setConfirmTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Branch Management</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Administer commercial distribution hubs, declared storage capacities, and branch links.
          </p>
        </div>
        {canManage && (
          <button type="button" onClick={openCreateModal} className="btn-primary">
            <Plus className="h-4 w-4" />
            Add Branch
          </button>
        )}
      </div>

      {actionAlert && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs font-medium ${
            actionAlert.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          <span>{actionAlert.text}</span>
          <button
            type="button"
            onClick={() => setActionAlert(null)}
            className="ml-4 underline hover:opacity-80"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="enterprise-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search branch code, name, city, or manager..."
            className="input-field pl-9"
          />
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-medium text-slate-500">Status:</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field w-36"
          >
            <option value="All">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>
      </div>

      {/* Branches Table */}
      {filteredBranches.length === 0 ? (
        <EmptyState
          title="No branches found"
          description="Try clearing your search or status filter, or add a new commercial branch."
        />
      ) : (
        <div className="enterprise-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Branch Code & Name</th>
                  <th className="px-5 py-3.5 font-semibold">Location</th>
                  <th className="px-5 py-3.5 font-semibold">Manager & Contact</th>
                  <th className="px-5 py-3.5 font-semibold">Declared Capacity</th>
                  <th className="px-5 py-3.5 font-semibold">Linked Assets</th>
                  <th className="px-5 py-3.5 font-semibold">Status</th>
                  <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBranches.map((branch) => {
                  const vCount = vehicles.filter((v) => v.branchId === branch.id).length;
                  const cCount = cargoRecords.filter(
                    (c) => c.branchId === branch.id && c.status !== 'Archived'
                  ).length;

                  return (
                    <tr key={branch.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                            <Building2 className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">{branch.name}</p>
                            <p className="text-[11px] font-medium text-brand-600">{branch.code}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">
                        <p className="font-medium">
                          {branch.city}, {branch.state}
                        </p>
                        <p className="max-w-[200px] truncate text-[11px] text-slate-400">
                          {branch.address}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">
                        <p className="font-medium">{branch.managerName}</p>
                        <p className="text-[11px] text-slate-400">{branch.contactPhone}</p>
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {formatNumber(branch.declaredCapacityM3, 0)} m³
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">
                        {vCount} vehicles • {cCount} cargo
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={branch.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setViewingBranch(branch)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title="View branch administrative records"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {canManage && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(branch)}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-brand-50 hover:text-brand-700"
                                title="Edit branch"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmTarget({ branch, mode: 'deactivate' })}
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-50 hover:text-amber-700"
                                title={branch.status === 'Active' ? 'Deactivate' : 'Activate'}
                              >
                                <Power className="h-4 w-4" />
                              </button>
                            </>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setConfirmTarget({ branch, mode: 'delete' })}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                              title="Delete branch"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingBranch ? `Edit Branch — ${editingBranch.code}` : 'Register New Branch'}
        subtitle="Administrative branch registry details"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Branch Code *
              </label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="e.g. BR-HYD-06"
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Branch Name *
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Hyderabad Central Freight Hub"
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">City *</label>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">State</label>
              <input
                type="text"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className="input-field"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Street Address
              </label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Branch Manager
              </label>
              <input
                type="text"
                value={form.managerName}
                onChange={(e) => setForm({ ...form, managerName: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Declared Capacity (m³) *
              </label>
              <input
                type="number"
                step="0.1"
                min="1"
                value={form.declaredCapacityM3}
                onChange={(e) => setForm({ ...form, declaredCapacityM3: e.target.value })}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Contact Phone
              </label>
              <input
                type="text"
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Contact Email
              </label>
              <input
                type="email"
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {editingBranch ? 'Save Changes' : 'Create Branch'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Branch Details Modal */}
      <Modal
        isOpen={Boolean(viewingBranch)}
        onClose={() => setViewingBranch(null)}
        title={viewingBranch ? `${viewingBranch.name} (${viewingBranch.code})` : ''}
        subtitle="Branch administrative summary & associated records"
        size="lg"
      >
        {viewingBranch && (
          <div className="space-y-5 text-xs">
            <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="text-slate-500">Manager</p>
                <p className="font-semibold text-slate-900">{viewingBranch.managerName}</p>
              </div>
              <div>
                <p className="text-slate-500">Declared Capacity</p>
                <p className="font-semibold text-slate-900">
                  {formatNumber(viewingBranch.declaredCapacityM3, 0)} m³ (Informational)
                </p>
              </div>
              <div>
                <p className="text-slate-500">Contact</p>
                <p className="font-medium text-slate-800">
                  {viewingBranch.contactPhone} • {viewingBranch.contactEmail}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Status</p>
                <StatusBadge status={viewingBranch.status} className="mt-0.5" />
              </div>
            </div>

            <div>
              <h4 className="mb-2 font-semibold text-slate-900">
                Assigned Fleet ({vehicles.filter((v) => v.branchId === viewingBranch.id).length})
              </h4>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {vehicles
                  .filter((v) => v.branchId === viewingBranch.id)
                  .map((v) => (
                    <div key={v.id} className="flex items-center justify-between px-3 py-2">
                      <div>
                        <span className="font-semibold text-slate-900">{v.registrationNumber}</span>
                        <span className="ml-2 text-slate-500">{v.model}</span>
                      </div>
                      <StatusBadge status={v.availabilityStatus} />
                    </div>
                  ))}
                {vehicles.filter((v) => v.branchId === viewingBranch.id).length === 0 && (
                  <p className="p-3 text-slate-500">No vehicles currently associated.</p>
                )}
              </div>
            </div>

            <div>
              <h4 className="mb-2 font-semibold text-slate-900">
                Cargo Records ({cargoRecords.filter((c) => c.branchId === viewingBranch.id).length})
              </h4>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {cargoRecords
                  .filter((c) => c.branchId === viewingBranch.id)
                  .map((c) => (
                    <div key={c.id} className="flex items-center justify-between px-3 py-2">
                      <div>
                        <span className="font-semibold text-brand-700">{c.id}</span>
                        <span className="ml-2 text-slate-700">{c.description}</span>
                      </div>
                      <span className="font-semibold text-slate-900">
                        {formatNumber(c.totalVolumeM3, 2)} m³
                      </span>
                    </div>
                  ))}
                {cargoRecords.filter((c) => c.branchId === viewingBranch.id).length === 0 && (
                  <p className="p-3 text-slate-500">No cargo records associated.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={handleConfirmAction}
        title={
          confirmTarget?.mode === 'delete'
            ? 'Delete Branch Record'
            : confirmTarget?.branch?.status === 'Active'
            ? 'Deactivate Branch'
            : 'Activate Branch'
        }
        message={
          confirmTarget?.mode === 'delete'
            ? `Are you sure you want to permanently delete "${confirmTarget?.branch?.name}"? Deletion is blocked if active vehicles or cargo remain linked.`
            : `Are you sure you want to change "${confirmTarget?.branch?.name}" to ${
                confirmTarget?.branch?.status === 'Active' ? 'Inactive' : 'Active'
              }?`
        }
        confirmLabel={confirmTarget?.mode === 'delete' ? 'Delete Branch' : 'Confirm'}
        tone={confirmTarget?.mode === 'delete' ? 'danger' : 'warning'}
      />
    </div>
  );
}
