import { useState, useMemo } from 'react';
import { Package, Plus, Search, Pencil, Trash2, Eye } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { hasPermission } from '../utils/permissions';
import { calculateTotalRecordedVolumeM3, formatNumber } from '../utils/capacity';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';

const CARGO_STATUSES = ['Recorded', 'Assigned', 'Hold', 'Archived'];

const EMPTY_CARGO = {
  categoryId: '',
  description: '',
  lengthCm: '',
  widthCm: '',
  heightCm: '',
  quantity: '',
  branchId: '',
  vehicleId: '',
  status: 'Recorded',
};

export default function CargoPage() {
  const { user } = useAuth();
  const {
    cargoRecords,
    cargoCategories,
    branches,
    vehicles,
    accessibleBranchIds,
    createCargoRecord,
    updateCargoRecord,
    deleteCargoRecord,
  } = useData();

  const canManage = hasPermission(user?.role, 'manageCargo');
  const canDelete = hasPermission(user?.role, 'deleteCargo');

  const scopedBranches = useMemo(
    () => branches.filter((b) => accessibleBranchIds.includes(b.id)),
    [branches, accessibleBranchIds]
  );

  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [viewingRecord, setViewingRecord] = useState(null);
  const [form, setForm] = useState(EMPTY_CARGO);
  const [formError, setFormError] = useState('');
  const [alert, setAlert] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const filteredCargo = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cargoRecords
      .filter((c) => accessibleBranchIds.includes(c.branchId))
      .filter((c) => (branchFilter === 'All' ? true : c.branchId === Number(branchFilter)))
      .filter((c) => (categoryFilter === 'All' ? true : c.categoryId === Number(categoryFilter)))
      .filter((c) => (statusFilter === 'All' ? true : c.status === statusFilter))
      .filter((c) => {
        if (!q) return true;
        return (
          c.id.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          c.categoryName.toLowerCase().includes(q)
        );
      });
  }, [cargoRecords, accessibleBranchIds, branchFilter, categoryFilter, statusFilter, search]);

  const liveVolumePreview = useMemo(
    () =>
      calculateTotalRecordedVolumeM3(
        form.lengthCm,
        form.widthCm,
        form.heightCm,
        form.quantity
      ),
    [form.lengthCm, form.widthCm, form.heightCm, form.quantity]
  );

  const branchVehicles = useMemo(
    () =>
      vehicles.filter(
        (v) => v.isActive && (!form.branchId || v.branchId === Number(form.branchId))
      ),
    [vehicles, form.branchId]
  );

  const branchName = (id) => branches.find((b) => b.id === id)?.name || '—';
  const vehicleReg = (id) => vehicles.find((v) => v.id === id)?.registrationNumber || 'Unassigned';

  const openCreate = () => {
    setEditingRecord(null);
    setForm({
      ...EMPTY_CARGO,
      categoryId: cargoCategories[0]?.id ? String(cargoCategories[0].id) : '',
      branchId: scopedBranches[0]?.id ? String(scopedBranches[0].id) : '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (rec) => {
    setEditingRecord(rec);
    setForm({
      categoryId: String(rec.categoryId),
      description: rec.description,
      lengthCm: String(rec.lengthCm),
      widthCm: String(rec.widthCm),
      heightCm: String(rec.heightCm),
      quantity: String(rec.quantity),
      branchId: String(rec.branchId),
      vehicleId: rec.vehicleId ? String(rec.vehicleId) : '',
      status: rec.status,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!form.categoryId || !form.description.trim() || !form.branchId) {
      setFormError('Category, description, and branch are required.');
      return;
    }

    if (!liveVolumePreview.valid) {
      setFormError(liveVolumePreview.error);
      return;
    }

    const res = editingRecord
      ? await updateCargoRecord(editingRecord.id, form)
      : await createCargoRecord(form);

    if (!res.ok) {
      setFormError(res.error);
      return;
    }

    setAlert({
      type: 'success',
      text: editingRecord
        ? `Cargo record ${editingRecord.id} updated.`
        : `Cargo record ${res.data.id} created.`,
    });
    setModalOpen(false);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const res = await deleteCargoRecord(deleteTarget.id);
    if (!res.ok) {
      setAlert({ type: 'error', text: res.error });
    } else {
      setAlert({ type: 'success', text: `Cargo record ${deleteTarget.id} deleted.` });
    }
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Cargo Records</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Manage commercial cargo entries, package dimensions (cm), quantities, and volumetric totals.
          </p>
        </div>
        {canManage && (
          <button type="button" onClick={openCreate} className="btn-primary">
            <Plus className="h-4 w-4" />
            Add Cargo Record
          </button>
        )}
      </div>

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

      {/* Search & Filters */}
      <div className="enterprise-card grid grid-cols-1 gap-3 p-4 md:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, description..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
          className="input-field"
        >
          <option value="All">All Branches</option>
          {scopedBranches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="input-field"
        >
          <option value="All">All Categories</option>
          {cargoCategories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="input-field"
        >
          <option value="All">All Statuses</option>
          {CARGO_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      {filteredCargo.length === 0 ? (
        <EmptyState
          title="No cargo records match"
          description="Try resetting your filters or add a new cargo record."
        />
      ) : (
        <div className="enterprise-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Record ID & Description</th>
                  <th className="px-5 py-3.5 font-semibold">Category</th>
                  <th className="px-5 py-3.5 font-semibold">Dimensions (cm)</th>
                  <th className="px-5 py-3.5 font-semibold">Qty</th>
                  <th className="px-5 py-3.5 font-semibold">Total Volume</th>
                  <th className="px-5 py-3.5 font-semibold">Branch & Vehicle</th>
                  <th className="px-5 py-3.5 font-semibold">Status</th>
                  <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCargo.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                          <Package className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="font-semibold text-brand-700">{rec.id}</p>
                          <p className="max-w-[210px] truncate font-medium text-slate-900">
                            {rec.description}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{rec.categoryName}</td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {rec.lengthCm} × {rec.widthCm} × {rec.heightCm}
                      <span className="block text-[10px] text-slate-400">
                        {formatNumber(rec.packageVolumeM3, 3)} m³/pkg
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-medium text-slate-900">{rec.quantity}</td>
                    <td className="px-5 py-3.5 font-semibold text-slate-900">
                      {formatNumber(rec.totalVolumeM3, 2)} m³
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-800">{branchName(rec.branchId)}</p>
                      <p className="text-[11px] text-slate-400">
                        Vehicle: {vehicleReg(rec.vehicleId)}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={rec.status} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewingRecord(rec)}
                          className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="View record"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => openEdit(rec)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-brand-50 hover:text-brand-700"
                            title="Edit record"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(rec)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                            title="Delete record"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRecord ? `Edit Cargo Record — ${editingRecord.id}` : 'Add Cargo Record'}
        subtitle="Dimensions in centimetres (cm) automatically calculate cubic metres (m³)"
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
                Cargo Category *
              </label>
              <select
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                className="input-field"
                required
              >
                {cargoCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Status *</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="input-field"
              >
                {CARGO_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Cargo Description *
              </label>
              <input
                type="text"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="e.g. Palletized Retail Electronic Displays"
                className="input-field"
                required
              />
            </div>

            <div className="sm:col-span-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Length (cm) *
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.1"
                  value={form.lengthCm}
                  onChange={(e) => setForm({ ...form, lengthCm: e.target.value })}
                  className="input-field"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Width (cm) *
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.1"
                  value={form.widthCm}
                  onChange={(e) => setForm({ ...form, widthCm: e.target.value })}
                  className="input-field"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Height (cm) *
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.1"
                  value={form.heightCm}
                  onChange={(e) => setForm({ ...form, heightCm: e.target.value })}
                  className="input-field"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Quantity *
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                  className="input-field"
                  required
                />
              </div>
            </div>

            {/* Live Volumetric Preview */}
            <div className="sm:col-span-2 rounded-xl border border-brand-200 bg-brand-50/70 p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-brand-900">
                  Calculated Informational Volume:
                </span>
                {liveVolumePreview.valid ? (
                  <span className="font-bold text-brand-700">
                    {formatNumber(liveVolumePreview.packageVolumeM3, 4)} m³/pkg × {form.quantity} ={' '}
                    {formatNumber(liveVolumePreview.totalVolumeM3, 2)} m³ total
                  </span>
                ) : (
                  <span className="text-slate-500">Enter positive dimensions & integer quantity</span>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Associated Branch *
              </label>
              <select
                value={form.branchId}
                onChange={(e) => setForm({ ...form, branchId: e.target.value, vehicleId: '' })}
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
                Associated Vehicle (Optional)
              </label>
              <select
                value={form.vehicleId}
                onChange={(e) => setForm({ ...form, vehicleId: e.target.value })}
                className="input-field"
              >
                <option value="">None / Warehouse Only</option>
                {branchVehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.registrationNumber} — {v.model} ({v.declaredCapacityM3} m³)
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              {editingRecord ? 'Save Changes' : 'Create Cargo Record'}
            </button>
          </div>
        </form>
      </Modal>

      {/* View Detail Modal */}
      <Modal
        isOpen={Boolean(viewingRecord)}
        onClose={() => setViewingRecord(null)}
        title={viewingRecord ? `Cargo Record — ${viewingRecord.id}` : ''}
        subtitle="Administrative record details"
        size="md"
      >
        {viewingRecord && (
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="text-slate-500">Category</p>
                <p className="font-semibold text-slate-900">{viewingRecord.categoryName}</p>
              </div>
              <div>
                <p className="text-slate-500">Status</p>
                <StatusBadge status={viewingRecord.status} className="mt-0.5" />
              </div>
              <div className="col-span-2">
                <p className="text-slate-500">Description</p>
                <p className="font-semibold text-slate-900">{viewingRecord.description}</p>
              </div>
              <div>
                <p className="text-slate-500">Dimensions (L × W × H)</p>
                <p className="font-medium text-slate-800">
                  {viewingRecord.lengthCm} × {viewingRecord.widthCm} × {viewingRecord.heightCm} cm
                </p>
              </div>
              <div>
                <p className="text-slate-500">Quantity & Total Volume</p>
                <p className="font-semibold text-brand-700">
                  {viewingRecord.quantity} units • {formatNumber(viewingRecord.totalVolumeM3, 2)} m³
                </p>
              </div>
              <div>
                <p className="text-slate-500">Branch</p>
                <p className="font-medium text-slate-800">{branchName(viewingRecord.branchId)}</p>
              </div>
              <div>
                <p className="text-slate-500">Associated Vehicle</p>
                <p className="font-medium text-slate-800">{vehicleReg(viewingRecord.vehicleId)}</p>
              </div>
              <div>
                <p className="text-slate-500">Recorded By</p>
                <p className="font-medium text-slate-800">{viewingRecord.createdBy}</p>
              </div>
              <div>
                <p className="text-slate-500">Created At</p>
                <p className="font-medium text-slate-800">
                  {new Date(viewingRecord.createdAt).toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete Cargo Record"
        message={`Are you sure you want to delete cargo record "${deleteTarget?.id}"? Safeguard: Assigned records must be changed to Archived or Hold before deletion.`}
        confirmLabel="Delete Record"
      />
    </div>
  );
}
