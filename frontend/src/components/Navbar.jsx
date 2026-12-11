import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { ACTIVE_PANEL } from '../utils/panelConfig';
import NotificationBell from './NotificationBell';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <NavLink to="/" className="brand">
          <span className="brand-title">SafeHood</span>
          <span className="brand-tagline">{t('tagline')}</span>
        </NavLink>

        <nav className="nav-links">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            {t(ACTIVE_PANEL.labelKey)}
          </NavLink>
          <NavLink
            to="/map"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            {t('mapView')}
          </NavLink>
          <NavLink
            to="/help"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            {t('help')}
          </NavLink>
        </nav>

        {user && (
          <div className="nav-user">
            <NotificationBell />
            <NavLink
              to="/profile"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              {t('profile')}
            </NavLink>
            <NavLink
              to="/settings"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              {t('settings')}
            </NavLink>
            <span className="role-pill">{user.role}</span>
            <button type="button" className="btn btn-light" onClick={handleLogout}>
              {t('logout')}
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
