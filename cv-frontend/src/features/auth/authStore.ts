import type { LoginResponse } from './authApi';

export const AUTH_CHANGED_EVENT = 'cv-manager-auth-changed';

let currentUser: LoginResponse | null = null;

try {
  localStorage.removeItem('cv-manager-auth');
} catch {
  // Ignore storage access errors; auth no longer depends on browser storage.
}

function notifyAuthChanged() {
  window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
}

export function saveCurrentUser(user: LoginResponse) {
  currentUser = user;
  notifyAuthChanged();
}

export function getCurrentUser(): LoginResponse | null {
  return currentUser;
}

export function clearCurrentUser() {
  currentUser = null;
  notifyAuthChanged();
}

export function logout() {
  clearCurrentUser();
}

export function hasRole(role: string) {
  return getCurrentUser()?.roles.includes(role) ?? false;
}
