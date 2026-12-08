import { useState, useMemo } from 'react';
import { Bell, CheckCheck, Send, Wrench, Package, ShieldAlert, FileText, Building2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { hasPermission } from '../utils/permissions';

const ICON_BY_TYPE = {
  maintenance: Wrench,
  cargo: Package,
  permission: ShieldAlert,
  report: FileText,
  branch: Building2,
  fleet: Wrench,
  admin: Bell,
};

export default function NotificationsPage() {
  const { user } = useAuth();
  const { notifications, markNotificationRead, markAllNotificationsRead, sendAdminBroadcast } =
    useData();

  const canBroadcast = hasPermission(user?.role, 'sendAdminBroadcast');

  const [filter, setFilter] = useState('all'); // 'all' | 'unread'
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sentSuccess, setSentSuccess] = useState(false);

  const visibleNotifications = useMemo(() => {
    if (filter === 'unread') return notifications.filter((n) => !n.isRead);
    return notifications;
  }, [notifications, filter]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const handleBroadcast = async (e) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    const res = await sendAdminBroadcast(title.trim(), message.trim());
    if (res && !res.ok) return;
    setTitle('');
    setMessage('');
    setSentSuccess(true);
    setTimeout(() => setSentSuccess(false), 3000);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Administrative Notifications
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Real-time administrative alerts for record updates, maintenance reminders, permissions, and reports.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-md px-3 py-1 text-xs font-semibold ${
                filter === 'all' ? 'bg-brand-600 text-white' : 'text-slate-600'
              }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`rounded-md px-3 py-1 text-xs font-semibold ${
                filter === 'unread' ? 'bg-brand-600 text-white' : 'text-slate-600'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>
          {unreadCount > 0 && (
            <button type="button" onClick={markAllNotificationsRead} className="btn-secondary">
              <CheckCheck className="h-4 w-4" />
              Mark All Read
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className={`space-y-3 ${canBroadcast ? 'lg:col-span-8' : 'lg:col-span-12'}`}>
          {visibleNotifications.length === 0 ? (
            <div className="enterprise-card p-10 text-center text-sm text-slate-500">
              No notifications in this view.
            </div>
          ) : (
            visibleNotifications.map((item) => {
              const Icon = ICON_BY_TYPE[item.type] || Bell;
              return (
                <div
                  key={item.id}
                  className={`enterprise-card flex items-start justify-between gap-4 p-4 transition ${
                    !item.isRead ? 'border-brand-200 bg-brand-50/30' : ''
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        !item.isRead
                          ? 'bg-brand-100 text-brand-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                        {!item.isRead && (
                          <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                            New
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.message}</p>
                      <p className="mt-1.5 text-[11px] text-slate-400">
                        Triggered by {item.actor} • {new Date(item.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  {!item.isRead && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(item.id)}
                      className="shrink-0 text-xs font-medium text-brand-600 hover:underline"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {canBroadcast && (
          <div className="enterprise-card h-fit p-5 lg:col-span-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Send Administrator Broadcast
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Broadcast an administrative notice to all console users (delivered via Socket.IO once connected).
            </p>

            {sentSuccess && (
              <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                Administrative message broadcasted!
              </div>
            )}

            <form onSubmit={handleBroadcast} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Subject *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Scheduled Maintenance Audit"
                  className="input-field"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Message *</label>
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Enter administrative notice..."
                  className="input-field"
                  required
                />
              </div>
              <button type="submit" className="btn-primary w-full">
                <Send className="h-4 w-4" />
                Send Broadcast
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
