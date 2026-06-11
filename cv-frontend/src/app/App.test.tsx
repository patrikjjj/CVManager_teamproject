import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import { App } from './App';
import { getCurrentUser } from '../features/auth/authStore';
import { getCurrentSession } from '../features/auth/authApi';
import { getRuntimeSettings } from './settingsApi';

vi.mock('../features/auth/authStore', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../features/auth/authStore')>();
  return { ...actual, getCurrentUser: vi.fn() };
});

vi.mock('../features/auth/authApi', () => ({
  getCurrentSession: vi.fn(),
  logoutSession: vi.fn()
}));

vi.mock('./settingsApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./settingsApi')>();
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
    getRuntimeSettingsMock.mockResolvedValue({
      applicationDisplayName: 'CV Manager',
      aiEnabled: true,
      maxCvsPerUser: 5
    });
  });

  it('shows the Admin panel link for admin users', async () => {
    getCurrentUserMock.mockReturnValue(adminUser);
    renderApp();

    expect(await screen.findByRole('link', { name: /Admin panel/ })).toBeInTheDocument();
    // Admins see the shared "CVs" label rather than the personal "My CVs".
    expect(screen.getByRole('link', { name: /^CVs$/ })).toBeInTheDocument();
  });

  it('hides the Admin panel link for non-admin users', async () => {
    getCurrentUserMock.mockReturnValue(regularUser);
    renderApp();

    expect(await screen.findByRole('link', { name: /My CVs/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Admin panel/ })).not.toBeInTheDocument();
  });

  it('hides the main navigation entirely when no user is signed in', async () => {
    getCurrentUserMock.mockReturnValue(null);
    // With no cached user the shell bootstraps from the session endpoint, which
    // rejects for a signed-out visitor.
    getCurrentSessionMock.mockRejectedValue(new Error('Not authenticated'));
    renderApp();

    // A signed-out shell shows the Log in action and no CV/admin navigation.
    expect(await screen.findByRole('link', { name: /Log in/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Admin panel/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /My CVs/ })).not.toBeInTheDocument();
  });
});
