import { Info } from 'lucide-react';

export default function InformationalNotice({ text }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-brand-200 bg-brand-50/70 px-4 py-3 text-xs text-brand-900">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
      <p className="leading-relaxed">
        <span className="font-semibold">Administrative Estimate Notice:</span>{' '}
        {text ||
          'All declared capacities, recorded volumes, and utilization percentages are informational administrative estimates only and are not safety-certified loading or transport calculations.'}
      </p>
    </div>
  );
}
