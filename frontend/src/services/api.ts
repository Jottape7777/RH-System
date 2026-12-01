import type { ApiSuccessResponse } from '../types/auth';

const API_BASE_URL = 'http://localhost:3333/api/v1';

export const STORAGE_KEYS = {
  TOKEN: '@rhsystem:token',
  USER: '@rhsystem:user',
} as const;

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem(STORAGE_KEYS.TOKEN);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((options.headers as Record<string, string>) || {}),
  };

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const payload = (await response.json().catch(() => null)) as
    | ApiSuccessResponse<T>
    | { status: 'error'; message?: string }
    | null;

  if (!response.ok) {
    if (response.status === 401 && endpoint !== '/auth/login') {
      localStorage.removeItem(STORAGE_KEYS.TOKEN);
      localStorage.removeItem(STORAGE_KEYS.USER);
      window.dispatchEvent(new Event('rhsystem:unauthorized'));
    }

    const errorMessage =
      payload && 'message' in payload && payload.message
        ? payload.message
        : `Erro HTTP ${response.status}`;

    throw new Error(errorMessage);
  }

  return (payload as ApiSuccessResponse<T>).data;
}