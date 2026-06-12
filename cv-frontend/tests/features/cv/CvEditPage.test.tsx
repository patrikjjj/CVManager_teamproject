import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CvEditPage } from '../../../src/features/cv/CvEditPage';
import { createCv, listCvs, updateCvContent } from '../../../src/features/cv/cvApi';
import { getRuntimeSettings } from '../../../src/app/settingsApi';
import { getCurrentUser } from '../../../src/features/auth/authStore';

const mockNavigate = vi.fn();
let mockParams: Record<string, string | undefined> = {};

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useParams: () => mockParams
  };
});

vi.mock('../../../src/features/cv/cvApi', () => ({
  createCv: vi.fn(),
  deleteCv: vi.fn(),
  getCv: vi.fn(),
  listCvs: vi.fn(),
  updateCvContent: vi.fn(),
  updateCvTitle: vi.fn(),
  updateSummarySection: vi.fn(),
  updateEducationSection: vi.fn(),
  updateWorkExperienceSection: vi.fn(),
  updateSkillsSection: vi.fn(),
  updateLanguagesSection: vi.fn(),
  updateLinksSection: vi.fn()
}));

vi.mock('../../../src/app/settingsApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/app/settingsApi')>();
  return { ...actual, getRuntimeSettings: vi.fn() };
});

vi.mock('../../../src/features/auth/authStore', () => ({ getCurrentUser: vi.fn() }));

const createCvMock = vi.mocked(createCv);
const listCvsMock = vi.mocked(listCvs);
const updateCvContentMock = vi.mocked(updateCvContent);
const getRuntimeSettingsMock = vi.mocked(getRuntimeSettings);
const getCurrentUserMock = vi.mocked(getCurrentUser);

const regularUser = {
  userId: 1,
  email: 'alice@example.com',
  displayName: 'Alice',
  admin: false,
  roles: ['USER']
};

function renderEditor() {
  return render(
    <MemoryRouter>
      <CvEditPage />
    </MemoryRouter>
  );
}

// The editor loads runtime settings on mount; wait for that effect to settle
// (the role-evaluation action enables once settings arrive) before driving the form.
async function waitForSettings() {
  await waitFor(() =>
    expect(screen.getByRole('button', { name: /Evaluate based on role/i })).toBeEnabled()
  );
}

function clickCreate() {
  // The submit handler awaits createCv() and updates state afterwards; wrap the
  // submit in act() so those post-await updates flush before assertions.
  return act(async () => {
    fireEvent.click(screen.getAllByRole('button', { name: 'Create CV' })[0]);
  });
}

describe('CvEditPage (create flow)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockParams = {};
    getCurrentUserMock.mockReturnValue(regularUser);
    getRuntimeSettingsMock.mockResolvedValue({
      applicationDisplayName: 'CV Manager',
      aiEnabled: true,
      maxCvsPerUser: 5
    });
    listCvsMock.mockResolvedValue({ items: [], page: 1, size: 1, totalItems: 0, totalPages: 0 });
  });

  it('renders the create heading and the CV title field', async () => {
    renderEditor();
    expect(screen.getByRole('heading', { name: 'Create a new CV' })).toBeInTheDocument();
    expect(screen.getByLabelText('CV title')).toBeInTheDocument();
    // Let the async runtime-settings effect settle so it doesn't update state
    // after the test ends.
    await waitForSettings();
  });

  it('creates the CV with the entered title and basics, then navigates to the new CV', async () => {
    createCvMock.mockResolvedValue({
      id: 42,
      ownerUserId: 1,
      ownerEmail: 'alice@example.com',
      title: 'Frontend Developer CV',
      isArchived: false,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      content: {}
    });

    renderEditor();
    await waitForSettings();

    fireEvent.change(screen.getByLabelText('CV title'), { target: { value: 'Frontend Developer CV' } });
    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Alice Doe' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'alice@example.com' } });
    await clickCreate();

    expect(createCvMock).toHaveBeenCalledTimes(1);
    expect(createCvMock).toHaveBeenCalledWith({ title: 'Frontend Developer CV' });
    expect(updateCvContentMock).toHaveBeenCalledTimes(1);
    expect(updateCvContentMock).toHaveBeenCalledWith(
      '42',
      expect.objectContaining({
        personalDetails: expect.objectContaining({
          fullName: 'Alice Doe',
          email: 'alice@example.com'
        })
      })
    );
    expect(mockNavigate).toHaveBeenCalledWith('/cvs/42');
  });

  it('blocks creating a new CV when the limit is already reached', async () => {
    listCvsMock.mockImplementation(async ({ archived }) => ({
      items: [],
      page: 1,
      size: 1,
      totalItems: archived ? 0 : 5,
      totalPages: 1
    }));

    renderEditor();
    await waitForSettings();

    fireEvent.change(screen.getByLabelText('CV title'), { target: { value: 'Frontend Developer CV' } });
    await clickCreate();

    expect(createCvMock).not.toHaveBeenCalled();
    expect(updateCvContentMock).not.toHaveBeenCalled();
    expect(screen.queryByText('Maximum amount of CVs reached. Admin settings allow up to 5 CVs per user.'))
      .not.toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it('surfaces an error and stays on the page when creation fails', async () => {
    createCvMock.mockRejectedValue(new Error('Title is required'));

    renderEditor();
    await waitForSettings();

    fireEvent.change(screen.getByLabelText('CV title'), { target: { value: 'Anything' } });
    await clickCreate();

    expect(screen.getByText('Title is required')).toBeInTheDocument();
    expect(mockNavigate).not.toHaveBeenCalled();
  });
});
