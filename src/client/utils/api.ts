/**
 * API utility — wraps fetch with JWT auth headers
 * All calls go to the Express server (port 3001 in dev, same origin in prod)
 */

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';
const TOKEN_KEY = 'carbonwise_token';
const USER_KEY  = 'carbonwise_user';

// ─── Token helpers ───────────────────────────────────────────────────────────

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function isLoggedIn(): boolean {
  return !!getToken();
}

export function getUser(): { id: number; email: string } | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

export function setUser(user: { id: number; email: string }): void {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

// ─── Core fetch wrapper ──────────────────────────────────────────────────────

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({ error: 'Unknown error' }));
    // Auto-logout on 401
    if (response.status === 401) {
      clearToken();
      window.dispatchEvent(new CustomEvent('auth-changed', { detail: { loggedIn: false } }));
    }
    throw new Error(errorBody.error || `HTTP ${response.status}`);
  }

  return response.json() as Promise<T>;
}

// ─── Auth API ────────────────────────────────────────────────────────────────

export async function apiRegister(email: string, password: string) {
  const data = await apiFetch<{ token: string; user: { id: number; email: string } }>(
    '/auth/register',
    { method: 'POST', body: JSON.stringify({ email, password }) }
  );
  setToken(data.token);
  setUser(data.user);
  return data;
}

export async function apiLogin(email: string, password: string) {
  const data = await apiFetch<{ token: string; user: { id: number; email: string } }>(
    '/auth/login',
    { method: 'POST', body: JSON.stringify({ email, password }) }
  );
  setToken(data.token);
  setUser(data.user);
  return data;
}

export async function apiGetMe() {
  return apiFetch<{ id: number; email: string; createdAt: string }>('/auth/me');
}

// ─── Entries API ─────────────────────────────────────────────────────────────

export interface EntryPayload {
  date: string;
  total: number;
  categories: Record<string, number>;
  inputs: Record<string, unknown>;
  largestCategory: string;
}

export async function apiGetEntries() {
  const data = await apiFetch<{ entries: EntryPayload[] }>('/api/entries');
  return data.entries;
}

export async function apiSaveEntry(entry: EntryPayload) {
  const data = await apiFetch<{ entry: EntryPayload }>('/api/entries', {
    method: 'POST',
    body: JSON.stringify(entry),
  });
  return data.entry;
}

export async function apiDeleteEntry(id: string) {
  return apiFetch(`/api/entries/${id}`, { method: 'DELETE' });
}

// ─── Actions API ─────────────────────────────────────────────────────────────

export async function apiGetActions(): Promise<string[]> {
  const data = await apiFetch<{ completedActions: string[] }>('/api/entries/actions');
  return data.completedActions;
}

export async function apiSaveActions(actionIds: string[]) {
  return apiFetch('/api/entries/actions', {
    method: 'POST',
    body: JSON.stringify({ actionIds }),
  });
}
