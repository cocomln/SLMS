import { useState, useMemo } from 'react';
import { ShieldCheck, Search } from 'lucide-react';
import { useData } from '../context/DataContext';

const ACTION_TONE = {
  USER_LOGIN: 'bg-slate-100 text-slate-700 border-slate-200',
  RECORD_CREATED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  RECORD_UPDATED: 'bg-brand-50 text-brand-700 border-brand-200',
  RECORD_DELETED: 'bg-rose-50 text-rose-700 border-rose-200',
  PERMISSION_CHANGED: 'bg-amber-50 text-amber-800 border-amber-200',
  REPORT_GENERATED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  ADMIN_MESSAGE: 'bg-brand-50 text-brand-700 border-brand-200',
};

export default function AuditLogsPage() {
  const { auditLogs } = useData();
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('All');

  const actions = useMemo(
    () => ['All', ...Array.from(new Set(auditLogs.map((l) => l.action)))],
    [auditLogs]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return auditLogs
      .filter((l) => (actionFilter === 'All' ? true : l.action === actionFilter))
      .filter((l) => {
        if (!q) return true;
        return (
          l.description.toLowerCase().includes(q) ||
          l.performedBy.toLowerCase().includes(q) ||
          l.entityId.toLowerCase().includes(q)
        );
      });
  }, [auditLogs, search, actionFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">Audit Logs</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Immutable administrative trace of logins, record modifications, permission changes, and reports.
        </p>
      </div>

      <div className="enterprise-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search user, entity ID, description..."
            className="input-field pl-9"
          />
        </div>
        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="input-field w-52"
        >
          {actions.map((act) => (
            <option key={act} value={act}>
              {act === 'All' ? 'All Event Types' : act}
            </option>
          ))}
        </select>
      </div>

      <div className="enterprise-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="px-5 py-3.5 font-semibold">Timestamp</th>
                <th className="px-5 py-3.5 font-semibold">Event Type</th>
                <th className="px-5 py-3.5 font-semibold">Entity</th>
                <th className="px-5 py-3.5 font-semibold">Responsible User</th>
                <th className="px-5 py-3.5 font-semibold">Administrative Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-5 py-3.5 text-slate-500">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                        ACTION_TONE[log.action] || 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      <ShieldCheck className="h-3 w-3" />
                      {log.action}
                    </span>
                  </td>
                  <td className="px-5 py-3.5 font-medium text-slate-800">
                    {log.entityType} <span className="text-slate-400">({log.entityId})</span>
                  </td>
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-slate-900">{log.performedBy}</p>
                    <p className="text-[10px] text-slate-400">{log.role}</p>
                  </td>
                  <td className="px-5 py-3.5 text-slate-700">{log.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
