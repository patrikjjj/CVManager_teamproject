import { clearCurrentUser } from '../features/auth/authStore';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080';

export class ApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
  }
}

async function sendRequest(path: string, options: RequestInit = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...options.headers
    }
  });

  if (!response.ok) {
    if (response.status === 401) {
      clearCurrentUser();
      throw new ApiError('Your session has expired. Please log in again.', response.status);
    }

    if (response.status === 403) {
      throw new ApiError('You do not have permission to access this resource.', response.status);
    }

    const message = await errorMessage(response);
    throw new ApiError(message || `Request failed with status ${response.status}`, response.status);
  }

  return response;
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await sendRequest(path, options);

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export async function apiRequestText(path: string, options: RequestInit = {}) {
  const response = await sendRequest(path, options);
  return response.text();
}

async function errorMessage(response: Response) {
  const text = await response.text();
  if (!text) {
    return '';
  }

  try {
    const body = JSON.parse(text) as { message?: string; details?: unknown };
    const base = body.message ?? text;
    // Validation errors carry a per-field `details` list (e.g. "location: must not
    // be blank"). Append it so the user sees which field failed instead of just
    // the generic "Validation failed".
    const details = Array.isArray(body.details)
      ? body.details.filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
      : [];
    return details.length > 0 ? `${base}: ${details.join('; ')}` : base;
  } catch {
    return text;
  }
}
