import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { TokenUsagePage } from '../../../src/features/admin/TokenUsagePage';
import {
  getTokenUsage,
  type TokenUsageUserRow,
  type TokenUsageReport
} from '../../../src/features/admin/tokenUsageApi';
import { formatNumber } from '../../../src/lib/formatters';

vi.mock('../../../src/features/admin/tokenUsageApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/features/admin/tokenUsageApi')>();
  return { ...actual, getTokenUsage: vi.fn() };
});

const getTokenUsageMock = vi.mocked(getTokenUsage);

function userRow(overrides: Partial<TokenUsageUserRow> = {}): TokenUsageUserRow {
  return {
    userId: 7,
    userEmail: 'alice@example.com',
    promptTokens: 800,
    completionTokens: 500,
    totalTokens: 1300,
    limitFlag: null,
    ...overrides
  };
}

function report(overrides: Partial<TokenUsageReport> = {}): TokenUsageReport {
  return {
    summary: { totalRecords: 3, promptTokens: 1200, completionTokens: 800, totalTokens: 2000 },
    statusCounts: { success: 2, overLimit: 1, blocked: 0 },
    topModels: [
      { model: 'gpt-4o-mini', totalTokens: 1300 },
      { model: 'gpt-4o', totalTokens: 700 }
    ],
    users: {
      items: [
        userRow({ userId: 7, userEmail: 'alice@example.com', totalTokens: 1300, limitFlag: 'soft' }),
        userRow({
          userId: 8,
          userEmail: 'bob@example.com',
          promptTokens: 400,
          completionTokens: 300,
          totalTokens: 700,
          limitFlag: null
        })
      ],
      page: 1,
      size: 20,
      totalItems: 2,
      totalPages: 1
    },
    ...overrides
  };
}

function renderPage() {
  return render(
    <MemoryRouter>
      <TokenUsagePage />
    </MemoryRouter>
  );
}

describe('TokenUsagePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows summary totals from the report', async () => {
    getTokenUsageMock.mockResolvedValue(report());

    renderPage();

    const totalCard = (await screen.findByText('Total tokens')).closest('.stat-card');
    expect(within(totalCard as HTMLElement).getByText(formatNumber(2000))).toBeInTheDocument();

    const callsCard = screen.getByText('AI calls').closest('.stat-card');
    expect(within(callsCard as HTMLElement).getByText(formatNumber(3))).toBeInTheDocument();
  });

  it('renders status counts and the top models breakdown', async () => {
    getTokenUsageMock.mockResolvedValue(report());

    renderPage();

    expect(await screen.findByText(/recorded AI/i)).toBeInTheDocument();
    expect(screen.getByText('Soft / over limit 1')).toBeInTheDocument();

    const modelsSection = screen.getByText('Top models by tokens').closest('.breakdown');
    expect(within(modelsSection as HTMLElement).getByText('gpt-4o-mini')).toBeInTheDocument();
  });

  it('renders the paginated user table with token usage and limit flags', async () => {
    getTokenUsageMock.mockResolvedValue(report());

    renderPage();

    const table = (await screen.findByText('Token usage by user')).closest('.usage-users');
    // Header + 2 user rows.
    expect(within(table as HTMLElement).getAllByRole('row')).toHaveLength(3);
    expect(within(table as HTMLElement).getByText('alice@example.com')).toBeInTheDocument();
    expect(within(table as HTMLElement).getByText('Soft limit')).toBeInTheDocument();
    expect(within(table as HTMLElement).getByText('Page 1 of 1 · 2 users')).toBeInTheDocument();
  });

  it('requests the next page and disables Previous on the first page', async () => {
    getTokenUsageMock.mockResolvedValue(
      report({
        users: {
          items: [userRow({ userId: 7 }), userRow({ userId: 8, userEmail: 'bob@example.com' })],
          page: 1,
          size: 20,
          totalItems: 25,
          totalPages: 2
        }
      })
    );

    renderPage();

    const previous = await screen.findByRole('button', { name: 'Previous' });
    expect(previous).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    await waitFor(() =>
      expect(getTokenUsageMock).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2, size: 20 }))
    );
  });

  it('searches users by email (debounced) and resets to page 1', async () => {
    getTokenUsageMock.mockResolvedValue(report());

    renderPage();

    await screen.findByText('Total tokens');

    fireEvent.change(screen.getByLabelText('User'), { target: { value: 'bob' } });

    await waitFor(() =>
      expect(getTokenUsageMock).toHaveBeenLastCalledWith(
        expect.objectContaining({ userSearch: 'bob', page: 1 })
      )
    );
  });

  it('refetches with the selected status filter and resets to page 1', async () => {
    getTokenUsageMock.mockResolvedValue(report());

    renderPage();

    await screen.findByText('Total tokens');

    fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'BLOCKED' } });

    await waitFor(() =>
      expect(getTokenUsageMock).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: 'BLOCKED', page: 1 })
      )
    );
  });

  it('shows an empty state when there are no matching records', async () => {
    getTokenUsageMock.mockResolvedValue({
      summary: { totalRecords: 0, promptTokens: 0, completionTokens: 0, totalTokens: 0 },
      statusCounts: { success: 0, overLimit: 0, blocked: 0 },
      topModels: [],
      users: { items: [], page: 1, size: 20, totalItems: 0, totalPages: 0 }
    });

    renderPage();

    expect(await screen.findByText('No token usage to show')).toBeInTheDocument();
  });

  it('shows an error message when the request fails', async () => {
    getTokenUsageMock.mockRejectedValue(new Error('Boom'));

    renderPage();

    expect(await screen.findByText('Boom')).toBeInTheDocument();
  });
});
