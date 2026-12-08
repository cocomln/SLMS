import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { hasPermission } from '../utils/permissions';

export default function ProtectedRoute({ children, requiredPermission }) {
  const { user, authLoading } = useAuth();
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-medium text-slate-500">
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (requiredPermission && !hasPermission(user.role, requiredPermission)) {
    return (
      <div className="enterprise-card mx-auto mt-10 max-w-lg p-8 text-center">
        <h2 className="text-lg font-semibold text-slate-900">Access Restricted</h2>
        <p className="mt-2 text-sm text-slate-600">
          Your current role (<span className="font-medium">{user.role}</span>) does not have
          permission to access this administrative module.
        </p>
      </div>
    );
  }

  return children;
}
