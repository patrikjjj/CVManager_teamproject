import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { SettingsPage } from '../../../src/features/admin/SettingsPage';
import { listSettings, updateSetting, type AppSetting } from '../../../src/features/admin/adminApi';

vi.mock('../../../src/features/admin/adminApi', () => ({
  listSettings: vi.fn(),
  updateSetting: vi.fn()
}));

vi.mock('../../../src/app/settingsApi', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/app/settingsApi')>();
  return { ...actual, notifyRuntimeSettingsChanged: vi.fn() };
});

const listSettingsMock = vi.mocked(listSettings);
const updateSettingMock = vi.mocked(updateSetting);

const settings: AppSetting[] = [
  {
    key: 'ai.tokenLimit.mode',
    value: 'soft',
    displayName: 'AI limit mode',
    valueType: 'text',
    description: 'What happens when a limit is reached.'
  },
  {
    key: 'ai.tokenLimit.period',
    value: 'monthly',
    displayName: 'AI limit period',
    valueType: 'text',
    description: 'The window over which usage is measured.'
  },
  {
    key: 'ai.tokenLimit.perUser',
    value: '0',
    displayName: 'AI token limit per user',
    valueType: 'integer',
    description: 'Maximum tokens a single user may consume per period.'
  }
];

function renderPage() {
  return render(
    <MemoryRouter>
      <SettingsPage />
    </MemoryRouter>
  );
}

describe('SettingsPage token limit controls', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listSettingsMock.mockResolvedValue(settings.map((setting) => ({ ...setting })));
  });

  it('renders enum settings as a segmented control, not free text', async () => {
    renderPage();

    const modeGroup = await screen.findByRole('group', { name: 'AI limit mode' });
    expect(modeGroup).toBeInTheDocument();

    const hardButton = screen.getByRole('button', { name: 'Hard' });
    expect(hardButton).toHaveAttribute('aria-pressed', 'false');

    // The mode setting must not fall back to a free-text input.
    expect(screen.queryByRole('textbox', { name: 'AI limit mode' })).not.toBeInTheDocument();
  });

  it('saves the chosen enum option', async () => {
    updateSettingMock.mockResolvedValue({ ...settings[0], value: 'hard' });

    renderPage();

    await screen.findByRole('group', { name: 'AI limit mode' });
    fireEvent.click(screen.getByRole('button', { name: 'Hard' }));

    const saveButtons = screen.getAllByRole('button', { name: 'Save' });
    fireEvent.click(saveButtons[0]);

    await waitFor(() =>
      expect(updateSettingMock).toHaveBeenCalledWith('ai.tokenLimit.mode', 'hard')
    );
  });

  it('renders the per-user limit as a numeric input that accepts 0 and large values', async () => {
    updateSettingMock.mockResolvedValue({ ...settings[2], value: '500000000' });

    renderPage();

    const numberInput = (await screen.findByLabelText('AI token limit per user')) as HTMLInputElement;
    expect(numberInput).toHaveAttribute('type', 'number');
    expect(numberInput).toHaveAttribute('max', '1000000000');
    expect(numberInput.value).toBe('0');

    fireEvent.change(numberInput, { target: { value: '500000000' } });

    const row = numberInput.closest('.set-row') as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(updateSettingMock).toHaveBeenCalledWith('ai.tokenLimit.perUser', '500000000')
    );
  });
});
