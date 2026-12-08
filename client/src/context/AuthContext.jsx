import { createContext, useContext, useState, useEffect } from 'react';
import { INITIAL_USERS } from '../services/mockData';

const AuthContext = createContext(null);
const SESSION_KEY = 'slms_demo_session_v1';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(SESSION_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    try {
      if (user) {
        localStorage.setItem(SESSION_KEY, JSON.stringify(user));
      } else {
        localStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [user]);

  const login = (email, password, availableUsers = INITIAL_USERS) => {
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const matched = availableUsers.find(
      (u) => u.email.toLowerCase() === normalizedEmail
    );

    if (!matched) {
      return { ok: false, error: 'Invalid email address or password.' };
    }

    if (matched.status !== 'Active') {
      return {
        ok: false,
        error: 'This user account is deactivated. Contact an Administrator.',
      };
    }

    if (matched.passwordDemo !== password) {
      return { ok: false, error: 'Invalid email address or password.' };
    }

    const sessionUser = {
      id: matched.id,
      fullName: matched.fullName,
      email: matched.email,
      role: matched.role,
      branchIds: matched.branchIds,
      department: matched.department,
    };

    setUser(sessionUser);
    return { ok: true, user: sessionUser };
  };

  const logout = () => {
    setUser(null);
  };

  const refreshSessionUser = (updatedUser) => {
    if (user && updatedUser && user.id === updatedUser.id) {
      setUser({
        id: updatedUser.id,
        fullName: updatedUser.fullName,
        email: updatedUser.email,
        role: updatedUser.role,
        branchIds: updatedUser.branchIds,
        department: updatedUser.department,
      });
    }
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, refreshSessionUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
