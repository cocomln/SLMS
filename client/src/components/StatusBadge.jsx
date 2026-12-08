const TONE_MAP = {
  Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Up to Date': 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Normal: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Recorded: 'bg-brand-50 text-brand-700 border-brand-200',
  Assigned: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Scheduled: 'bg-brand-50 text-brand-700 border-brand-200',
  'Due Soon': 'bg-amber-50 text-amber-700 border-amber-200',
  High: 'bg-amber-50 text-amber-700 border-amber-200',
  Hold: 'bg-amber-50 text-amber-700 border-amber-200',
  Maintenance: 'bg-amber-50 text-amber-700 border-amber-200',
  'In Service': 'bg-amber-50 text-amber-700 border-amber-200',
  'In Progress': 'bg-amber-50 text-amber-700 border-amber-200',
  Overdue: 'bg-rose-50 text-rose-700 border-rose-200',
  Exceeded: 'bg-rose-50 text-rose-700 border-rose-200',
  Invalid: 'bg-rose-50 text-rose-700 border-rose-200',
  Inactive: 'bg-slate-100 text-slate-600 border-slate-200',
  Deactivated: 'bg-slate-100 text-slate-600 border-slate-200',
  Archived: 'bg-slate-100 text-slate-600 border-slate-200',
};

export default function StatusBadge({ status, className = '' }) {
  const tone = TONE_MAP[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${tone} ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {status}
    </span>
  );
}
