import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { LoginPage } from '../../../src/features/auth/LoginPage';
import { login } from '../../../src/features/auth/authApi';
import { saveCurrentUser } from '../../../src/features/auth/authStore';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('../../../src/features/auth/authApi', () => ({ login: vi.fn() }));
vi.mock('../../../src/features/auth/authStore', () => ({ saveCurrentUser: vi.fn() }));

const loginMock = vi.mocked(login);
const saveCurrentUserMock = vi.mocked(saveCurrentUser);

function renderLogin() {
  return render(
    <MemoryRouter>
      <LoginPage />
    </MemoryRouter>
  );
}

const sampleUser = {
  userId: 1,
  email: 'alice@example.com',
  displayName: 'Alice',
  admin: false,
  roles: ['USER']
};

async function submitLogin(email: string, password: string) {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: email } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } });
  // The submit handler awaits login() and updates state afterwards; wrap the
  // submit in act() so those post-await updates flush before assertions.
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
  });
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the email and password fields and the submit button', () => {
    renderLogin();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log in' })).toBeInTheDocument();
  });

  it('does not prefill login credentials', () => {
    renderLogin();
    expect(screen.getByLabelText('Email')).toHaveValue('');
    expect(screen.getByLabelText('Password')).toHaveValue('');
  });

  it('submits the entered credentials, stores the user and redirects on success', async () => {
    loginMock.mockResolvedValue(sampleUser);
    renderLogin();

    await submitLogin('bob@example.com', 'secret42');

    expect(loginMock).toHaveBeenCalledWith({ email: 'bob@example.com', password: 'secret42' });
    expect(saveCurrentUserMock).toHaveBeenCalledWith(sampleUser);
    expect(mockNavigate).toHaveBeenCalledWith('/');
  });

  it('shows the error message and does not navigate when login fails', async () => {
    loginMock.mockRejectedValue(new Error('Invalid email or password'));
    renderLogin();

    await submitLogin('bob@example.com', 'wrong');

    expect(screen.getByText('Invalid email or password')).toBeInTheDocument();
    expect(saveCurrentUserMock).not.toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});
