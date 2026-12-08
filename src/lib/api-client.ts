import { env } from '../config/env';
import { useAuthStore } from '../stores/auth.store';
import { useUiStore } from '../stores/ui.store';
import type { AuthResponse } from '../types/auth';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
    public readonly fieldErrors?: Record<string, string>
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function getApiBaseUrl(): string {
  const override = useUiStore.getState().apiBaseUrlOverride;
  const baseUrl = (override?.trim() || env.API_BASE_URL).replace(/\/+$/, '');
  if (import.meta.env.PROD) {
    if (baseUrl.startsWith('/')) {
      if (!/^\/api(?:\/|$)/.test(baseUrl) || baseUrl.startsWith('//') || baseUrl.includes('\\')) {
        throw new Error('Production same-origin API base URL must be /api or a path beneath /api.');
      }
    } else {
      let parsed: URL;
      try {
        parsed = new URL(baseUrl);
      } catch {
        throw new Error('Production API base URL must be HTTPS or a same-origin /api path.');
      }
      if (
        parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash ||
        !parsed.pathname.replace(/\/+$/, '').endsWith('/api')
      ) {
        throw new Error('Production API base URL must be a clean HTTPS URL ending in /api.');
      }
    }
  }
  return baseUrl;
}

let refreshPromise: Promise<string | null> | null = null;
const inFlightGetRequests = new Map<string, Promise<unknown>>();

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const refreshToken = useAuthStore.getState().refreshToken;
    if (!refreshToken) return null;

    try {
      const res = await fetch(`${getApiBaseUrl()}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });

      if (!res.ok) {
        useAuthStore.getState().clearSession('expired');
        return null;
      }

      const data = (await res.json()) as AuthResponse;
      useAuthStore.getState().setSession(data);
      return data.accessToken;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

function getFriendlyStatusMessage(status: number, serverMessage?: string): string {
  if (serverMessage && !serverMessage.startsWith('{') && serverMessage !== 'Request validation failed') {
    return serverMessage;
  }
  switch (status) {
    case 400:
      return 'Please check the highlighted form fields and try again.';
    case 401:
      return 'Your session has expired or credentials are invalid. Please sign in again.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'The requested record could not be found.';
    case 409:
      return 'This action conflicts with a recent change. Please refresh and try again.';
    case 500:
      return 'An unexpected server error occurred. Please try again.';
    default:
      return serverMessage || `Request failed (${status})`;
  }
}

async function performRequest<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean; retryOn401?: boolean } = {}
): Promise<T> {
  const { skipAuth = false, retryOn401 = true, headers, ...rest } = options;
  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
  const token = useAuthStore.getState().accessToken;

  const requestHeaders: Record<string, string> = {
    ...(rest.body ? { 'Content-Type': 'application/json' } : {}),
    ...(headers as Record<string, string> | undefined),
  };

  if (!skipAuth && token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...rest,
      headers: requestHeaders,
    });
    useUiStore.getState().setConnectivity(navigator.onLine, true);
  } catch {
    useUiStore.getState().setConnectivity(navigator.onLine, false);
    throw new ApiError(0, 'BACKEND_UNAVAILABLE', 'Backend server is unreachable');
  }

  if (response.status === 401 && !skipAuth && retryOn401) {
    const nextToken = await refreshAccessToken();
    if (nextToken) {
      return performRequest<T>(path, {
        ...options,
        retryOn401: false,
      });
    }
    useAuthStore.getState().clearSession('expired');
  }

  if (!response.ok) {
    let payload: {
      error?: {
        code?: string;
        message?: string;
        details?: unknown;
        fieldErrors?: Record<string, string>;
      };
    } = {};
    try {
      payload = await response.json();
    } catch {
      // non-JSON response
    }

    const fieldErrors: Record<string, string> = { ...(payload.error?.fieldErrors ?? {}) };
    if (Object.keys(fieldErrors).length === 0 && Array.isArray(payload.error?.details)) {
      for (const item of payload.error.details as Array<{ field?: string; message?: string }>) {
        if (item?.field && item?.message && !fieldErrors[item.field]) {
          fieldErrors[item.field] = item.message;
        }
      }
    }

    const message = getFriendlyStatusMessage(response.status, payload.error?.message);
    if (import.meta.env.DEV) {
      console.warn('[API Error]', response.status, path, payload.error);
    }

    throw new ApiError(
      response.status,
      payload.error?.code ?? `HTTP_${response.status}`,
      message,
      payload.error?.details,
      Object.keys(fieldErrors).length > 0 ? fieldErrors : undefined
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean; retryOn401?: boolean } = {}
): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase();
  if (method === 'GET' && !options.body) {
    const tokenKey = useAuthStore.getState().accessToken ?? 'anon';
    const dedupeKey = `${tokenKey}:${path}`;
    const existing = inFlightGetRequests.get(dedupeKey);
    if (existing) {
      return existing as Promise<T>;
    }
    const promise = performRequest<T>(path, options).finally(() => {
      inFlightGetRequests.delete(dedupeKey);
    });
    inFlightGetRequests.set(dedupeKey, promise);
    return promise;
  }

  return performRequest<T>(path, options);
}

export async function apiDownloadBinary(path: string): Promise<Uint8Array> {
  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
  let token = useAuthStore.getState().accessToken;

  let response = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });

  if (response.status === 401) {
    token = await refreshAccessToken();
    if (token) {
      response = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` } },
      );
    }
  }

  if (!response.ok) {
    throw new ApiError(response.status, 'DOWNLOAD_FAILED', 'Failed to download file');
  }

  const buffer = await response.arrayBuffer();
  return new Uint8Array(buffer);
}
