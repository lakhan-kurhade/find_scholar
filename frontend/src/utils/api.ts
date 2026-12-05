import { router } from 'expo-router';
import { clearSession, getToken } from './session';

// Put your Render URL here (no trailing slash), or set EXPO_PUBLIC_API_URL.
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'https://find-scholar.onrender.com';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

type Options = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  auth?: boolean; // send the login token
};

export async function apiFetch<T = any>(path: string, options: Options = {}): Promise<T> {
  const { method = 'GET', body, auth = false } = options;

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = await getToken();
    if (!token) {
      router.replace('/login');
      throw new ApiError('Please log in again.', 401);
    }
    headers.Authorization = `Bearer ${token}`;
  }

  // Render's free plan can take ~30s to wake up, so allow a long timeout.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your internet and try again.', 0);
  } finally {
    clearTimeout(timer);
  }

  let data: any = null;
  try {
    data = await response.json();
  } catch {
    // empty or non-JSON body
  }

  if (!response.ok) {
    if (response.status === 401 && auth) {
      await clearSession();
      router.replace('/login');
    }
    throw new ApiError(data?.message || `Request failed (${response.status}).`, response.status);
  }

  return data as T;
}
