import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Truck,
  Package,
  Gauge,
  Box,
  ArrowUpRight,
  Bell,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { useData } from '../context/DataContext';
import { calculateCapacitySummary, formatNumber } from '../utils/capacity';
import { MONTHLY_VOLUME_TREND } from '../services/mockData';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import InformationalNotice from '../components/InformationalNotice';

const CHART_COLORS = ['#2563eb', '#3b82f6', '#60a5fa', '#0ea5e9', '#6366f1'];

export default function DashboardPage() {
  const { branches, vehicles, cargoRecords, notifications, accessibleBranchIds } = useData();

  const scopedBranches = useMemo(
    () => branches.filter((b) => accessibleBranchIds.includes(b.id)),
    [branches, accessibleBranchIds]
  );

  const scopedVehicles = useMemo(
    () => vehicles.filter((v) => accessibleBranchIds.includes(v.branchId)),
    [vehicles, accessibleBranchIds]
  );

  const scopedCargo = useMemo(
    () => cargoRecords.filter((c) => accessibleBranchIds.includes(c.branchId)),
    [cargoRecords, accessibleBranchIds]
  );

  const activeCargo = useMemo(
    () => scopedCargo.filter((c) => c.status !== 'Archived'),
    [scopedCargo]
  );

  const totalCargoUnits = useMemo(
    () => activeCargo.reduce((sum, rec) => sum + rec.quantity, 0),
    [activeCargo]
  );

  const totalCargoVolume = useMemo(
    () => activeCargo.reduce((sum, rec) => sum + rec.totalVolumeM3, 0),
    [activeCargo]
  );

  const totalDeclaredBranchCapacity = useMemo(
    () =>
      scopedBranches
        .filter((b) => b.status === 'Active')
        .reduce((sum, b) => sum + Number(b.declaredCapacityM3 || 0), 0),
    [scopedBranches]
  );

  const overallCapacity = useMemo(
    () => calculateCapacitySummary(totalDeclaredBranchCapacity, totalCargoVolume),
    [totalDeclaredBranchCapacity, totalCargoVolume]
  );

  const branchSummaryRows = useMemo(() => {
    return scopedBranches.map((branch) => {
      const branchVehicles = scopedVehicles.filter((v) => v.branchId === branch.id);
      const branchCargo = activeCargo.filter((c) => c.branchId === branch.id);
      const volume = branchCargo.reduce((s, c) => s + c.totalVolumeM3, 0);
      const cap = calculateCapacitySummary(branch.declaredCapacityM3, volume);
      return {
        ...branch,
        vehicleCount: branchVehicles.length,
        cargoCount: branchCargo.length,
        recordedVolumeM3: volume,
        utilizationPct: cap.utilizationPct,
        capacityStatus: cap.status,
      };
    });
  }, [scopedBranches, scopedVehicles, activeCargo]);

  const categoryChartData = useMemo(() => {
    const map = {};
    activeCargo.forEach((rec) => {
      map[rec.categoryName] = (map[rec.categoryName] || 0) + rec.totalVolumeM3;
    });
    return Object.entries(map).map(([name, value]) => ({
      name,
      value: Number(value.toFixed(2)),
    }));
  }, [activeCargo]);

  const trendData = useMemo(() => {
    return MONTHLY_VOLUME_TREND.map((item, idx) =>
      idx === MONTHLY_VOLUME_TREND.length - 1
        ? { ...item, recordedVolume: Number(totalCargoVolume.toFixed(2)) }
        : item
    );
  }, [totalCargoVolume]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Administrative Logistics Overview
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Commercial branch registries, fleet availability, cargo volume totals, and alerts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/cargo" className="btn-secondary">
            Record Cargo
          </Link>
          <Link to="/capacity" className="btn-primary">
            Capacity Calculator
          </Link>
        </div>
      </div>

      <InformationalNotice />

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard
          title="Registered Branches"
          value={scopedBranches.length}
          subtitle={`${scopedBranches.filter((b) => b.status === 'Active').length} active hubs`}
          icon={Building2}
          tone="blue"
        />
        <StatCard
          title="Registered Vehicles"
          value={scopedVehicles.length}
          subtitle={`${scopedVehicles.filter((v) => v.availabilityStatus === 'Available').length} available`}
          icon={Truck}
          tone="indigo"
        />
        <StatCard
          title="Cargo Items"
          value={totalCargoUnits.toLocaleString()}
          subtitle={`${activeCargo.length} active cargo records`}
          icon={Package}
          tone="emerald"
        />
        <StatCard
          title="Cargo Volume"
          value={`${formatNumber(totalCargoVolume, 2)} m³`}
          subtitle="Aggregate active recorded volume"
          icon={Box}
          tone="blue"
        />
        <StatCard
          title="Reported Utilization"
          value={
            overallCapacity.utilizationPct !== null
              ? `${formatNumber(overallCapacity.utilizationPct, 1)}%`
              : '—'
          }
          subtitle={`Of ${formatNumber(totalDeclaredBranchCapacity, 0)} m³ declared`}
          icon={Gauge}
          tone="amber"
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Monthly Recorded Volume Trend */}
        <div className="enterprise-card p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Recorded Cargo Volume Trend (m³)
              </h2>
              <p className="text-xs text-slate-500">
                Six-month administrative freight volume progression
              </p>
            </div>
            <Link
              to="/reports"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700"
            >
              Reports <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="volFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 12 }}
                  formatter={(val) => [`${val} m³`, 'Recorded Volume']}
                />
                <Area
                  type="monotone"
                  dataKey="recordedVolume"
                  stroke="#2563eb"
                  strokeWidth={2.2}
                  fill="url(#volFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Cargo Volume by Category */}
        <div className="enterprise-card p-5 lg:col-span-5">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Cargo Volume by Category (m³)
            </h2>
            <p className="text-xs text-slate-500">Active administrative inventory distribution</p>
          </div>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryChartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {categoryChartData.map((_, index) => (
                    <Cell key={index} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v) => `${v} m³`} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {categoryChartData.map((item, idx) => (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 truncate text-slate-600">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                  />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="font-semibold text-slate-800">{item.value} m³</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Branch Utilization Chart + Recent Notifications */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="enterprise-card p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Branch-Wise Administrative Summary
              </h2>
              <p className="text-xs text-slate-500">
                Recorded cargo volume vs. declared branch capacity
              </p>
            </div>
            <Link to="/branches" className="text-xs font-medium text-brand-600 hover:text-brand-700">
              Manage Branches
            </Link>
          </div>

          <div className="mb-5 h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={branchSummaryRows} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="code" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip formatter={(val) => `${Number(val).toFixed(2)} m³`} />
                <Bar dataKey="recordedVolumeM3" name="Recorded Volume" fill="#2563eb" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-2 font-semibold">Branch</th>
                  <th className="pb-2 font-semibold">Vehicles</th>
                  <th className="pb-2 font-semibold">Recorded Vol.</th>
                  <th className="pb-2 font-semibold">Declared Cap.</th>
                  <th className="pb-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {branchSummaryRows.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 font-medium text-slate-900">
                      {b.name}
                      <span className="ml-1.5 text-[11px] text-slate-400">({b.code})</span>
                    </td>
                    <td className="py-2.5 text-slate-600">{b.vehicleCount}</td>
                    <td className="py-2.5 font-medium text-slate-800">
                      {formatNumber(b.recordedVolumeM3, 2)} m³
                    </td>
                    <td className="py-2.5 text-slate-600">
                      {formatNumber(b.declaredCapacityM3, 0)} m³
                    </td>
                    <td className="py-2.5">
                      <StatusBadge status={b.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Notifications */}
        <div className="enterprise-card flex flex-col p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-brand-600" />
              <h2 className="text-sm font-semibold text-slate-900">Recent Notifications</h2>
            </div>
            <Link
              to="/notifications"
              className="text-xs font-medium text-brand-600 hover:text-brand-700"
            >
              View All
            </Link>
          </div>
          <div className="flex-1 divide-y divide-slate-100">
            {notifications.slice(0, 5).map((n) => (
              <div key={n.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-900">{n.title}</p>
                  {!n.isRead && (
                    <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-600" />
                  )}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{n.message}</p>
                <p className="mt-1 text-[10px] text-slate-400">
                  {n.actor} • {new Date(n.createdAt).toLocaleString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Inventory Records */}
      <div className="enterprise-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Recent Inventory Records</h2>
            <p className="text-xs text-slate-500">Latest cargo administrative entries</p>
          </div>
          <Link to="/cargo" className="text-xs font-medium text-brand-600 hover:text-brand-700">
            Open Cargo Records →
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-5 py-3 font-semibold">Record ID</th>
                <th className="px-5 py-3 font-semibold">Category</th>
                <th className="px-5 py-3 font-semibold">Description</th>
                <th className="px-5 py-3 font-semibold">Qty</th>
                <th className="px-5 py-3 font-semibold">Volume (m³)</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold">Recorded Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scopedCargo.slice(0, 5).map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-semibold text-brand-700">{rec.id}</td>
                  <td className="px-5 py-3 text-slate-700">{rec.categoryName}</td>
                  <td className="px-5 py-3 font-medium text-slate-900">{rec.description}</td>
                  <td className="px-5 py-3 text-slate-700">{rec.quantity}</td>
                  <td className="px-5 py-3 font-semibold text-slate-900">
                    {formatNumber(rec.totalVolumeM3, 2)} m³
                  </td>
                  <td className="px-5 py-3">
                    <StatusBadge status={rec.status} />
                  </td>
                  <td className="px-5 py-3 text-slate-500">
                    {new Date(rec.createdAt).toLocaleDateString()}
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
