// Client for the C# / SQL Server API (QuotationApi). When VITE_API_URL is not set the portal
// keeps working exactly as before, using browser storage only.

const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '');
const TOKEN_KEY = 'qms_api_token';

export const apiEnabled = Boolean(BASE);

export const getApiToken = () => localStorage.getItem(TOKEN_KEY);
export const setApiToken = (token: string | null) =>
  token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY);

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getApiToken();
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers
    }
  });
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res.json() as Promise<T>;
}

export interface ApiUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  department: string;
  departmentId: string;
}

export const api = {
  async login(email: string, password: string): Promise<{ token: string; user: ApiUser } | null> {
    const res = await fetch(`${BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    if (res.status === 401) return null;
    if (!res.ok) throw new Error(`API ${res.status}`);
    return res.json();
  },
  /** Returns null on success, or the error message to show the user. */
  async register(data: { firstName: string; lastName: string; email: string; password: string; role: string }): Promise<string | null> {
    const res = await fetch(`${BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    if (res.ok) return null;
    const body = await res.json().catch(() => null);
    return body?.error ?? `Sign up failed (${res.status})`;
  },
  getContacts: () => request<any[]>('/api/portal/contacts'),
  saveContacts: (contacts: any[]) => request('/api/portal/contacts', { method: 'PUT', body: JSON.stringify(contacts) }),
  getQuotes: () => request<any[]>('/api/portal/quotes'),
  saveQuotes: (quotes: any[]) => request('/api/portal/quotes', { method: 'PUT', body: JSON.stringify(quotes) })
};
