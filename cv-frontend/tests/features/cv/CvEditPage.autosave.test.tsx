import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CvEditPage } from '../../../src/features/cv/CvEditPage';
import type { Cv } from '../../../src/features/cv/cvApi';
import { getCurrentUser } from '../../../src/features/auth/authStore';

const cvApiMocks = vi.hoisted(() => ({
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

vi.mock('../../../src/features/cv/cvApi', () => ({
  createCv: cvApiMocks.createCv,
  deleteCv: cvApiMocks.deleteCv,
  getCv: cvApiMocks.getCv,
  listCvs: cvApiMocks.listCvs,
  updateCvContent: cvApiMocks.updateCvContent,
  updateCvTitle: cvApiMocks.updateCvTitle,
  updateSummarySection: cvApiMocks.updateSummarySection,
  updateEducationSection: cvApiMocks.updateEducationSection,
  updateWorkExperienceSection: cvApiMocks.updateWorkExperienceSection,
  updateSkillsSection: cvApiMocks.updateSkillsSection,
  updateLanguagesSection: cvApiMocks.updateLanguagesSection,
  updateLinksSection: cvApiMocks.updateLinksSection
}));

vi.mock('../../../src/features/auth/authStore', () => ({ getCurrentUser: vi.fn() }));

vi.mock('../../../src/app/settingsApi', () => ({
  DEFAULT_RUNTIME_SETTINGS: {
    applicationDisplayName: 'CV Manager',
    aiEnabled: true,
    maxCvsPerUser: 5
  },
  getRuntimeSettings: vi.fn().mockResolvedValue({
    applicationDisplayName: 'CV Manager',
    aiEnabled: true,
    maxCvsPerUser: 5
  })
}));

vi.mock('../../../src/features/ai/aiApi', () => ({
  improveSection: vi.fn(),
  evaluateFit: vi.fn(),
  updateSuggestionStatus: vi.fn()
}));

const getCurrentUserMock = vi.mocked(getCurrentUser);

function buildCv(overrides: Partial<Cv> = {}): Cv {
  return {
    id: 42,
    ownerUserId: 1,
    ownerEmail: 'user@example.com',
    title: 'Existing CV',
    isArchived: false,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    content: {
      personalDetails: {
        fullName: 'Jane Doe',
        email: 'jane@example.com'
      },
      summary: 'Initial summary',
      education: [],
      workExperience: [],
      skills: [],
      languages: [],
      links: []
    },
    ...overrides
  };
}

describe('CvEditPage autosave', () => {
  beforeEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
    getCurrentUserMock.mockReturnValue({
      userId: 1,
      email: 'alice@example.com',
      displayName: 'Alice',
      admin: false,
      roles: ['USER']
    });
    cvApiMocks.listCvs.mockResolvedValue({ items: [], page: 1, size: 1, totalItems: 0, totalPages: 0 });
  });

  it('autosaves a newly created CV draft after typing a title', async () => {
    cvApiMocks.createCv.mockResolvedValue(buildCv({ id: 101, title: 'My Draft CV' }));

    render(
      <MemoryRouter initialEntries={['/upload']}>
        <Routes>
          <Route path="/upload" element={<CvEditPage />} />
        </Routes>
      </MemoryRouter>
    );

    const titleInput = screen.getByLabelText(/CV title/i);
    fireEvent.change(titleInput, { target: { value: 'My Draft CV' } });

    await new Promise(resolve => setTimeout(resolve, 1100));

    await waitFor(() => {
      expect(cvApiMocks.createCv).toHaveBeenCalledWith({ title: 'My Draft CV' });
    });
    expect(cvApiMocks.updateCvContent).not.toHaveBeenCalled();
    await screen.findByText('Saved');
  });

  it('autosaves content changes when editing an existing CV', async () => {
    cvApiMocks.getCv.mockResolvedValue(buildCv());
    cvApiMocks.updateCvContent.mockResolvedValue(
      buildCv({
        content: {
          personalDetails: {
            fullName: 'Jane Doe',
            email: 'jane@example.com'
          },
          summary: 'Updated summary from autosave',
          education: [],
          workExperience: [],
          skills: [],
          languages: [],
          links: []
        }
      })
    );

    render(
      <MemoryRouter initialEntries={['/cvs/42/edit']}>
        <Routes>
          <Route path="/cvs/:id/edit" element={<CvEditPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(cvApiMocks.getCv).toHaveBeenCalledWith('42');
    });

    // Summary lives behind its tab now; open it before editing the field.
    fireEvent.click(screen.getByRole('tab', { name: 'Summary' }));
    const summaryInput = screen.getByPlaceholderText(/2.?4 sentences/i);
    fireEvent.change(summaryInput, { target: { value: 'Updated summary from autosave' } });

    await new Promise(resolve => setTimeout(resolve, 1100));

    await waitFor(() => {
      expect(cvApiMocks.updateCvContent).toHaveBeenCalledWith('42', {
        personalDetails: {
          fullName: 'Jane Doe',
          email: 'jane@example.com'
        },
        summary: 'Updated summary from autosave',
        education: [],
        workExperience: [],
        skills: [],
        languages: [],
        links: []
      });
    });
    expect(cvApiMocks.createCv).not.toHaveBeenCalled();
  });

  it('autosaves create flow with default title and hides section Save buttons', async () => {
    cvApiMocks.createCv.mockResolvedValue(buildCv({ id: 202, title: 'Untitled CV' }));
    cvApiMocks.updateCvContent.mockResolvedValue(
      buildCv({
        id: 202,
        title: 'Untitled CV',
        content: {
          personalDetails: undefined,
          summary: 'Draft summary',
          education: [],
          workExperience: [],
          skills: [],
          languages: [],
          links: []
        }
      })
    );

    render(
      <MemoryRouter initialEntries={['/upload']}>
        <Routes>
          <Route path="/upload" element={<CvEditPage />} />
        </Routes>
      </MemoryRouter>
    );

    // Basics tab in create mode shows no per-section Save button yet.
    expect(screen.queryAllByRole('button', { name: /^Save$/i })).toHaveLength(0);

    fireEvent.click(screen.getByRole('tab', { name: 'Summary' }));
    const summaryInput = screen.getByPlaceholderText(/2.?4 sentences/i);
    fireEvent.change(summaryInput, { target: { value: 'Draft summary' } });

    await new Promise(resolve => setTimeout(resolve, 1100));

    await waitFor(() => {
      expect(cvApiMocks.createCv).toHaveBeenCalledWith({ title: 'Untitled CV' });
      expect(cvApiMocks.updateCvContent).toHaveBeenCalledWith('202', {
        personalDetails: undefined,
        summary: 'Draft summary',
        education: [],
        workExperience: [],
        skills: [],
        languages: [],
        links: []
      });
    });
  });

  it('shows no manual Save buttons in edit mode because autosave persists changes', async () => {
    cvApiMocks.getCv.mockResolvedValue(buildCv());

    render(
      <MemoryRouter initialEntries={['/cvs/42/edit']}>
        <Routes>
          <Route path="/cvs/:id/edit" element={<CvEditPage />} />
        </Routes>
      </MemoryRouter>
    );

    await screen.findByText('Edit CV');

    // Saving is automatic, so neither Basics nor any section tab exposes a
    // manual Save button.
    expect(screen.queryAllByRole('button', { name: /^Save$/i })).toHaveLength(0);
    for (const tab of ['Summary', 'Work experience', 'Education', 'Skills', 'Languages', 'Links']) {
      fireEvent.click(screen.getByRole('tab', { name: tab }));
      expect(screen.queryAllByRole('button', { name: /^Save$/i })).toHaveLength(0);
    }
  });

  it('pauses autosave when content is invalid and does not update content', async () => {
    cvApiMocks.getCv.mockResolvedValue(buildCv());

    render(
      <MemoryRouter initialEntries={['/cvs/42/edit']}>
        <Routes>
          <Route path="/cvs/:id/edit" element={<CvEditPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(cvApiMocks.getCv).toHaveBeenCalledWith('42');
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Links' }));
    fireEvent.click(screen.getByRole('button', { name: /Add link/i }));
    const urlInput = screen.getByPlaceholderText(/https:\/\/linkedin.com\/in\/johnsmith/i);
    fireEvent.change(urlInput, { target: { value: 'notaurl' } });

    await new Promise(resolve => setTimeout(resolve, 1100));

    expect(cvApiMocks.updateCvContent).not.toHaveBeenCalled();
    // The invalid field is flagged inline, and the top status points at the tab.
    await screen.findByText(/Use a valid http or https URL\./i);
    await screen.findByText(/check the highlighted Links fields\./i);
  });

  it('debounces autosave and only persists the latest edit payload', async () => {
    cvApiMocks.getCv.mockResolvedValue(buildCv());
    cvApiMocks.updateCvContent.mockResolvedValue(buildCv({ content: { ...buildCv().content, summary: 'Second draft' } }));

    render(
      <MemoryRouter initialEntries={['/cvs/42/edit']}>
        <Routes>
          <Route path="/cvs/:id/edit" element={<CvEditPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(cvApiMocks.getCv).toHaveBeenCalledWith('42');
    });

    fireEvent.click(screen.getByRole('tab', { name: 'Summary' }));
    const summaryInput = screen.getByPlaceholderText(/2.?4 sentences/i);
    fireEvent.change(summaryInput, { target: { value: 'First draft' } });

    await new Promise(resolve => setTimeout(resolve, 500));

    fireEvent.change(summaryInput, { target: { value: 'Second draft' } });

    await new Promise(resolve => setTimeout(resolve, 1100));

    await waitFor(() => {
      expect(cvApiMocks.updateCvContent).toHaveBeenCalledTimes(1);
      expect(cvApiMocks.updateCvContent).toHaveBeenCalledWith('42', {
        personalDetails: {
          fullName: 'Jane Doe',
          email: 'jane@example.com'
        },
        summary: 'Second draft',
        education: [],
        workExperience: [],
        skills: [],
        languages: [],
        links: []
      });
    });
  });

  it('deletes an autosaved draft when cancel is clicked on a new CV', async () => {
    cvApiMocks.createCv.mockResolvedValue(buildCv({ id: 303, title: 'Draft to delete' }));

    render(
      <MemoryRouter initialEntries={['/upload']}>
        <Routes>
          <Route path="/" element={<div>CV list</div>} />
          <Route path="/upload" element={<CvEditPage />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/CV title/i), { target: { value: 'Draft to delete' } });

    await new Promise(resolve => setTimeout(resolve, 1100));

    await waitFor(() => {
      expect(cvApiMocks.createCv).toHaveBeenCalledWith({ title: 'Draft to delete' });
    });

    fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));

    await waitFor(() => {
      expect(cvApiMocks.deleteCv).toHaveBeenCalledWith('303');
    });
    await screen.findByText('CV list');
  });

  it('does not call delete when cancel is clicked on a new CV before autosave persists', async () => {
    render(
      <MemoryRouter initialEntries={['/upload']}>
        <Routes>
          <Route path="/" element={<div>CV list</div>} />
          <Route path="/upload" element={<CvEditPage />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/CV title/i), { target: { value: 'Unsaved draft' } });
    fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));

    await screen.findByText('CV list');

    expect(cvApiMocks.createCv).not.toHaveBeenCalled();
    expect(cvApiMocks.deleteCv).not.toHaveBeenCalled();
  });

  it('restores original title and content when cancel is clicked on an existing CV', async () => {
    cvApiMocks.getCv.mockResolvedValue(buildCv());
    cvApiMocks.updateCvTitle.mockImplementation(async (_id: string, title: string) =>
      buildCv({ title })
    );
    cvApiMocks.updateCvContent.mockImplementation(async (_id: string, nextContent) =>
      buildCv({ content: nextContent })
    );

    render(
      <MemoryRouter initialEntries={['/cvs/42/edit']}>
        <Routes>
          <Route path="/cvs/:id" element={<div>CV details</div>} />
          <Route path="/cvs/:id/edit" element={<CvEditPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(cvApiMocks.getCv).toHaveBeenCalledWith('42');
    });

    fireEvent.change(screen.getByLabelText(/CV title/i), { target: { value: 'Changed title' } });
    fireEvent.click(screen.getByRole('tab', { name: /Summary/i }));
    fireEvent.change(screen.getByPlaceholderText(/2.?4 sentences/i), { target: { value: 'Changed summary' } });

    await new Promise(resolve => setTimeout(resolve, 1100));

    await waitFor(() => {
      expect(cvApiMocks.updateCvTitle).toHaveBeenCalledWith('42', 'Changed title');
      expect(cvApiMocks.updateCvContent).toHaveBeenCalledWith('42', {
        personalDetails: {
          fullName: 'Jane Doe',
          email: 'jane@example.com'
        },
        summary: 'Changed summary',
        education: [],
        workExperience: [],
        skills: [],
        languages: [],
        links: []
      });
    });

    fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));

    await waitFor(() => {
      expect(cvApiMocks.updateCvTitle).toHaveBeenLastCalledWith('42', 'Existing CV');
      expect(cvApiMocks.updateCvContent).toHaveBeenLastCalledWith('42', {
        personalDetails: {
          fullName: 'Jane Doe',
          email: 'jane@example.com'
        },
        summary: 'Initial summary',
        education: [],
        workExperience: [],
        skills: [],
        languages: [],
        links: []
      });
    });
    await screen.findByText('CV details');
  });

  it('restores an autosaved existing CV even when the current draft matches the original', async () => {
    cvApiMocks.getCv.mockResolvedValue(buildCv());
    cvApiMocks.updateCvContent.mockImplementation(async (_id: string, nextContent) =>
      buildCv({ content: nextContent })
    );

    render(
      <MemoryRouter initialEntries={['/cvs/42/edit']}>
        <Routes>
          <Route path="/cvs/:id" element={<div>CV details</div>} />
          <Route path="/cvs/:id/edit" element={<CvEditPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(cvApiMocks.getCv).toHaveBeenCalledWith('42');
    });

    fireEvent.click(screen.getByRole('tab', { name: /Summary/i }));
    const summaryInput = screen.getByPlaceholderText(/2.?4 sentences/i);
    fireEvent.change(summaryInput, { target: { value: 'Autosaved summary' } });

    await new Promise(resolve => setTimeout(resolve, 1100));

    await waitFor(() => {
      expect(cvApiMocks.updateCvContent).toHaveBeenCalledWith('42', {
        personalDetails: {
          fullName: 'Jane Doe',
          email: 'jane@example.com'
        },
        summary: 'Autosaved summary',
        education: [],
        workExperience: [],
        skills: [],
        languages: [],
        links: []
      });
    });

    fireEvent.change(summaryInput, { target: { value: 'Initial summary' } });
    fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));

    await waitFor(() => {
      expect(cvApiMocks.updateCvContent).toHaveBeenCalledTimes(2);
      expect(cvApiMocks.updateCvContent).toHaveBeenLastCalledWith('42', {
        personalDetails: {
          fullName: 'Jane Doe',
          email: 'jane@example.com'
        },
        summary: 'Initial summary',
        education: [],
        workExperience: [],
        skills: [],
        languages: [],
        links: []
      });
    });
    await screen.findByText('CV details');
  });

  it('does not call revert APIs when cancel is clicked on an unchanged existing CV', async () => {
    cvApiMocks.getCv.mockResolvedValue(buildCv());

    render(
      <MemoryRouter initialEntries={['/cvs/42/edit']}>
        <Routes>
          <Route path="/cvs/:id" element={<div>CV details</div>} />
          <Route path="/cvs/:id/edit" element={<CvEditPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(cvApiMocks.getCv).toHaveBeenCalledWith('42');
    });

    fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));

    await screen.findByText('CV details');

    expect(cvApiMocks.updateCvTitle).not.toHaveBeenCalled();
    expect(cvApiMocks.updateCvContent).not.toHaveBeenCalled();
  });

  it('autosave skips creating a new CV when the user is already at the limit', async () => {
    cvApiMocks.listCvs.mockImplementation(async ({ archived }) => ({
      items: [],
      page: 1,
      size: 1,
      totalItems: archived ? 0 : 5,
      totalPages: 1
    }));

    render(
      <MemoryRouter initialEntries={['/upload']}>
        <Routes>
          <Route path="/upload" element={<CvEditPage />} />
        </Routes>
      </MemoryRouter>
    );

    fireEvent.change(screen.getByLabelText(/CV title/i), { target: { value: 'Over-limit CV' } });

    // Wait longer than the autosave debounce to confirm it never fires.
    await new Promise(resolve => setTimeout(resolve, 1300));

    expect(cvApiMocks.createCv).not.toHaveBeenCalled();
  });
});
