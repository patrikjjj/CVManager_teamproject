import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { getCurrentSession, logoutSession } from '../features/auth/authApi';
import { AUTH_CHANGED_EVENT, clearCurrentUser, getCurrentUser, logout, saveCurrentUser } from '../features/auth/authStore';
import { Roles } from '../features/auth/roles';
import { LoadingState } from '../components/LoadingState';
import { Icon } from '../components/Icon';
import { APP_SETTINGS_CHANGED_EVENT, DEFAULT_RUNTIME_SETTINGS, getRuntimeSettings } from './settingsApi';

type Theme = 'light' | 'dark';

const THEME_STORAGE_KEY = 'cv-manager-theme';

function initialsFor(displayName: string, email: string) {
  const name = displayName.trim() || email.split('@')[0] || '';
  const parts = name.split(/[.\-_]+/).filter(Boolean);
  const letters = parts.length >= 2 ? parts[0][0] + parts[1][0] : name.slice(0, 2);
  return letters.toUpperCase() || '?';
}

function systemTheme(): Theme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light';
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function storedTheme(): Theme | null {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    return value === 'dark' || value === 'light' ? value : null;
  } catch {
    return null;
  }
}

export function App() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(getCurrentUser());
  const [isBootstrapping, setIsBootstrapping] = useState(!getCurrentUser());
  const [runtimeSettings, setRuntimeSettings] = useState(DEFAULT_RUNTIME_SETTINGS);
  const [theme, setTheme] = useState<Theme>(() => storedTheme() ?? systemTheme());

  useEffect(() => {
    let active = true;

    if (isBootstrapping) {
      getCurrentSession()
        .then((sessionUser) => {
          if (active) {
            saveCurrentUser(sessionUser);
            setUser(sessionUser);
            setIsBootstrapping(false);
          }
        })
        .catch(() => {
          if (active) {
            clearCurrentUser();
            setUser(null);
            setIsBootstrapping(false);
          }
        });
    }

    function handleAuthChanged() {
      if (active) {
        setUser(getCurrentUser());
      }
    }

    window.addEventListener(AUTH_CHANGED_EVENT, handleAuthChanged);
    return () => {
      active = false;
      window.removeEventListener(AUTH_CHANGED_EVENT, handleAuthChanged);
    };
  }, [isBootstrapping]);

  useEffect(() => {
    let active = true;

    function loadRuntimeSettings() {
      getRuntimeSettings()
        .then((settings) => {
          if (active) {
            setRuntimeSettings(settings);
          }
        })
        .catch(() => {
          if (active) {
            setRuntimeSettings(DEFAULT_RUNTIME_SETTINGS);
          }
        });
    }

    loadRuntimeSettings();
    window.addEventListener(APP_SETTINGS_CHANGED_EVENT, loadRuntimeSettings);
    return () => {
      active = false;
      window.removeEventListener(APP_SETTINGS_CHANGED_EVENT, loadRuntimeSettings);
    };
  }, []);

  useEffect(() => {
    document.title = runtimeSettings.applicationDisplayName;
  }, [runtimeSettings.applicationDisplayName]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Non-critical preference; ignore storage failures.
    }
  }, [theme]);

  async function handleLogout() {
    try {
      await logoutSession();
    } finally {
      logout();
      navigate('/login');
    }
  }

  if (isBootstrapping) {
    return <LoadingState />;
  }

  const isAdmin = Boolean(user?.roles?.includes(Roles.Admin));
  const adminActive = location.pathname.startsWith('/admin');

  return (
    <div className="app-shell">
      <header className="topnav">
        <div className="topnav-inner">
          <NavLink to="/" className="brand" aria-label="Go to main page">
            <span className="logo-mark">CV</span>
            <span className="brand-text">
              <span className="brand-name">{runtimeSettings.applicationDisplayName}</span>
              <span className="brand-sub">Summer School</span>
            </span>
          </NavLink>

          <nav className="topnav-nav" aria-label="Main navigation">
            {user ? (
              <>
                <NavLink
                  to="/"
                  end
                  className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
                >
                  <Icon name="doc" size={17} />
                  <span>My CVs</span>
                </NavLink>
                <NavLink
                  to="/profile"
                  className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
                >
                  <Icon name="user" size={17} />
                  <span>Profile Settings</span>
                </NavLink>
                {isAdmin ? (
                  <NavLink
                    to="/admin/users"
                    className={() => (adminActive ? 'nav-link active' : 'nav-link')}
                  >
                    <Icon name="users" size={17} />
                    <span>Admin panel</span>
                  </NavLink>
                ) : null}
              </>
            ) : null}
          </nav>

          <div className="topnav-actions">
            <button
              className="icon-button theme-toggle"
              type="button"
              onClick={() => setTheme(current => current === 'dark' ? 'light' : 'dark')}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={17} />
            </button>
            {user ? (
              <>
                <NavLink to="/profile" className="user-profile-link">
                  <span className="avatar">{initialsFor(user.displayName, user.email)}</span>
                  <span className="user-meta">
                    <strong>{user.displayName}</strong>
                    <span>{user.email}</span>
                  </span>
                </NavLink>
                <button className="button secondary small logout-button" type="button" onClick={handleLogout} aria-label="Log out">
                  <Icon name="out" size={16} />
                  <span className="logout-label">Log out</span>
                </button>
              </>
            ) : (
              <NavLink to="/login" className="button secondary small">
                <Icon name="user" size={16} />
                <span>Log in</span>
              </NavLink>
            )}
          </div>
        </div>
      </header>

      <main className="main-content">
        <div className="main-inner">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
