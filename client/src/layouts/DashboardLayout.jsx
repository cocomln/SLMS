import { useState, useMemo, useRef, useEffect } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Truck,
  Package,
  Gauge,
  History,
  Bell,
  FileBarChart2,
  Users,
  ShieldCheck,
  Settings,
  Search,
  ChevronRight,
  LogOut,
  Menu,
  X,
  Lock,
  CheckCheck,
  Boxes,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import { getRoleBadgeColor, hasPermission } from '../utils/permissions';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/branches', label: 'Branch Management', icon: Building2 },
  { to: '/fleet', label: 'Fleet Management', icon: Truck },
  { to: '/cargo', label: 'Cargo Records', icon: Package },
  { to: '/capacity', label: 'Capacity Overview', icon: Gauge },
  { to: '/history', label: 'Inventory History', icon: History },
  { to: '/notifications', label: 'Notifications', icon: Bell, showBadge: true },
  { to: '/reports', label: 'Reports', icon: FileBarChart2 },
  { to: '/users', label: 'User Management', icon: Users, permission: 'manageUsers' },
  { to: '/audit-logs', label: 'Audit Logs', icon: ShieldCheck, permission: 'viewAuditLogs' },
  { to: '/settings', label: 'Settings', icon: Settings, permission: 'manageSettings' },
];

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const {
    branches,
    vehicles,
    cargoRecords,
    notifications,
    loading,
    apiError,
    refreshAllData,
    markNotificationRead,
    markAllNotificationsRead,
  } = useData();
  const location = useLocation();
  const navigate = useNavigate();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const notifRef = useRef(null);
  const profileRef = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false);
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchFocused(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const activeNav = NAV_ITEMS.find((item) => location.pathname.startsWith(item.to)) || NAV_ITEMS[0];

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results = [];

    branches
      .filter((b) => b.name.toLowerCase().includes(q) || b.code.toLowerCase().includes(q) || b.city.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((b) =>
        results.push({ type: 'Branch', label: `${b.name} (${b.code})`, sub: `${b.city}, ${b.state}`, path: '/branches' })
      );

    vehicles
      .filter((v) => v.registrationNumber.toLowerCase().includes(q) || v.model.toLowerCase().includes(q) || v.category.toLowerCase().includes(q))
      .slice(0, 3)
      .forEach((v) =>
        results.push({ type: 'Vehicle', label: `${v.registrationNumber} — ${v.model}`, sub: `${v.category} • ${v.availabilityStatus}`, path: '/fleet' })
      );

    cargoRecords
      .filter((c) => c.id.toLowerCase().includes(q) || c.description.toLowerCase().includes(q) || c.categoryName.toLowerCase().includes(q))
      .slice(0, 4)
      .forEach((c) =>
        results.push({ type: 'Cargo', label: `${c.id} — ${c.description}`, sub: `${c.categoryName} • ${c.quantity} units`, path: '/cargo' })
      );

    return results;
  }, [searchQuery, branches, vehicles, cargoRecords]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const initials = (user?.fullName || 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white shadow-sm">
              <Boxes className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-sm font-bold tracking-tight text-slate-900">SLMS</span>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-500">
                Freight Console
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const restricted = item.permission && !hasPermission(user?.role, item.permission);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `group flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-brand-50 text-brand-700'
                      : restricted
                      ? 'text-slate-400 hover:bg-slate-50 hover:text-slate-600'
                      : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.showBadge && unreadCount > 0 && (
                  <span className="rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                    {unreadCount}
                  </span>
                )}
                {restricted && <Lock className="h-3.5 w-3.5 text-slate-300" />}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Active Session Role
            </p>
            <span
              className={`mt-1.5 inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${getRoleBadgeColor(
                user?.role
              )}`}
            >
              {user?.role}
            </span>
            <p className="mt-1.5 text-[11px] text-slate-500">
              Scope: {user?.branchIds?.length || 0} branch(es)
            </p>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navbar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Breadcrumbs */}
            <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-sm sm:flex">
              <span className="font-medium text-slate-400">SLMS</span>
              <ChevronRight className="h-4 w-4 text-slate-300" />
              <span className="font-semibold text-slate-800">{activeNav.label}</span>
            </nav>
          </div>

          <div className="flex flex-1 items-center justify-end gap-3">
            {/* Global Search */}
            <div ref={searchRef} className="relative w-full max-w-xs sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                placeholder="Search branches, vehicles, cargo ID..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm text-slate-900 placeholder-slate-400 transition focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
              {searchFocused && searchQuery.trim() && (
                <div className="absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-elevated">
                  {searchResults.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-slate-500">
                      No matching administrative records found.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {searchResults.map((res, idx) => (
                        <button
                          key={`${res.type}-${idx}`}
                          type="button"
                          onClick={() => {
                            navigate(res.path);
                            setSearchFocused(false);
                            setSearchQuery('');
                          }}
                          className="flex w-full items-start justify-between gap-3 px-4 py-2.5 text-left hover:bg-slate-50"
                        >
                          <div>
                            <p className="text-xs font-semibold text-slate-900">{res.label}</p>
                            <p className="text-[11px] text-slate-500">{res.sub}</p>
                          </div>
                          <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold text-brand-700">
                            {res.type}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Notification Bell */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-full z-40 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-elevated sm:w-96">
                  <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Notifications</p>
                      <p className="text-[11px] text-slate-500">{unreadCount} unread alert(s)</p>
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllNotificationsRead}
                        className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                    {notifications.slice(0, 5).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => markNotificationRead(item.id)}
                        className={`block w-full px-4 py-3 text-left transition hover:bg-slate-50 ${
                          !item.isRead ? 'bg-brand-50/40' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-semibold text-slate-900">{item.title}</p>
                          {!item.isRead && (
                            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-brand-600" />
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">{item.message}</p>
                        <p className="mt-1 text-[10px] text-slate-400">
                          {new Date(item.createdAt).toLocaleString()}
                        </p>
                      </button>
                    ))}
                  </div>
                  <div className="border-t border-slate-200 bg-slate-50 px-4 py-2 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate('/notifications');
                      }}
                      className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                    >
                      View all notifications →
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((prev) => !prev)}
                className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white py-1 pl-1.5 pr-3 transition hover:bg-slate-50"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-600 text-xs font-bold text-white">
                  {initials}
                </div>
                <div className="hidden text-left md:block">
                  <p className="text-xs font-semibold leading-tight text-slate-900">
                    {user?.fullName}
                  </p>
                  <p className="text-[10px] leading-tight text-slate-500">{user?.role}</p>
                </div>
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-full z-40 mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-elevated">
                  <div className="border-b border-slate-100 px-4 py-2.5">
                    <p className="text-xs font-semibold text-slate-900">{user?.fullName}</p>
                    <p className="truncate text-[11px] text-slate-500">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/settings');
                    }}
                    className="flex w-full items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Settings className="h-3.5 w-3.5" />
                    Settings & Thresholds
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 px-4 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6">
          <div className="mx-auto max-w-7xl space-y-4">
            {apiError && (
              <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                <span>
                  <strong>API Connection Error:</strong> {apiError}
                </span>
                <button
                  type="button"
                  onClick={refreshAllData}
                  className="rounded-lg bg-rose-600 px-3 py-1 font-semibold text-white hover:bg-rose-700"
                >
                  Retry
                </button>
              </div>
            )}
            {loading && (
              <div className="rounded-xl border border-brand-100 bg-brand-50/70 px-4 py-2 text-xs font-medium text-brand-700">
                Synchronizing administrative records with PostgreSQL...
              </div>
            )}
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
