import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { App } from '../../src/app/App';
import { getCurrentUser } from '../../src/features/auth/authStore';
import { getCurrentSession } from '../../src/features/auth/authApi';
import { getRuntimeSettings } from '../../src/app/settingsApi';

vi.mock('../../src/features/auth/authStore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/auth/authStore')>();
  return { ...actual, getCurrentUser: vi.fn() };
});

vi.mock('../../src/features/auth/authApi', () => ({
  getCurrentSession: vi.fn(),
  logoutSession: vi.fn()
}));

vi.mock('../../src/app/settingsApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/app/settingsApi')>();
  return { ...actual, getRuntimeSettings: vi.fn() };
});

const getCurrentUserMock = vi.mocked(getCurrentUser);
const getCurrentSessionMock = vi.mocked(getCurrentSession);
const getRuntimeSettingsMock = vi.mocked(getRuntimeSettings);

const adminUser = {
  userId: 1,
  email: 'admin@example.com',
  displayName: 'Admin',
  admin: true,
  roles: ['USER', 'ADMIN']
};

const regularUser = {
  userId: 2,
  email: 'alice@example.com',
  displayName: 'Alice',
  admin: false,
  roles: ['USER']
};

function renderApp() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<App />}>
          <Route index element={<div>home</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

describe('App navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.colorScheme = '';
    getRuntimeSettingsMock.mockResolvedValue({
      applicationDisplayName: 'CV Manager',
      aiEnabled: true,
      maxCvsPerUser: 5
    });
  });

  // Scope queries to the main navigation landmark so assertions are immune to
  // anything else the shell renders (and to any stray DOM under parallel runs).
  async function findMainNav() {
    return within(await screen.findByRole('navigation', { name: 'Main navigation' }));
  }

  it('shows the Admin panel link for admin users', async () => {
    getCurrentUserMock.mockReturnValue(adminUser);
    renderApp();

    const nav = await findMainNav();
    expect(nav.getByRole('link', { name: /Admin panel/ })).toBeInTheDocument();
  });

  it('hides the Admin panel link for non-admin users', async () => {
    getCurrentUserMock.mockReturnValue(regularUser);
    renderApp();

    const nav = await findMainNav();
    // A regular user still sees their CV navigation, but not the admin entry.
    expect(nav.getByRole('link', { name: /My CVs/ })).toBeInTheDocument();
    expect(nav.queryByRole('link', { name: /Admin panel/ })).not.toBeInTheDocument();
  });

  it('links a regular user name to profile settings', async () => {
    getCurrentUserMock.mockReturnValue(regularUser);
    renderApp();

    expect(await screen.findByRole('link', { name: /Alice alice@example.com/ })).toHaveAttribute('href', '/profile');
  });

  it('links an admin name to profile settings', async () => {
    getCurrentUserMock.mockReturnValue(adminUser);
    renderApp();

    expect(await screen.findByRole('link', { name: /Admin admin@example.com/ })).toHaveAttribute('href', '/profile');
  });

  it('toggles and persists dark mode', async () => {
    getCurrentUserMock.mockReturnValue(regularUser);
    renderApp();

    const toggle = await screen.findByRole('button', { name: /Switch to dark mode/i });
    fireEvent.click(toggle);

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(localStorage.getItem('cv-manager-theme')).toBe('dark');
    expect(screen.getByRole('button', { name: /Switch to light mode/i })).toBeInTheDocument();
  });

  it('hides the CV/admin navigation when no user is signed in', async () => {
    getCurrentUserMock.mockReturnValue(null);
    // With no cached user the shell bootstraps from the session endpoint, which
    // rejects for a signed-out visitor.
    getCurrentSessionMock.mockRejectedValue(new Error('Not authenticated'));
    renderApp();

    // A signed-out shell shows the Log in action and an empty main nav.
    expect(await screen.findByRole('link', { name: /Log in/ })).toBeInTheDocument();
    const nav = await findMainNav();
    expect(nav.queryByRole('link', { name: /Admin panel/ })).not.toBeInTheDocument();
    expect(nav.queryByRole('link', { name: /My CVs/ })).not.toBeInTheDocument();
  });
});
