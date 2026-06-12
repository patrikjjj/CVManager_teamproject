import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CvListPage } from '../../../src/features/cv/CvListPage';
import { createCv, getCv, listCvs, searchCvs } from '../../../src/features/cv/cvApi';
import { getCurrentUser } from '../../../src/features/auth/authStore';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock('../../../src/features/cv/cvApi', () => ({
  listCvs: vi.fn(),
  searchCvs: vi.fn(),
  createCv: vi.fn(),
  deleteCv: vi.fn(),
  getCv: vi.fn()
}));

vi.mock('../../../src/features/auth/authStore', () => ({ getCurrentUser: vi.fn() }));

const listCvsMock = vi.mocked(listCvs);
const createCvMock = vi.mocked(createCv);
const getCvMock = vi.mocked(getCv);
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

  it('duplicates a CV and navigates immediately to the new edit route', async () => {
    getCurrentUserMock.mockReturnValue(regularUser);
    listCvsMock.mockResolvedValue({
      items: [
        {
          id: 11,
          ownerUserId: 7,
          ownerEmail: 'alice@example.com',
          title: 'Senior Engineer CV',
          isArchived: false,
          createdAt: '2026-01-01T00:00:00Z',
          updatedAt: '2026-01-01T00:00:00Z'
        }
      ],
      page: 1,
      size: 10,
      totalItems: 1,
      totalPages: 1
    });
    getCvMock.mockResolvedValue({
      id: 11,
      ownerUserId: 7,
      ownerEmail: 'alice@example.com',
      title: 'Senior Engineer CV',
      isArchived: false,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      content: {
        summary: 'Original summary',
        education: [],
        workExperience: [],
        skills: [],
        languages: [],
        links: []
      }
    });
    createCvMock.mockResolvedValue({
      id: 99,
      ownerUserId: 7,
      ownerEmail: 'alice@example.com',
      title: 'Senior Engineer CV (1)',
      isArchived: false,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      content: {
        summary: 'Original summary',
        education: [],
        workExperience: [],
        skills: [],
        languages: [],
        links: []
      }
    });

    renderList();

    await screen.findByText('Senior Engineer CV');
    fireEvent.click(screen.getByRole('button', { name: 'CV actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Duplicate/i }));

    await waitFor(() => {
      expect(getCvMock).toHaveBeenCalledWith(11);
      expect(createCvMock).toHaveBeenCalledWith({
        title: 'Senior Engineer CV (1)',
        content: {
          summary: 'Original summary',
          education: [],
          workExperience: [],
          skills: [],
          languages: [],
          links: []
        }
      });
    });
    expect(mockNavigate).toHaveBeenCalledWith('/cvs/99/edit');
  });
});
