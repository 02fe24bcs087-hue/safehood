import { useAuth } from '../context/AuthContext';
import LoginPage from '../pages/LoginPage';
import AppLayout from './AppLayout';

/**
 * Protects a route by verifying login and role.
 * - Opens directly to LoginPage when not signed in (no splash screen).
 * - Wraps authenticated interior pages inside AppLayout (Sidebar + Topbar).
 */
export default function ProtectedRoute({ allowedRole, panelName, children }) {
  const { user, loading, logout } = useAuth();

  if (loading) {
    return (
      <div className="container" style={{ marginTop: '48px' }}>
        <div className="card skeleton-card">
          <div className="skeleton-line short" />
          <div className="skeleton-line long" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage targetPanel={panelName} />;
  }

  if (allowedRole && user.role !== allowedRole) {
    return (
      <div className="login-page-shell">
        <header className="login-top-strip">
          <div className="login-top-inner">
            <span className="login-top-name">SafeHood</span>
            <span className="login-panel-pill">{panelName}</span>
          </div>
        </header>
        <div className="container auth-wrapper">
          <div className="card">
            <h2 className="card-title">Access Restricted</h2>
            <p className="card-subtitle">
              You are signed in as <strong>{user.name}</strong> ({user.role}). Only{' '}
              <strong>{allowedRole}</strong> accounts can open this {panelName}.
            </p>
            <button type="button" className="btn btn-primary" onClick={logout}>
              Logout & Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <AppLayout>{children}</AppLayout>;
}
