import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ProfileSettingsPage } from '../../../src/features/auth/ProfileSettingsPage';
import { deleteAccount, getCurrentSession } from '../../../src/features/auth/authApi';
import { clearCurrentUser, getCurrentUser } from '../../../src/features/auth/authStore';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('../../../src/features/auth/authApi', () => ({
  deleteAccount: vi.fn(),
  getCurrentSession: vi.fn(),
  updateProfile: vi.fn()
}));

vi.mock('../../../src/features/auth/authStore', () => ({
  clearCurrentUser: vi.fn(),
  getCurrentUser: vi.fn(),
  saveCurrentUser: vi.fn()
}));

const user = {
  userId: 7,
  email: 'alice@example.com',
  displayName: 'Alice',
  admin: false,
  roles: ['USER']
};

function renderProfile() {
  return render(
    <MemoryRouter>
      <ProfileSettingsPage />
    </MemoryRouter>
  );
}

describe('ProfileSettingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCurrentUser).mockReturnValue(user);
    vi.mocked(getCurrentSession).mockResolvedValue(user);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });

  it('soft-deletes the account after confirmation and returns to login', async () => {
    vi.mocked(deleteAccount).mockResolvedValue(undefined);
    renderProfile();

    await act(async () => {
      fireEvent.click(await screen.findByRole('button', { name: 'Delete account' }));
    });

    expect(window.confirm).toHaveBeenCalledWith(
      'Delete your account? Your account and CVs will be hidden from the application, but retained in the database.'
    );
    expect(deleteAccount).toHaveBeenCalled();
    expect(clearCurrentUser).toHaveBeenCalled();
    expect(mockNavigate).toHaveBeenCalledWith('/login');
  });

  it('does not delete the account when confirmation is cancelled', async () => {
    vi.mocked(window.confirm).mockReturnValue(false);
    renderProfile();

    fireEvent.click(await screen.findByRole('button', { name: 'Delete account' }));

    expect(deleteAccount).not.toHaveBeenCalled();
    expect(clearCurrentUser).not.toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});
