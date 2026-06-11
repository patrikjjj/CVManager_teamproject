import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import { CvListPage } from '../../../src/features/cv/CvListPage';
import { listCvs, searchCvs } from '../../../src/features/cv/cvApi';
import { getCurrentUser } from '../../../src/features/auth/authStore';

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('../../../src/features/cv/cvApi', () => ({
  listCvs: vi.fn(),
  searchCvs: vi.fn(),
  createCv: vi.fn(),
  deleteCv: vi.fn()
}));

vi.mock('../../../src/features/auth/authStore', () => ({ getCurrentUser: vi.fn() }));

const listCvsMock = vi.mocked(listCvs);
const getCurrentUserMock = vi.mocked(getCurrentUser);

const regularUser = {
  userId: 7,
  email: 'alice@example.com',
  displayName: 'Alice',
  admin: false,
  roles: ['USER']
};

function emptyPage() {
  return { items: [], page: 1, size: 10, totalItems: 0, totalPages: 0 };
}

function renderList() {
  return render(
    <MemoryRouter>
      <CvListPage />
    </MemoryRouter>
  );
}

describe('CvListPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the empty state when the user has no CVs', async () => {
    getCurrentUserMock.mockReturnValue(regularUser);
    listCvsMock.mockResolvedValue(emptyPage());

    renderList();

    expect(await screen.findByText('No CVs found')).toBeInTheDocument();
    expect(
      screen.getByText('Create a new CV or adjust your search to see results here.')
    ).toBeInTheDocument();
    expect(listCvsMock).toHaveBeenCalled();
  });

  it('scopes the list query to the current non-admin user', async () => {
    getCurrentUserMock.mockReturnValue(regularUser);
    listCvsMock.mockResolvedValue(emptyPage());

    renderList();

    await waitFor(() => expect(listCvsMock).toHaveBeenCalled());
    expect(listCvsMock).toHaveBeenCalledWith(
      expect.objectContaining({ ownerUserId: 7, archived: false })
    );
  });

  it('shows a login prompt and skips the API call when no user is signed in', async () => {
    getCurrentUserMock.mockReturnValue(null);

    renderList();

    expect(await screen.findByText('Log in to view CVs.')).toBeInTheDocument();
    expect(listCvsMock).not.toHaveBeenCalled();
    expect(searchCvs).not.toHaveBeenCalled();
  });
});
