import { useState, useEffect } from 'react';
import { Save, CheckCircle2 } from 'lucide-react';
import { useData } from '../context/DataContext';

export default function SettingsPage() {
  const { settings, updateSettings } = useData();
  const [form, setForm] = useState(settings);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSave = async (e) => {
    e.preventDefault();
    const res = await updateSettings({
      ...form,
      capacityWarningThresholdPct: Number(form.capacityWarningThresholdPct),
      maintenanceReminderDays: Number(form.maintenanceReminderDays),
    });
    if (res && !res.ok) return;
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900">System Settings</h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Configure administrative alert thresholds, units, and enterprise metadata.
        </p>
      </div>

      {saved && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="h-4 w-4" />
          Administrative settings saved and recorded in audit log.
        </div>
      )}

      <form onSubmit={handleSave} className="enterprise-card max-w-2xl space-y-5 p-6">
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            Organization Display Name
          </label>
          <input
            type="text"
            value={form.organizationName}
            onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
            className="input-field"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Informational Capacity Warning Threshold (%)
            </label>
            <input
              type="number"
              min="50"
              max="100"
              value={form.capacityWarningThresholdPct}
              onChange={(e) =>
                setForm({ ...form, capacityWarningThresholdPct: e.target.value })
              }
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Maintenance Reminder Lead Time (Days)
            </label>
            <input
              type="number"
              min="1"
              max="90"
              value={form.maintenanceReminderDays}
              onChange={(e) => setForm({ ...form, maintenanceReminderDays: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Package Dimension Input Unit
            </label>
            <input type="text" value={form.dimensionInputUnit} disabled className="input-field" />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Reported Volume Unit
            </label>
            <input type="text" value={form.defaultVolumeUnit} disabled className="input-field" />
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={form.enableLiveNotifications}
            onChange={(e) => setForm({ ...form, enableLiveNotifications: e.target.checked })}
            className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
          Enable real-time Socket.IO administrative notifications
        </label>

        <div className="border-t border-slate-200 pt-4">
          <button type="submit" className="btn-primary">
            <Save className="h-4 w-4" />
            Save Administrative Settings
          </button>
        </div>
      </form>
    </div>
  );
}
