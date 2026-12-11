import { useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  FileText,
  HardHat,
  LayoutDashboard,
  LogOut,
  MapPin,
  PlusCircle,
  Route,
  Search,
  Settings,
  User,
  Users,
  UsersRound,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { ACTIVE_PANEL } from '../utils/panelConfig';
import NotificationBell from './NotificationBell';

const PANEL_NAV = {
  user: [
    { to: '/', labelKey: 'dashboard', icon: LayoutDashboard, end: true },
    { to: '/report', labelKey: 'reportIssue', icon: PlusCircle },
    { to: '/reports', labelKey: 'myReports', icon: FileText },
    { to: '/map', labelKey: 'mapView', icon: MapPin },
    { to: '/notifications', labelKey: 'notifications', icon: Bell },
    { to: '/profile', labelKey: 'profile', icon: User },
  ],
  admin: [
    { to: '/', labelKey: 'dashboard', icon: LayoutDashboard, end: true },
    { to: '/complaints', labelKey: 'allComplaints', icon: ClipboardList },
    { to: '/workers', labelKey: 'workers', icon: HardHat },
    { to: '/teams', labelKey: 'teams', icon: UsersRound },
    { to: '/users', labelKey: 'users', icon: Users },
    { to: '/analytics', labelKey: 'analytics', icon: BarChart3 },
    { to: '/profile', labelKey: 'profile', icon: Settings },
  ],
  management: [
    { to: '/', labelKey: 'dashboard', icon: LayoutDashboard, end: true },
    { to: '/tasks', labelKey: 'myTasks', icon: ClipboardCheck },
    { to: '/map', labelKey: 'routeMap', icon: Route },
    { to: '/completed', labelKey: 'completed', icon: CheckCircle2 },
    { to: '/notifications', labelKey: 'notifications', icon: Bell },
    { to: '/profile', labelKey: 'profile', icon: User },
  ],
};

const SEARCH_TARGET = {
  user: '/reports',
  admin: '/complaints',
  management: '/tasks',
};

/**
 * Interior shell:
 * - Fixed full-height deep green left sidebar (SafeHood logo always visible)
 * - YouTube-style fixed 64px top bar (slides UP smoothly 0.3s on scroll down, slides DOWN on scroll up)
 * - Mobile bottom navigation bar
 */
export default function AppLayout({ children }) {
  const { user, logout } = useAuth();
  const { t } = useLang();
  const navigate = useNavigate();
  const location = useLocation();

  const [searchQuery, setSearchQuery] = useState('');
  const [topbarHidden, setTopbarHidden] = useState(false);
  const lastScrollY = useRef(0);
  const searchFocused = useRef(false);
  const ticking = useRef(false);

  const navItems = PANEL_NAV[ACTIVE_PANEL.key] || PANEL_NAV.user;

  useEffect(() => {
    setTopbarHidden(false);
    lastScrollY.current = window.scrollY || document.documentElement.scrollTop || 0;
  }, [location.pathname]);

  useEffect(() => {
    function updateBar() {
      const currentY = Math.max(
        0,
        window.scrollY || document.documentElement.scrollTop || 0
      );

      if (currentY <= 16) {
        setTopbarHidden(false);
        lastScrollY.current = currentY;
        ticking.current = false;
        return;
      }

      const delta = currentY - lastScrollY.current;
      if (Math.abs(delta) >= 8) {
        if (delta > 0 && currentY > 64 && !searchFocused.current) {
          setTopbarHidden(true);
        } else if (delta < 0) {
          setTopbarHidden(false);
        }
        lastScrollY.current = currentY;
      }
      ticking.current = false;
    }

    function onScroll() {
      if (!ticking.current) {
        ticking.current = true;
        window.requestAnimationFrame(updateBar);
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  function handleSearchSubmit(e) {
    e.preventDefault();
    const targetPath = SEARCH_TARGET[ACTIVE_PANEL.key] || '/';
    const trimmed = searchQuery.trim();
    navigate(trimmed ? `${targetPath}?search=${encodeURIComponent(trimmed)}` : targetPath);
  }

  function handleLogout() {
    logout();
    navigate('/login');
  }

  const initial = (user?.name || 'U').trim().charAt(0).toUpperCase();

  return (
    <div className="app-shell">
      {/* Fixed Full-Height Left Sidebar (Desktop) */}
      <aside className="sidebar">
        <NavLink to="/" className="sidebar-brand">
          <img src="/photos/logo.png" alt="SafeHood" className="sidebar-logo" />
          <span className="sidebar-brand-text">SafeHood</span>
        </NavLink>

        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `sidebar-link ${isActive ? 'active' : ''}`
                }
              >
                <Icon size={18} />
                <span>{t(item.labelKey)}</span>
              </NavLink>
            );
          })}
        </nav>

        <button
          type="button"
          className="sidebar-link sidebar-logout"
          onClick={handleLogout}
        >
          <LogOut size={18} />
          <span>{t('logout')}</span>
        </button>
      </aside>

      {/* Fixed YouTube-style Top Bar */}
      <header className={`topbar ${topbarHidden ? 'topbar-hidden' : ''}`}>
        <form className="topbar-search" onSubmit={handleSearchSubmit}>
          <Search size={16} className="topbar-search-icon" />
          <input
            type="text"
            className="topbar-search-input"
            placeholder={t('searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => {
              searchFocused.current = true;
              setTopbarHidden(false);
            }}
            onBlur={() => {
              searchFocused.current = false;
            }}
          />
        </form>

        <div className="topbar-right">
          <NotificationBell />
          <NavLink to="/profile" className="topbar-avatar" title={user?.name}>
            {initial}
          </NavLink>
        </div>
      </header>

      {/* Scrolling Main Content Area */}
      <div className="app-main-col">
        <main className="app-content">
          <div key={location.pathname} className="page-enter">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav">
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `mobile-nav-link ${isActive ? 'active' : ''}`
              }
            >
              <Icon size={19} />
              <span>{t(item.labelKey)}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
