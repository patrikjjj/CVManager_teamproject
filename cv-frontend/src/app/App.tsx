import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { getCurrentSession, logoutSession } from '../features/auth/authApi';
import { AUTH_CHANGED_EVENT, clearCurrentUser, getCurrentUser, logout, saveCurrentUser } from '../features/auth/authStore';
import { Roles } from '../features/auth/roles';
import { LoadingState } from '../components/LoadingState';
import { APP_SETTINGS_CHANGED_EVENT, DEFAULT_RUNTIME_SETTINGS, getRuntimeSettings } from './settingsApi';

const navItems = [
  { to: '/', label: 'CVs', adminOnly: false },
  { to: '/upload', label: 'Upload', adminOnly: false },
  { to: '/admin/users', label: 'Users', adminOnly: true },
  { to: '/admin/settings', label: 'Settings', adminOnly: true }
];

export function App() {
  const navigate = useNavigate();
  const [user, setUser] = useState(getCurrentUser());
  const [isBootstrapping, setIsBootstrapping] = useState(!getCurrentUser());
  const [runtimeSettings, setRuntimeSettings] = useState(DEFAULT_RUNTIME_SETTINGS);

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

  const visibleNavItems = user
    ? navItems.filter((item) => !item.adminOnly || user.roles?.includes(Roles.Admin))
    : [];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div>
          <p className="eyebrow">Summer School</p>
          <h1>{runtimeSettings.applicationDisplayName}</h1>
        </div>

        <nav className="nav-list" aria-label="Main navigation">
          {visibleNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          {user ? (
            <>
              <span>{user.email}</span>
              <button className="link-button" type="button" onClick={handleLogout}>
                Log out
              </button>
            </>
          ) : (
            <NavLink to="/login" className="nav-link">
              Log in
            </NavLink>
          )}
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}
