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
  if (!res.ok) {
    // The server explains validation problems as { error: "..." }
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? (res.status === 403 ? 'You are not allowed to do that' : `Request failed (${res.status})`));
  }
  return res.status === 204 ? (undefined as T) : (res.json() as Promise<T>);
}

const send = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });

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
  getContacts: () => request<any[]>('/api/contacts'),
  createContact: (contact: any) => request<any>('/api/contacts', send('POST', contact)),
  updateContact: (id: string, contact: any) => request<any>(`/api/contacts/${encodeURIComponent(id)}`, send('PUT', contact)),
  deleteContact: (id: string) => request<void>(`/api/contacts/${encodeURIComponent(id)}`, send('DELETE')),

  getQuotes: (department?: string) => request<any[]>(`/api/quotes${department ? `?department=${encodeURIComponent(department)}` : ''}`),
  createQuote: (quote: any) => request<any>('/api/quotes', send('POST', quote)),
  updateQuote: (id: string, quote: any) => request<any>(`/api/quotes/${encodeURIComponent(id)}`, send('PUT', quote)),
  duplicateQuote: (id: string) => request<any>(`/api/quotes/${encodeURIComponent(id)}/duplicate`, send('POST')),
  deleteQuote: (id: string) => request<void>(`/api/quotes/${encodeURIComponent(id)}`, send('DELETE')),

  getSamples: () => request<any[]>('/api/samples'),
  createSample: (sample: any) => request<any>('/api/samples', send('POST', sample)),
  getComplaints: () => request<any[]>('/api/complaints'),
  createComplaint: (complaint: any) => request<any>('/api/complaints', send('POST', complaint)),
  setComplaintStatus: (id: string, status: string, notes?: string) =>
    request<any>(`/api/complaints/${encodeURIComponent(id)}/status`, send('PUT', { status, notes })),
  assignComplaint: (id: string, assignedTo: string) =>
    request<any>(`/api/complaints/${encodeURIComponent(id)}/assign`, send('PUT', { assignedTo })),
  getSupportStats: () => request<any>('/api/support/stats'),

  getTests: () => request<any[]>('/api/tests'),
  getSalesMetrics: (period: string) => request<any>(`/api/sales/metrics?period=${period}`)
};
