/**
 * Typed API client for viewer-backend.
 * All functions read the token from localStorage and throw on non-2xx responses.
 */

const BASE = 'http://localhost:3001';

// ── Storage keys ─────────────────────────────────────────────────────────────

const ACCESS_KEY  = 'dental_access_token';
const REFRESH_KEY = 'dental_refresh_token';

export function getAccessToken()  { return localStorage.getItem(ACCESS_KEY); }
export function getRefreshToken() { return localStorage.getItem(REFRESH_KEY); }

export function setTokens(access: string, refresh: string) {
  localStorage.setItem(ACCESS_KEY,  access);
  localStorage.setItem(REFRESH_KEY, refresh);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

// ── HTTP helpers ──────────────────────────────────────────────────────────────

async function request<T>(
  path: string,
  options: RequestInit = {},
  withAuth = true
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (withAuth) {
    const token = getAccessToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE}${path}`, { ...options, headers });

  // Auto-refresh on 401
  if (res.status === 401 && withAuth) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      headers['Authorization'] = `Bearer ${getAccessToken()}`;
      const retry = await fetch(`${BASE}${path}`, { ...options, headers });
      if (!retry.ok) throw new ApiError(retry.status, await retry.json().catch(() => ({})));
      return retry.json();
    }
    clearTokens();
    throw new ApiError(401, { error: 'Session expired' });
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body);
  }

  return res.json();
}

async function tryRefresh(): Promise<boolean> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;
  try {
    const data = await request<{ accessToken: string; refreshToken: string }>(
      '/api/auth/refresh',
      { method: 'POST', body: JSON.stringify({ refreshToken }) },
      false
    );
    setTokens(data.accessToken, data.refreshToken);
    return true;
  } catch {
    return false;
  }
}

export class ApiError extends Error {
  constructor(public status: number, public body: Record<string, unknown>) {
    super((body?.error as string) ?? `HTTP ${status}`);
  }
}

// ── Auth ──────────────────────────────────────────────────────────────────────

export interface AuthUser {
  _id: string;
  username: string;
  email: string;
  role: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export const auth = {
  register(username: string, email: string, password: string) {
    return request<AuthResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ username, email, password }),
    }, false);
  },

  login(username: string, password: string) {
    return request<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }, false);
  },

  logout() {
    const refreshToken = getRefreshToken();
    return request('/api/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    }).finally(clearTokens);
  },

  me() {
    return request<{ user: AuthUser }>('/api/auth/me');
  },
};

// ── Viewer state ──────────────────────────────────────────────────────────────

export interface ViewportSnapshot {
  viewportId:    string;
  windowCenter?: number;
  windowWidth?:  number;
  zoom?:         number;
  pan?:          { x: number; y: number };
  rotation?:     number;
  flipH?:        boolean;
  flipV?:        boolean;
}

export interface ViewerState {
  theme?:           string;
  selectedTeeth?:   number[];
  toothNumbering?:  'FDI' | 'Universal';
  hangingProtocol?: string;
  // Per-viewport: zoom, pan, window level, rotation, flip
  viewports?:       ViewportSnapshot[];
  // Grid layout
  grid?:            { numRows?: number; numCols?: number; activeViewportId?: string };
  // Active tool
  activeTool?:      string;
  [key: string]:    unknown;
}

export const state = {
  get(studyUID: string) {
    return request<{ state: ViewerState; updatedAt: string | null }>(
      `/api/state/${encodeURIComponent(studyUID)}`
    );
  },

  save(studyUID: string, viewerState: ViewerState) {
    return request<{ message: string; updatedAt: string }>(
      `/api/state/${encodeURIComponent(studyUID)}`,
      { method: 'PUT', body: JSON.stringify({ state: viewerState }) }
    );
  },

  clear(studyUID: string) {
    return request(`/api/state/${encodeURIComponent(studyUID)}`, { method: 'DELETE' });
  },
};

// ── Measurements ──────────────────────────────────────────────────────────────

export interface MeasurementPayload {
  annotationUID: string;
  label:         string;
  toolName:      string;
  value:         { value?: number; unit?: string; [k: string]: unknown };
}

export const measurements = {
  getAll(studyUID: string) {
    return request<{ measurements: (MeasurementPayload & { createdAt: string; updatedAt: string })[] }>(
      `/api/measurements/${encodeURIComponent(studyUID)}`
    );
  },

  save(studyUID: string, m: MeasurementPayload) {
    return request<{ message: string; annotationUID: string }>(
      `/api/measurements/${encodeURIComponent(studyUID)}`,
      { method: 'POST', body: JSON.stringify(m) }
    );
  },

  saveBulk(studyUID: string, items: MeasurementPayload[]) {
    return request(
      `/api/measurements/${encodeURIComponent(studyUID)}/bulk`,
      { method: 'POST', body: JSON.stringify({ measurements: items }) }
    );
  },

  remove(studyUID: string, annotationUID: string) {
    return request(
      `/api/measurements/${encodeURIComponent(studyUID)}/${encodeURIComponent(annotationUID)}`,
      { method: 'DELETE' }
    );
  },

  exportUrl(studyUID: string) {
    return `${BASE}/api/measurements/${encodeURIComponent(studyUID)}/export`;
  },
};
