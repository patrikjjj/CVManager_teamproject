import { NavLink } from 'react-router-dom';

const tabs = [
  { to: '/admin/users', label: 'Users' },
  { to: '/admin/token-usage', label: 'Token usage' },
  { to: '/admin/settings', label: 'Settings' }
];

export function AdminTabs() {
  return (
    <nav className="tabs" aria-label="Admin sections">
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          className={({ isActive }) => (isActive ? 'tab active' : 'tab')}
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}
