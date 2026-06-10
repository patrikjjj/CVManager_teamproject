import { apiRequest } from './apiClient';

export const APP_SETTINGS_CHANGED_EVENT = 'app-settings-changed';

export type RuntimeSettings = {
  applicationDisplayName: string;
  aiEnabled: boolean;
  maxCvsPerUser: number;
};

export const DEFAULT_RUNTIME_SETTINGS: RuntimeSettings = {
  applicationDisplayName: 'CV Manager',
  aiEnabled: true,
  maxCvsPerUser: 5
};

export function getRuntimeSettings() {
  return apiRequest<RuntimeSettings>('/api/settings');
}

export function notifyRuntimeSettingsChanged() {
  window.dispatchEvent(new Event(APP_SETTINGS_CHANGED_EVENT));
}
