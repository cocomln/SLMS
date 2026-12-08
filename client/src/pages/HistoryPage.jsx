import { useState, useMemo } from 'react';
import { History, Search, Truck, Package } from 'lucide-react';
import { useData } from '../context/DataContext';
import { formatNumber } from '../utils/capacity';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';

export default function HistoryPage() {
  const {
    cargoRecords,
    cargoCategories,
    vehicles,
    maintenanceRecords,
    branches,
    accessibleBranchIds,
  } = useData();

  const [tab, setTab] = useState('cargo'); // 'cargo' | 'vehicles'
  const [search, setSearch] = useState('');
  const [branchFilter, setBranchFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const scopedBranches = useMemo(
    () => branches.filter((b) => accessibleBranchIds.includes(b.id)),
    [branches, accessibleBranchIds]
  );

  const branchName = (id) => branches.find((b) => b.id === id)?.name || '—';

  const filteredCargoHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cargoRecords
      .filter((c) => accessibleBranchIds.includes(c.branchId))
      .filter((c) => (branchFilter === 'All' ? true : c.branchId === Number(branchFilter)))
      .filter((c) => (categoryFilter === 'All' ? true : c.categoryId === Number(categoryFilter)))
      .filter((c) => (statusFilter === 'All' ? true : c.status === statusFilter))
      .filter((c) => {
        const d = c.createdAt.slice(0, 10);
        if (fromDate && d < fromDate) return false;
        if (toDate && d > toDate) return false;
        return true;
      })
      .filter((c) => {
        if (!q) return true;
        return (
          c.id.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          c.createdBy.toLowerCase().includes(q)
        );
      });
  }, [cargoRecords, accessibleBranchIds, branchFilter, categoryFilter, statusFilter, fromDate, toDate, search]);

  const filteredVehicleHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vehicles
      .filter((v) => accessibleBranchIds.includes(v.branchId))
      .filter((v) => (branchFilter === 'All' ? true : v.branchId === Number(branchFilter)))
      .filter((v) => (statusFilter === 'All' ? true : v.availabilityStatus === statusFilter))
      .filter((v) => {
        const d = v.createdAt.slice(0, 10);
        if (fromDate && d < fromDate) return false;
        if (toDate && d > toDate) return false;
        return true;
      })
      .filter((v) => {
        if (!q) return true;
        return (
          v.registrationNumber.toLowerCase().includes(q) ||
          v.model.toLowerCase().includes(q) ||
          v.category.toLowerCase().includes(q)
        );
      });
  }, [vehicles, accessibleBranchIds, branchFilter, statusFilter, fromDate, toDate, search]);

  const resetFilters = () => {
    setSearch('');
    setBranchFilter('All');
    setCategoryFilter('All');
    setStatusFilter('All');
    setFromDate('');
    setToDate('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Inventory History</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Search historical cargo and vehicle administrative records by date, branch, category, and status.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => {
              setTab('cargo');
              setStatusFilter('All');
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'cargo' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Package className="h-3.5 w-3.5" />
            Cargo History
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('vehicles');
              setStatusFilter('All');
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'vehicles' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Truck className="h-3.5 w-3.5" />
            Vehicle & Maintenance History
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="enterprise-card space-y-3 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                tab === 'cargo'
                  ? 'Search cargo ID, description, user...'
                  : 'Search registration no., model...'
              }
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
          {tab === 'cargo' ? (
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
          ) : (
            <div className="hidden lg:block" />
          )}
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="input-field"
            title="From date"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="input-field"
            title="To date"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-slate-500">Status:</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input-field w-40"
            >
              <option value="All">All Statuses</option>
              {(tab === 'cargo'
                ? ['Recorded', 'Assigned', 'Hold', 'Archived']
                : ['Available', 'Assigned', 'Maintenance', 'Deactivated']
              ).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <button type="button" onClick={resetFilters} className="text-xs font-medium text-brand-600 hover:underline">
            Reset Filters
          </button>
        </div>
      </div>

      {/* Results */}
      {tab === 'cargo' ? (
        filteredCargoHistory.length === 0 ? (
          <EmptyState
            title="No historical cargo records"
            description="No cargo records matched your selected date, branch, category, or status filters."
          />
        ) : (
          <div className="enterprise-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5 font-semibold">Record ID</th>
                    <th className="px-5 py-3.5 font-semibold">Description</th>
                    <th className="px-5 py-3.5 font-semibold">Category</th>
                    <th className="px-5 py-3.5 font-semibold">Branch</th>
                    <th className="px-5 py-3.5 font-semibold">Qty / Volume</th>
                    <th className="px-5 py-3.5 font-semibold">Status</th>
                    <th className="px-5 py-3.5 font-semibold">Recorded By</th>
                    <th className="px-5 py-3.5 font-semibold">Created Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCargoHistory.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-semibold text-brand-700">{rec.id}</td>
                      <td className="px-5 py-3.5 font-medium text-slate-900">{rec.description}</td>
                      <td className="px-5 py-3.5 text-slate-600">{rec.categoryName}</td>
                      <td className="px-5 py-3.5 text-slate-700">{branchName(rec.branchId)}</td>
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {rec.quantity} units • {formatNumber(rec.totalVolumeM3, 2)} m³
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusBadge status={rec.status} />
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{rec.createdBy}</td>
                      <td className="px-5 py-3.5 text-slate-500">
                        {new Date(rec.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        <div className="space-y-6">
          {filteredVehicleHistory.length === 0 ? (
            <EmptyState
              title="No historical vehicle records"
              description="Adjust your filters to inspect fleet history."
            />
          ) : (
            <div className="enterprise-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className="px-5 py-3.5 font-semibold">Registration</th>
                      <th className="px-5 py-3.5 font-semibold">Model & Category</th>
                      <th className="px-5 py-3.5 font-semibold">Branch</th>
                      <th className="px-5 py-3.5 font-semibold">Last Maintenance</th>
                      <th className="px-5 py-3.5 font-semibold">Availability</th>
                      <th className="px-5 py-3.5 font-semibold">Maintenance Status</th>
                      <th className="px-5 py-3.5 font-semibold">Registered Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredVehicleHistory.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5 font-semibold text-brand-700">
                          {v.registrationNumber}
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-slate-900">{v.model}</p>
                          <p className="text-[11px] text-slate-400">{v.category}</p>
                        </td>
                        <td className="px-5 py-3.5 text-slate-700">{branchName(v.branchId)}</td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {v.lastMaintenanceDate || '—'}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={v.availabilityStatus} />
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={v.maintenanceStatus} />
                        </td>
                        <td className="px-5 py-3.5 text-slate-500">
                          {new Date(v.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Maintenance Log Table */}
          <div className="enterprise-card overflow-hidden">
            <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5">
              <History className="h-4 w-4 text-brand-600" />
              <h2 className="text-sm font-semibold text-slate-900">Maintenance Log History</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Vehicle</th>
                    <th className="px-5 py-3 font-semibold">Service Type</th>
                    <th className="px-5 py-3 font-semibold">Service Date</th>
                    <th className="px-5 py-3 font-semibold">Next Due</th>
                    <th className="px-5 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {maintenanceRecords.map((m) => {
                    const veh = vehicles.find((v) => v.id === m.vehicleId);
                    return (
                      <tr key={m.id}>
                        <td className="px-5 py-3 font-semibold text-slate-900">
                          {veh ? veh.registrationNumber : `Vehicle #${m.vehicleId}`}
                        </td>
                        <td className="px-5 py-3 text-slate-800">{m.serviceType}</td>
                        <td className="px-5 py-3 text-slate-600">{m.serviceDate}</td>
                        <td className="px-5 py-3 text-slate-600">{m.nextDueDate}</td>
                        <td className="px-5 py-3">
                          <StatusBadge status={m.status} />
                        </td>
                        <td className="px-5 py-3 text-slate-500">{m.notes}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
