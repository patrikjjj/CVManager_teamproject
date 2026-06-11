import { ReactNode } from 'react';
import { Icon } from '../../components/Icon';

const pitchItems = [
  {
    icon: 'doc' as const,
    title: 'Structured editing',
    text: 'Build each section with guided forms — no raw file uploads.'
  },
  {
    icon: 'spark' as const,
    title: 'AI suggestions, on your terms',
    text: 'Review every suggestion before it touches your CV.'
  },
  {
    icon: 'shield' as const,
    title: 'Private by default',
    text: 'Your CVs are only visible to you and your admins.'
  }
];

type AuthLayoutProps = {
  children: ReactNode;
};

export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <div className="auth-shell">
      <aside className="auth-aside">
        <div className="brand">
          <span className="logo-mark">CV</span>
          <span className="brand-text">
            <span className="brand-name">CV Manager</span>
            <span className="brand-sub">Summer School</span>
          </span>
        </div>
        <div className="auth-pitch">
          <h1>
            Your CVs, organized
            <br />
            and always improving.
          </h1>
          <ul className="pitch-list">
            {pitchItems.map((item) => (
              <li key={item.title}>
                <span className="pitch-ic">
                  <Icon name={item.icon} size={17} />
                </span>
                <div>
                  <strong>{item.title}</strong>
                  <span>{item.text}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <span className="auth-foot">© 2026 Summer School</span>
      </aside>

      <main className="auth-main">
        {children}
        <div className="auth-secure">
          <Icon name="shield" size={14} strokeWidth={2} />
          <span>Passwords are stored hashed · sessions expire automatically.</span>
        </div>
      </main>
    </div>
  );
}
