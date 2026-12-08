import { useState, useMemo } from 'react';
import { FileDown, FileSpreadsheet, FileBarChart2 } from 'lucide-react';
import { useData } from '../context/DataContext';
import { calculateCapacitySummary, formatNumber } from '../utils/capacity';
import { exportToCSV, exportToPDF } from '../utils/exportUtils';
import InformationalNotice from '../components/InformationalNotice';

const REPORT_TYPES = [
  { id: 'cargo', label: 'Cargo Inventory Summary' },
  { id: 'capacity', label: 'Branch Capacity Summary (Informational)' },
  { id: 'fleet', label: 'Fleet & Maintenance Registry' },
];

export default function ReportsPage() {
  const { branches, vehicles, cargoRecords, accessibleBranchIds, logReportExport } = useData();

  const [reportType, setReportType] = useState('cargo');
  const [branchFilter, setBranchFilter] = useState('All');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [exportMsg, setExportMsg] = useState('');

  const scopedBranches = useMemo(
    () => branches.filter((b) => accessibleBranchIds.includes(b.id)),
    [branches, accessibleBranchIds]
  );

  const branchName = (id) => branches.find((b) => b.id === id)?.name || '—';

  const reportData = useMemo(() => {
    if (reportType === 'cargo') {
      const rows = cargoRecords
        .filter((c) => accessibleBranchIds.includes(c.branchId))
        .filter((c) => (branchFilter === 'All' ? true : c.branchId === Number(branchFilter)))
        .filter((c) => {
          const d = c.createdAt.slice(0, 10);
          if (fromDate && d < fromDate) return false;
          if (toDate && d > toDate) return false;
          return true;
        })
        .map((c) => [
          c.id,
          c.categoryName,
          c.description,
          `${c.lengthCm}x${c.widthCm}x${c.heightCm} cm`,
          c.quantity,
          `${formatNumber(c.totalVolumeM3, 2)} m³`,
          branchName(c.branchId),
          c.status,
          new Date(c.createdAt).toLocaleDateString(),
        ]);

      return {
        title: 'Cargo Inventory Administrative Report',
        headers: ['Record ID', 'Category', 'Description', 'Dimensions', 'Qty', 'Total Vol.', 'Branch', 'Status', 'Date'],
        rows,
      };
    }

    if (reportType === 'capacity') {
      const rows = scopedBranches
        .filter((b) => (branchFilter === 'All' ? true : b.id === Number(branchFilter)))
        .map((b) => {
          const activeCargo = cargoRecords.filter(
            (c) => c.branchId === b.id && c.status !== 'Archived'
          );
          const aggVol = activeCargo.reduce((s, c) => s + c.totalVolumeM3, 0);
          const cap = calculateCapacitySummary(b.declaredCapacityM3, aggVol);
          return [
            b.code,
            b.name,
            `${formatNumber(b.declaredCapacityM3, 1)} m³`,
            `${formatNumber(aggVol, 2)} m³`,
            `${formatNumber(cap.remainingCapacityM3, 2)} m³`,
            cap.utilizationPct !== null ? `${formatNumber(cap.utilizationPct, 1)}%` : '—',
            cap.status,
          ];
        });

      return {
        title: 'Branch Informational Capacity Summary',
        headers: ['Code', 'Branch', 'Declared Cap.', 'Recorded Vol.', 'Remaining Cap.', 'Utilization %', 'Status'],
        rows,
      };
    }

    const rows = vehicles
      .filter((v) => accessibleBranchIds.includes(v.branchId))
      .filter((v) => (branchFilter === 'All' ? true : v.branchId === Number(branchFilter)))
      .map((v) => [
        v.registrationNumber,
        v.category,
        v.model,
        `${formatNumber(v.declaredCapacityM3, 1)} m³`,
        branchName(v.branchId),
        v.availabilityStatus,
        v.maintenanceStatus,
        v.nextMaintenanceDate || '—',
      ]);

    return {
      title: 'Fleet & Maintenance Administrative Report',
      headers: ['Reg. No.', 'Category', 'Model', 'Declared Cap.', 'Branch', 'Availability', 'Maintenance', 'Next Service'],
      rows,
    };
  }, [reportType, branchFilter, fromDate, toDate, cargoRecords, scopedBranches, vehicles, accessibleBranchIds]);

  const handleCSV = () => {
    exportToCSV(`slms-${reportType}-report`, reportData.headers, reportData.rows);
    logReportExport(reportData.title, 'csv');
    setExportMsg('CSV report downloaded and logged in audit trail.');
    setTimeout(() => setExportMsg(''), 3500);
  };

  const handlePDF = () => {
    exportToPDF({
      filename: `slms-${reportType}-report`,
      title: reportData.title,
      subtitle: branchFilter === 'All' ? 'All Accessible Branches' : branchName(Number(branchFilter)),
      headers: reportData.headers,
      rows: reportData.rows,
      disclaimer:
        'Informational administrative report only. Capacity metrics are not safety-certified loading calculations.',
    });
    logReportExport(reportData.title, 'pdf');
    setExportMsg('PDF report downloaded and logged in audit trail.');
    setTimeout(() => setExportMsg(''), 3500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Administrative Reports
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Generate and export structured CSV and PDF administrative summaries.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={handleCSV} className="btn-secondary">
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            Export CSV
          </button>
          <button type="button" onClick={handlePDF} className="btn-primary">
            <FileDown className="h-4 w-4" />
            Export PDF
          </button>
        </div>
      </div>

      <InformationalNotice />

      {exportMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700">
          {exportMsg}
        </div>
      )}

      {/* Report Controls */}
      <div className="enterprise-card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Report Type</label>
          <select
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            className="input-field"
          >
            {REPORT_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">Branch Scope</label>
          <select
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="input-field"
          >
            <option value="All">All Accessible Branches</option>
            {scopedBranches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">From Date</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            disabled={reportType !== 'cargo'}
            className="input-field"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">To Date</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            disabled={reportType !== 'cargo'}
            className="input-field"
          />
        </div>
      </div>

      {/* Preview Table */}
      <div className="enterprise-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <FileBarChart2 className="h-4 w-4 text-brand-600" />
            <h2 className="text-sm font-semibold text-slate-900">{reportData.title}</h2>
          </div>
          <span className="text-xs text-slate-500">{reportData.rows.length} row(s)</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                {reportData.headers.map((h) => (
                  <th key={h} className="px-4 py-3 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reportData.rows.length === 0 ? (
                <tr>
                  <td colSpan={reportData.headers.length} className="px-4 py-8 text-center text-slate-500">
                    No records match this report filter.
                  </td>
                </tr>
              ) : (
                reportData.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50/70">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-4 py-3 text-slate-700">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
