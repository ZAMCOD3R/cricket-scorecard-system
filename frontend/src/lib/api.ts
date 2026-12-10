/**
 * API Client
 * Central API client for communicating with the NestJS backend
 */

import type { ApiResponse } from '@/types/api';

export function getApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    // If NEXT_PUBLIC_API_URL is explicitly set to an external domain or tunnel, respect it
    const envUrl = process.env.NEXT_PUBLIC_API_URL;
    if (envUrl && !envUrl.includes('localhost') && !envUrl.includes('127.0.0.1')) {
      const clean = envUrl.replace(/\/+$/, '');
      return clean.endsWith('/api/v1') ? clean : `${clean}/api/v1`;
    }

    // In browser: use relative /api/v1 so Next.js reverse-proxy routes it seamlessly for mobile and desktop
    return '/api/v1';
  }

  // Server-side: use internal backend URL
  const serverUrl = (process.env.INTERNAL_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/+$/, '');
  return serverUrl.endsWith('/api/v1') ? serverUrl : `${serverUrl}/api/v1`;
}

export const API_BASE_URL = typeof window !== 'undefined' ? '/api/v1' : 'http://localhost:3001/api/v1';

/**
 * API Error class
 */
export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
    public status: number,
    public details?: unknown[]
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

interface CacheEntry<T> {
  data: ApiResponse<T>;
  timestamp: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<ApiResponse<unknown>>>();

export const apiCache = {
  get: <T>(key: string, maxAgeMs = 30000): ApiResponse<T> | null => {
    const entry = memoryCache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.timestamp > maxAgeMs) {
      memoryCache.delete(key);
      return null;
    }
    return entry.data as ApiResponse<T>;
  },
  set: <T>(key: string, data: ApiResponse<T>): void => {
    memoryCache.set(key, { data, timestamp: Date.now() });
  },
  invalidate: (prefix?: string): void => {
    if (!prefix) {
      memoryCache.clear();
      return;
    }
    for (const key of Array.from(memoryCache.keys())) {
      if (key.includes(prefix)) {
        memoryCache.delete(key);
      }
    }
  },
  clear: (): void => {
    memoryCache.clear();
    inFlightRequests.clear();
  },
};

/**
 * Fetch wrapper for backend API calls with in-memory caching for GET requests
 */
export async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const method = (options.method || 'GET').toUpperCase();
  const baseUrl = getApiBaseUrl();
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  const path = cleanEndpoint.startsWith('/api/v1') ? cleanEndpoint.replace('/api/v1', '') : cleanEndpoint;
  const url = `${baseUrl}${path}`;

  const isGet = method === 'GET';
  const shouldSkipCache =
    !isGet ||
    options.cache === 'no-store' ||
    Boolean(options.headers && (options.headers as Record<string, string>)['Cache-Control'] === 'no-cache') ||
    path.includes('/live/') ||
    path.includes('/score') ||
    path.includes('/balls');

  const cacheKey = `${url}`;

  // 1. Return from in-memory cache if available (0ms instant render)
  if (isGet && !shouldSkipCache) {
    const cached = apiCache.get<T>(cacheKey);
    if (cached) {
      // Background silent revalidation if older than 3 seconds
      const entry = memoryCache.get(cacheKey);
      if (entry && Date.now() - entry.timestamp > 3000) {
        void (async () => {
          try {
            const fresh = await executeFetch<T>(url, options);
            if (fresh && fresh.success) {
              apiCache.set(cacheKey, fresh);
            }
          } catch {
            // Silently ignore background refresh errors
          }
        })();
      }
      return cached;
    }

    // Deduplicate in-flight GET requests
    if (inFlightRequests.has(cacheKey)) {
      return (await inFlightRequests.get(cacheKey)!) as ApiResponse<T>;
    }
  }

  const fetchPromise = (async () => {
    try {
      const result = await executeFetch<T>(url, options);
      if (isGet && !shouldSkipCache && result.success) {
        apiCache.set(cacheKey, result);
      } else if (!isGet && result.success) {
        // Automatically invalidate cache on mutations
        if (cleanEndpoint.includes('/teams')) apiCache.invalidate('/teams');
        if (cleanEndpoint.includes('/players')) apiCache.invalidate('/players');
        if (cleanEndpoint.includes('/matches')) apiCache.invalidate('/matches');
        if (cleanEndpoint.includes('/tournaments')) apiCache.invalidate('/tournaments');
        if (cleanEndpoint.includes('/assign-team')) {
          apiCache.invalidate('/players');
          apiCache.invalidate('/teams');
        }
      }
      return result;
    } finally {
      if (isGet) {
        inFlightRequests.delete(cacheKey);
      }
    }
  })();

  if (isGet && !shouldSkipCache) {
    inFlightRequests.set(cacheKey, fetchPromise as Promise<ApiResponse<unknown>>);
  }

  return fetchPromise;
}

async function executeFetch<T>(url: string, options: RequestInit): Promise<ApiResponse<T>> {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  // Add auth token if available (for client-side)
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('auth_token');
    if (token) {
      (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
    }
  }

  try {
    const response = await fetch(url, {
      ...options,
      headers,
    });

    let data: ApiResponse<T>;
    try {
      data = await response.json();
    } catch {
      throw new ApiError(
        'NON_JSON_RESPONSE',
        `Server returned non-JSON response (${response.status})`,
        response.status
      );
    }

    if (!response.ok || !data.success) {
      let message = `Request failed with status ${response.status}`;
      let code = 'HTTP_ERROR';
      let details: unknown[] | undefined;

      if (data && typeof data === 'object') {
        if ('error' in data && data.error) {
          if (typeof data.error === 'object') {
            const errObj = data.error as Record<string, unknown>;
            code = (errObj.code as string) || 'API_ERROR';
            details = errObj.details as unknown[] | undefined;
            if (Array.isArray(details) && details.length > 0 && typeof details[0] === 'string') {
              message = details.join('. ');
            } else if (errObj.message) {
              message = errObj.message as string;
            }
          } else if (typeof data.error === 'string') {
            code = data.error;
            const dataObj = data as unknown as Record<string, unknown>;
            message = dataObj.message ? String(dataObj.message) : data.error;
          }
        } else if ('message' in (data as unknown as Record<string, unknown>)) {
          const rawMsg = (data as unknown as Record<string, unknown>).message;
          message = Array.isArray(rawMsg) ? rawMsg.join('. ') : String(rawMsg);
        }
      }

      throw new ApiError(code, message, response.status, details);
    }

    return data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(
      'NETWORK_ERROR',
      error instanceof Error ? error.message : 'Network request failed',
      0
    );
  }
}

/**
 * CRUD helper functions
 */
export const api = {
  get: <T>(endpoint: string, options?: RequestInit) =>
    apiFetch<T>(endpoint, { ...options, method: 'GET' }),

  post: <T>(endpoint: string, body: unknown, options?: RequestInit) =>
    apiFetch<T>(endpoint, {
      ...options,
      method: 'POST',
      body: JSON.stringify(body),
    }),

  put: <T>(endpoint: string, body: unknown, options?: RequestInit) =>
    apiFetch<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  patch: <T>(endpoint: string, body: unknown, options?: RequestInit) =>
    apiFetch<T>(endpoint, {
      ...options,
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  delete: <T>(endpoint: string, options?: RequestInit) =>
    apiFetch<T>(endpoint, { ...options, method: 'DELETE' }),

  invalidate: (prefix?: string) => apiCache.invalidate(prefix),
  clearCache: () => apiCache.clear(),
};