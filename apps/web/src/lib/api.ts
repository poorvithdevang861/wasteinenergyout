const API_BASE = import.meta.env.VITE_API_URL ?? '/api/v1';

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public details?: unknown,
  ) {
    super(message);
  }
}

export function getStoredTokens() {
  return {
    accessToken: localStorage.getItem('biosetu_access_token'),
    refreshToken: localStorage.getItem('biosetu_refresh_token'),
  };
}

export function setStoredTokens(accessToken: string, refreshToken: string) {
  localStorage.setItem('biosetu_access_token', accessToken);
  localStorage.setItem('biosetu_refresh_token', refreshToken);
}

export function clearStoredTokens() {
  localStorage.removeItem('biosetu_access_token');
  localStorage.removeItem('biosetu_refresh_token');
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {},
): Promise<T> {
  const { accessToken } = getStoredTokens();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (!options.skipAuth && accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let payload: { message?: string; issues?: Array<{ path: string; message: string }> } = {};
    try {
      payload = await res.json();
    } catch {
      // ignore non-json error
    }
    const issueMsg = payload.issues?.map((i) => `${i.path}: ${i.message}`).join('; ');
    throw new ApiError(issueMsg || payload.message || `Request failed (${res.status})`, res.status, payload);
  }

  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}
