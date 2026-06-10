import { apiRequest } from '../../app/apiClient';

export type User = {
  id: number;
  email: string;
  displayName: string;
  admin: boolean;
  roles: string[];
  createdAt: string;
};

export type CreateUserRequest = {
  email: string;
  displayName: string;
  password: string;
  roles: string[];
};

export type UpdateUserRequest = {
  email: string;
  displayName: string;
  password?: string;
};

export type UpdateUserRolesRequest = {
  roles: string[];
};

export function listUsers() {
  return apiRequest<User[]>('/api/users');
}

export function createUser(request: CreateUserRequest) {
  return apiRequest<User>('/api/users', {
    method: 'POST',
    body: JSON.stringify(request)
  });
}

export function updateUser(id: number, request: UpdateUserRequest) {
  return apiRequest<User>(`/api/users/${id}`, {
    method: 'PUT',
    body: JSON.stringify(request)
  });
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