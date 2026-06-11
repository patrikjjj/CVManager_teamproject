import { apiRequest } from '../../app/apiClient';

export type AppSetting = {
  key: string;
  value: string;
  displayName: string;
  valueType: 'text' | 'boolean' | 'integer';
  description: string | null;
};

export function listSettings() {
  return apiRequest<AppSetting[]>('/api/admin/settings');
}

export function updateSetting(key: string, value: string) {
  return apiRequest<AppSetting>(`/api/admin/settings/${encodeURIComponent(key)}`, {
    method: 'PUT',
    body: JSON.stringify({ value })
  });
}
