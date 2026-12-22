const AUTH_TOKEN_KEY = 'saturia-auth-token';
let memoryBearerToken: string | null =
  typeof window !== 'undefined' ? window.localStorage.getItem(AUTH_TOKEN_KEY) : null;

export function setAuthToken(token: string | null) {
  memoryBearerToken = token;
  if (typeof window !== 'undefined') {
    if (token) window.localStorage.setItem(AUTH_TOKEN_KEY, token);
    else window.localStorage.removeItem(AUTH_TOKEN_KEY);
  }
}

export function getAuthToken(): string | null {
  return memoryBearerToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'SATURIA-SPA');
  if (memoryBearerToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${memoryBearerToken}`);
  }
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, {
    ...init,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  const text = await res.text();
  let data: unknown = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    const errMsg =
      typeof data === 'object' && data !== null && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Permintaan gagal (${res.status})`;
    throw new ApiError(errMsg, res.status);
  }

  if (init.method && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(init.method.toUpperCase())) {
    if (typeof window !== 'undefined') {
      const match = path.match(/\/workspaces\/([^/]+)/);
      const workspaceId = match?.[1];
      window.dispatchEvent(
        new CustomEvent('saturia:data-change', {
          detail: { workspaceId, changedAt: Date.now() },
        }),
      );
      if ('BroadcastChannel' in window) {
        const channel = new BroadcastChannel('saturia-data-sync');
        channel.postMessage({ workspaceId, changedAt: Date.now() });
        channel.close();
      }
    }
  }

  return data as T;
}
