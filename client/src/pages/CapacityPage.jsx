import { useState, useMemo } from 'react';
import { Calculator, AlertTriangle, CheckCircle2 } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { useData } from '../context/DataContext';
import {
  calculateTotalRecordedVolumeM3,
  calculateCapacitySummary,
  formatNumber,
} from '../utils/capacity';
import InformationalNotice from '../components/InformationalNotice';
import StatusBadge from '../components/StatusBadge';

export default function CapacityPage() {
  const { branches, vehicles, cargoRecords, accessibleBranchIds, settings } = useData();

  const [viewMode, setViewMode] = useState('branches'); // 'branches' | 'vehicles'

  // Interactive What-If Calculator state
  const [calcLength, setCalcLength] = useState('120');
  const [calcWidth, setCalcWidth] = useState('100');
  const [calcHeight, setCalcHeight] = useState('100');
  const [calcQty, setCalcQty] = useState('25');
  const [calcDeclaredCap, setCalcDeclaredCap] = useState('68');

  const calcResult = useMemo(() => {
    const vol = calculateTotalRecordedVolumeM3(calcLength, calcWidth, calcHeight, calcQty);
    const summary = calculateCapacitySummary(calcDeclaredCap, vol.valid ? vol.totalVolumeM3 : NaN);
    return { vol, summary };
  }, [calcLength, calcWidth, calcHeight, calcQty, calcDeclaredCap]);

  const branchCapacities = useMemo(() => {
    return branches
      .filter((b) => accessibleBranchIds.includes(b.id))
      .map((branch) => {
        const activeCargo = cargoRecords.filter(
          (c) => c.branchId === branch.id && c.status !== 'Archived'
        );
        const aggVol = activeCargo.reduce((sum, c) => sum + c.totalVolumeM3, 0);
        const summary = calculateCapacitySummary(branch.declaredCapacityM3, aggVol);
        return {
          id: branch.id,
          code: branch.code,
          name: branch.name,
          recordCount: activeCargo.length,
          ...summary,
        };
      });
  }, [branches, cargoRecords, accessibleBranchIds]);

  const vehicleCapacities = useMemo(() => {
    return vehicles
      .filter((v) => accessibleBranchIds.includes(v.branchId))
      .map((v) => {
        const linkedCargo = cargoRecords.filter(
          (c) => c.vehicleId === v.id && c.status !== 'Archived'
        );
        const aggVol = linkedCargo.reduce((sum, c) => sum + c.totalVolumeM3, 0);
        const summary = calculateCapacitySummary(v.declaredCapacityM3, aggVol);
        const branchName = branches.find((b) => b.id === v.branchId)?.code || '—';
        return {
          id: v.id,
          code: v.registrationNumber,
          name: `${v.model} (${branchName})`,
          recordCount: linkedCargo.length,
          ...summary,
        };
      });
  }, [vehicles, cargoRecords, branches, accessibleBranchIds]);

  const activeList = viewMode === 'branches' ? branchCapacities : vehicleCapacities;

  const warnings = useMemo(
    () =>
      activeList.filter(
        (item) =>
          !item.valid ||
          item.status === 'Exceeded' ||
          (item.utilizationPct !== null &&
            item.utilizationPct >= settings.capacityWarningThresholdPct)
      ),
    [activeList, settings.capacityWarningThresholdPct]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">Capacity Overview</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Informational volumetric utilization estimates across branches and registered vehicles.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setViewMode('branches')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              viewMode === 'branches'
                ? 'bg-brand-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Branch Capacity
          </button>
          <button
            type="button"
            onClick={() => setViewMode('vehicles')}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              viewMode === 'vehicles'
                ? 'bg-brand-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Vehicle Capacity
          </button>
        </div>
      </div>

      <InformationalNotice />

      {/* Formula Reference + Interactive Calculator */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="enterprise-card p-5 lg:col-span-7">
          <div className="mb-4 flex items-center gap-2">
            <Calculator className="h-4 w-4 text-brand-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Informational Capacity Estimator
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Length (cm)
              </label>
              <input
                type="number"
                value={calcLength}
                onChange={(e) => setCalcLength(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Width (cm)
              </label>
              <input
                type="number"
                value={calcWidth}
                onChange={(e) => setCalcWidth(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Height (cm)
              </label>
              <input
                type="number"
                value={calcHeight}
                onChange={(e) => setCalcHeight(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Quantity
              </label>
              <input
                type="number"
                value={calcQty}
                onChange={(e) => setCalcQty(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                Declared Cap (m³)
              </label>
              <input
                type="number"
                value={calcDeclaredCap}
                onChange={(e) => setCalcDeclaredCap(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          {!calcResult.vol.valid || !calcResult.summary.valid ? (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{calcResult.vol.error || calcResult.summary.warning}</span>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] text-slate-500">Package Volume</p>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {formatNumber(calcResult.vol.packageVolumeM3, 4)} m³
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] text-slate-500">Total Recorded Vol.</p>
                  <p className="mt-1 text-sm font-bold text-brand-700">
                    {formatNumber(calcResult.vol.totalVolumeM3, 2)} m³
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] text-slate-500">Remaining Capacity</p>
                  <p
                    className={`mt-1 text-sm font-bold ${
                      calcResult.summary.remainingCapacityM3 < 0
                        ? 'text-rose-600'
                        : 'text-emerald-700'
                    }`}
                  >
                    {formatNumber(calcResult.summary.remainingCapacityM3, 2)} m³
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] text-slate-500">Utilization %</p>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {formatNumber(calcResult.summary.utilizationPct, 1)}%
                  </p>
                </div>
              </div>

              {calcResult.summary.warning && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{calcResult.summary.warning}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Formula Card & Data Quality Alerts */}
        <div className="enterprise-card flex flex-col justify-between p-5 lg:col-span-5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Standardized Formulas</h2>
            <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
              <p>
                <span className="font-semibold text-slate-900">Package Volume (m³):</span> (L × W ×
                H in cm) ÷ 1,000,000
              </p>
              <p>
                <span className="font-semibold text-slate-900">Total Recorded Volume:</span>{' '}
                Package Volume × Quantity
              </p>
              <p>
                <span className="font-semibold text-slate-900">Remaining Capacity:</span> Declared
                Capacity − Aggregate Recorded Volume
              </p>
              <p>
                <span className="font-semibold text-slate-900">Utilization (%):</span> (Aggregate
                Volume ÷ Declared Capacity) × 100
              </p>
            </div>
          </div>

          <div className="mt-4">
            <h3 className="text-xs font-semibold text-slate-700">
              Administrative Threshold Alerts ({warnings.length})
            </h3>
            {warnings.length === 0 ? (
              <div className="mt-2 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                <span>All entities are within normal informational thresholds.</span>
              </div>
            ) : (
              <div className="mt-2 space-y-1.5">
                {warnings.map((w) => (
                  <div
                    key={w.id}
                    className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
                  >
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>
                      <strong>{w.code}:</strong> {w.warning || `${formatNumber(w.utilizationPct, 1)}% utilization`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Chart */}
      <div className="enterprise-card p-5">
        <div className="mb-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Declared Capacity vs. Aggregate Recorded Volume (m³)
          </h2>
          <p className="text-xs text-slate-500">
            Comparing administrative capacity against active recorded cargo volume
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={activeList} margin={{ top: 10, right: 16, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(val) => `${Number(val).toFixed(2)} m³`} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="declaredCapacityM3" name="Declared Capacity (m³)" fill="#cbd5e1" radius={[6, 6, 0, 0]} />
              <Bar dataKey="aggregateVolumeM3" name="Recorded Volume (m³)" fill="#2563eb" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Summary Table */}
      <div className="enterprise-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Entity</th>
                <th className="px-5 py-3.5 font-semibold">Active Cargo Records</th>
                <th className="px-5 py-3.5 font-semibold">Declared Capacity</th>
                <th className="px-5 py-3.5 font-semibold">Aggregate Recorded Vol.</th>
                <th className="px-5 py-3.5 font-semibold">Reported Remaining</th>
                <th className="px-5 py-3.5 font-semibold">Utilization %</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeList.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-slate-900">{row.name}</p>
                    <p className="text-[11px] font-medium text-brand-600">{row.code}</p>
                  </td>
                  <td className="px-5 py-3.5 text-slate-700">{row.recordCount}</td>
                  <td className="px-5 py-3.5 font-medium text-slate-800">
                    {formatNumber(row.declaredCapacityM3, 1)} m³
                  </td>
                  <td className="px-5 py-3.5 font-semibold text-brand-700">
                    {formatNumber(row.aggregateVolumeM3, 2)} m³
                  </td>
                  <td className="px-5 py-3.5 font-medium text-slate-800">
                    {formatNumber(row.remainingCapacityM3, 2)} m³
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${
                            (row.utilizationPct || 0) > 100
                              ? 'bg-rose-500'
                              : (row.utilizationPct || 0) >= 85
                              ? 'bg-amber-500'
                              : 'bg-brand-600'
                          }`}
                          style={{ width: `${Math.min(100, Math.max(0, row.utilizationPct || 0))}%` }}
                        />
                      </div>
                      <span className="font-semibold text-slate-800">
                        {row.utilizationPct !== null ? `${formatNumber(row.utilizationPct, 1)}%` : '—'}
                      </span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusBadge status={row.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
