import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CvListPage } from '../../../src/features/cv/CvListPage';
import { archiveCv, listCvs, searchCvs } from '../../../src/features/cv/cvApi';
import { DEFAULT_RUNTIME_SETTINGS, getRuntimeSettings } from '../../../src/app/settingsApi';
import { getCurrentUser } from '../../../src/features/auth/authStore';

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('../../../src/features/cv/cvApi', () => ({
  archiveCv: vi.fn(),
  listCvs: vi.fn(),
  searchCvs: vi.fn(),
  createCv: vi.fn(),
  deleteCv: vi.fn(),
  restoreCv: vi.fn()
}));

vi.mock('../../../src/features/auth/authStore', () => ({ getCurrentUser: vi.fn() }));

vi.mock('../../../src/app/settingsApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/app/settingsApi')>();
  return {
    ...actual,
    getRuntimeSettings: vi.fn().mockResolvedValue(actual.DEFAULT_RUNTIME_SETTINGS)
  };
});

const listCvsMock = vi.mocked(listCvs);
const archiveCvMock = vi.mocked(archiveCv);
const getCurrentUserMock = vi.mocked(getCurrentUser);
const getRuntimeSettingsMock = vi.mocked(getRuntimeSettings);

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

function limitPage(totalItems: number, archived = false) {
  return { items: [], page: 1, size: 1, totalItems: archived ? 0 : totalItems, totalPages: 1 };
}

function singleItemPage(overrides: Partial<{ id: number; title: string; isArchived: boolean; updatedAt: string; createdAt: string; ownerEmail: string; ownerUserId: number; }> = {}) {
  return {
    items: [
      {
        id: 11,
        title: 'Platform CV',
        isArchived: false,
        updatedAt: '2026-06-12T10:00:00Z',
        createdAt: '2026-06-12T09:00:00Z',
        ownerEmail: 'alice@example.com',
        ownerUserId: 7,
        ...overrides
      }
    ],
    page: 1,
    size: 5,
    totalItems: 1,
    totalPages: 1
  };
}

function mixedPage() {
  return {
    items: [
      {
        id: 12,
        title: 'Archived CV',
        isArchived: true,
        updatedAt: '2026-06-12T11:00:00Z',
        createdAt: '2026-06-12T09:30:00Z',
        ownerEmail: 'alice@example.com',
        ownerUserId: 7
      },
      {
        id: 11,
        title: 'Active CV',
        isArchived: false,
        updatedAt: '2026-06-12T10:00:00Z',
        createdAt: '2026-06-12T09:00:00Z',
        ownerEmail: 'alice@example.com',
        ownerUserId: 7
      }
    ],
    page: 1,
    size: DEFAULT_RUNTIME_SETTINGS.maxCvsPerUser,
    totalItems: 2,
    totalPages: 1
  };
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
    getRuntimeSettingsMock.mockResolvedValue(DEFAULT_RUNTIME_SETTINGS);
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

  it('loads all CVs when See all is selected', async () => {
    getCurrentUserMock.mockReturnValue(regularUser);
    listCvsMock.mockResolvedValue(emptyPage());

    renderList();

    fireEvent.click(await screen.findByRole('button', { name: 'See all' }));

    await waitFor(() => expect(listCvsMock.mock.calls.length).toBeGreaterThan(1));
    const lastCall = listCvsMock.mock.calls.at(-1)?.[0];
    expect(lastCall).toMatchObject({
      ownerUserId: 7,
      page: 1,
      size: DEFAULT_RUNTIME_SETTINGS.maxCvsPerUser,
      sortBy: 'updatedAt',
      sortDirection: 'desc'
    });
    expect(lastCall).not.toHaveProperty('archived');
  });

  it('renders See all before the other filters', async () => {
    getCurrentUserMock.mockReturnValue(regularUser);
    listCvsMock.mockResolvedValue(emptyPage());

    renderList();

    const filters = await screen.findAllByRole('button');
    const segmentedLabels = filters
      .map((button) => button.textContent?.trim())
      .filter((label): label is string => label === 'See all' || label === 'Active' || label === 'Archived');

    expect(segmentedLabels.slice(0, 3)).toEqual(['See all', 'Active', 'Archived']);
  });

  it('shows active CVs before archived ones in See all', async () => {
    getCurrentUserMock.mockReturnValue(regularUser);
    listCvsMock.mockImplementation(async (params) => {
      if (params.size === 1) {
        return limitPage(1, Boolean(params.archived));
      }

      if (params.archived === undefined) {
        return mixedPage();
      }

      return emptyPage();
    });

    renderList();

    fireEvent.click(await screen.findByRole('button', { name: 'See all' }));

    const titles = await screen.findAllByRole('heading', { level: 3 });
    expect(titles.map((title) => title.textContent)).toEqual(['Active CV', 'Archived CV']);
  });

  it('shows a login prompt and skips the API call when no user is signed in', async () => {
    getCurrentUserMock.mockReturnValue(null);

    renderList();

    expect(await screen.findByText('Log in to view CVs.')).toBeInTheDocument();
    expect(listCvsMock).not.toHaveBeenCalled();
    expect(searchCvs).not.toHaveBeenCalled();
  });

  it('shows a red danger toast when creating a CV at the limit', async () => {
    getCurrentUserMock.mockReturnValue(regularUser);
    listCvsMock.mockImplementation(async (params) => {
      if (params.size === 1) {
        return limitPage(DEFAULT_RUNTIME_SETTINGS.maxCvsPerUser, Boolean(params.archived));
      }

      return emptyPage();
    });

    renderList();

    fireEvent.click(await screen.findByRole('link', { name: /New CV/i }));

    const toast = await screen.findByText(
      `You reached the CV limit. Admin settings allow up to ${DEFAULT_RUNTIME_SETTINGS.maxCvsPerUser} CVs per user.`
    );
    expect(toast.closest('.toast')).toHaveClass('toast-danger');
  });

  it('shows the danger toast when clicking the in-grid create card at the limit', async () => {
    getCurrentUserMock.mockReturnValue(regularUser);
    listCvsMock.mockImplementation(async (params) => {
      if (params.size === 1) {
        return limitPage(DEFAULT_RUNTIME_SETTINGS.maxCvsPerUser, Boolean(params.archived));
      }

      return singleItemPage();
    });

    renderList();

    fireEvent.click(await screen.findByRole('link', { name: /Create a new CV/i }));

    const toast = await screen.findByText(
      `You reached the CV limit. Admin settings allow up to ${DEFAULT_RUNTIME_SETTINGS.maxCvsPerUser} CVs per user.`
    );
    expect(toast.closest('.toast')).toHaveClass('toast-danger');
  });

  it('archives a CV from the card actions menu', async () => {
    getCurrentUserMock.mockReturnValue(regularUser);
    listCvsMock.mockResolvedValue(singleItemPage());
    archiveCvMock.mockResolvedValue({
      id: 11,
      title: 'Platform CV',
      isArchived: true,
      updatedAt: '2026-06-12T10:00:00Z',
      createdAt: '2026-06-12T09:00:00Z',
      ownerEmail: 'alice@example.com',
      ownerUserId: 7
    });

    renderList();

    fireEvent.click(await screen.findByRole('button', { name: 'CV actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Archive/i }));

    await waitFor(() => expect(archiveCvMock).toHaveBeenCalledWith(11));
    expect(await screen.findByText('Archived "Platform CV".')).toBeInTheDocument();
  });
});
