import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Boxes, Lock, Mail, AlertCircle, ShieldCheck, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';

const DEMO_ACCOUNTS = [
  { label: 'Administrator', email: 'admin@slms.local', pass: 'Admin@123' },
  { label: 'Logistics Manager', email: 'logistics@slms.local', pass: 'Logistics@123' },
  { label: 'Inventory Manager', email: 'inventory@slms.local', pass: 'Inventory@123' },
  { label: 'General User', email: 'viewer@slms.local', pass: 'Viewer@123' },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const { users, recordLoginAudit } = useData();

  const [email, setEmail] = useState('admin@slms.local');
  const [password, setPassword] = useState('Admin@123');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    const result = login(email, password, users);
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }

    recordLoginAudit(result.user);
    navigate('/dashboard', { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Left Enterprise Brand Panel */}
      <div className="hidden flex-col justify-between bg-gradient-to-br from-brand-700 via-brand-800 to-brand-900 p-12 text-white lg:flex lg:w-5/12">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
              <Boxes className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">SLMS Enterprise</h1>
              <p className="text-xs text-brand-200">Smart Logistics Management System</p>
            </div>
          </div>

          <div className="mt-16 max-w-md">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-brand-100">
              <ShieldCheck className="h-3.5 w-3.5" />
              SRS v2.0 Compliant Administrative Console
            </span>
            <h2 className="mt-5 text-3xl font-bold leading-tight tracking-tight">
              Centralized commercial freight, fleet & capacity records.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-brand-100/90">
              Manage branch registries, administrative vehicle specifications, volumetric cargo
              records, audit trails, and real-time operational notifications across your commercial
              network.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-white/15 bg-white/10 p-4 text-xs text-brand-100 backdrop-blur-sm">
          <p className="font-semibold text-white">Administrative Scope Notice</p>
          <p className="mt-1 leading-relaxed text-brand-100/85">
            SLMS provides informational capacity summaries and record administration using
            standardized volumetric formulas. Values are administrative estimates only.
          </p>
        </div>
      </div>

      {/* Right Login Card */}
      <div className="flex flex-1 flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white">
              <Boxes className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-bold text-slate-900">SLMS</p>
              <p className="text-xs text-slate-500">Smart Logistics Management System</p>
            </div>
          </div>

          <div className="enterprise-card p-8">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-slate-900">Sign in to SLMS</h2>
              <p className="mt-1 text-sm text-slate-500">
                Enter your corporate credentials to access the console.
              </p>
            </div>

            {error && (
              <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Corporate Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@slms.local"
                    className="input-field pl-10"
                    autoComplete="email"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input-field pl-10"
                    autoComplete="current-password"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary mt-2 w-full py-2.5"
              >
                <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-6 border-t border-slate-200 pt-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Quick-Fill Role Demo Credentials
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.pass);
                      setError('');
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-left transition hover:border-brand-300 hover:bg-brand-50/50"
                  >
                    <span className="block text-xs font-semibold text-slate-800">{acc.label}</span>
                    <span className="block truncate text-[10px] text-slate-500">{acc.email}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
