const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:4000').replace(/\/$/, '');

type ApiErrorBody = {
  error?: {
    code?: string;
    message?: string;
    details?: Array<{ path?: string; message?: string }>;
  };
};

export class ApiRequestError extends Error {
  status: number;
  code?: string;
  details?: Array<{ path?: string; message?: string }>;

  constructor(message: string, status: number, code?: string, details?: Array<{ path?: string; message?: string }>) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let refreshInFlight: Promise<boolean> | null = null;

function isAuthenticationEndpoint(path: string): boolean {
  return /^\/api\/auth\/(?:staff\/login|owner\/login|login|owner\/register|register|refresh|logout)(?:\?|$)/.test(path);
}

async function refreshSessionAcrossTabs(): Promise<boolean> {
  const performRefresh = async () => {
    // A different browser tab may already have rotated the shared refresh
    // cookie while this tab was waiting for the lock. Check the current session
    // before attempting another rotation (the backend intentionally detects
    // refresh-token reuse).
    const currentSession = await fetch(`${API_BASE_URL}/api/auth/me`, {
      method: 'GET',
      credentials: 'include',
    }).catch(() => null);
    if (currentSession?.ok) return true;

    const response = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
    });
    return response.ok;
  };

  if (typeof navigator !== 'undefined' && 'locks' in navigator && navigator.locks) {
    return navigator.locks.request('eduflow-session-refresh', performRefresh);
  }
  return performRefresh();
}

async function refreshSessionOnce(): Promise<boolean> {
  if (!refreshInFlight) {
    refreshInFlight = refreshSessionAcrossTabs()
      .catch(() => false)
      .finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}

function buildRequestHeaders(path: string, init: RequestInit): Headers {
  const headers = new Headers(init.headers);
  const hasBody = init.body !== undefined && init.body !== null;
  if (hasBody && !(typeof FormData !== 'undefined' && init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  // Branch context is a UI convenience only; the API validates it against the
  // authenticated membership and organization before applying any data scope.
  const isContextEndpoint = path.startsWith('/api/auth') || path.startsWith('/api/branches') || path.startsWith('/api/platform-admin');
  const selectedBranchId = typeof window !== 'undefined' ? window.localStorage.getItem('eduflow-active-branch-id') : null;
  if (!isContextEndpoint && selectedBranchId) headers.set('X-EduFlow-Branch-Id', selectedBranchId);
  return headers;
}

async function fetchWithSessionRefresh(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = buildRequestHeaders(path, init);
  const requestInit: RequestInit = { ...init, credentials: 'include', headers };
  let response = await fetch(`${API_BASE_URL}${path}`, requestInit);

  if (response.status === 401 && !isAuthenticationEndpoint(path)) {
    const refreshed = await refreshSessionOnce();
    if (refreshed) {
      // Application requests use replayable JSON/FormData bodies. The retry is
      // deliberately limited to one attempt to avoid loops on revoked sessions.
      response = await fetch(`${API_BASE_URL}${path}`, requestInit);
    }
  }

  if (response.status === 401 && !isAuthenticationEndpoint(path) && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('eduflow:session-expired'));
  }
  return response;
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetchWithSessionRefresh(path, init);
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const errorBody = (payload ?? {}) as ApiErrorBody;
    throw new ApiRequestError(
      errorBody.error?.message || `So‘rov bajarilmadi (${response.status}).`,
      response.status,
      errorBody.error?.code,
      errorBody.error?.details,
    );
  }
  return payload as T;
}

export async function apiDownloadBlob(path: string): Promise<Blob> {
  const response = await fetchWithSessionRefresh(path);
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as ApiErrorBody | null;
    throw new ApiRequestError(payload?.error?.message || `So‘rov bajarilmadi (${response.status}).`, response.status, payload?.error?.code, payload?.error?.details);
  }
  return response.blob();
}

export type OrganizationRole = 'OWNER' | 'ADMIN' | 'MANAGER' | 'TEACHER' | 'ACCOUNTANT' | 'BILLING_MANAGER';

export interface CurrentSession {
  user: {
    id: string;
    fullName: string;
    email: string;
    lastLoginAt: string | null;
    locale: 'uz' | 'en' | 'ru';
  };
  membership: { role: OrganizationRole; branchId: string | null; branch: { id: string; name: string; isActive: boolean } | null };
  organization: {
    id: string;
    name: string;
    slug: string;
    timezone: string;
    currency: string;
  };
}

export async function getCurrentSession() {
  const response = await apiRequest<{ data: CurrentSession }>('/api/auth/me');
  return response.data;
}

export async function restoreSession() {
  // getCurrentSession uses the shared single-flight refresh flow when its access
  // cookie has expired, so startup cannot rotate the refresh token twice.
  return getCurrentSession();
}
