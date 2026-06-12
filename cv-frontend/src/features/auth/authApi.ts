import { apiRequest } from '../../app/apiClient';

export type LoginRequest = {
  email: string;
  password: string;
};

export type RegisterRequest = {
  email: string;
  displayName: string;
  password: string;
};

export type LoginResponse = {
  userId: number;
  email: string;
  displayName: string;
  admin: boolean;
  roles: string[];
};

export type UpdateProfileRequest = {
  displayName: string;
  currentPassword?: string;
  newPassword?: string;
};

export function login(request: LoginRequest) {
  return apiRequest<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(request)
  });
}

export function register(request: RegisterRequest) {
  return apiRequest<LoginResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(request)
  });
}

export function getCurrentSession() {
  return apiRequest<LoginResponse>('/api/auth/me');
}

export function updateProfile(request: UpdateProfileRequest) {
  return apiRequest<LoginResponse>('/api/auth/profile', {
    method: 'PUT',
    body: JSON.stringify(request)
  });
}

export function deleteAccount() {
  return apiRequest<void>('/api/auth/profile', {
    method: 'DELETE'
  });
}

export function logoutSession() {
  return apiRequest<void>('/api/auth/logout', {
    method: 'POST'
  });
}
