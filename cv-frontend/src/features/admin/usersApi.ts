import { apiRequest } from '../../app/apiClient';

export type User = {
  id: number;
  email: string;
  displayName: string;
  admin: boolean;
  roles: string[];
  createdAt: string;
};

export type UpdateUserRolesRequest = {
  roles: string[];
};

type PageResponse<T> = {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
};

export async function listUsers() {
  const response = await apiRequest<PageResponse<User>>('/api/users');
  return response.items;
}

export function updateUserRoles(id: number, request: UpdateUserRolesRequest) {
  return apiRequest<User>(`/api/users/${id}/roles`, {
    method: 'PUT',
    body: JSON.stringify(request)
  });
}

export function deleteUser(id: number) {
  return apiRequest<void>(`/api/users/${id}`, {
    method: 'DELETE'
  });
}
