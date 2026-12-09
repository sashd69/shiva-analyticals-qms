// Client for the C# / SQL Server API (QuotationApi). When VITE_API_URL is not set the portal
// keeps working exactly as before, using browser storage only.

// VITE_API_URL is the address of the API. The special value "same-origin" means the website is served by the
// API itself (the one-laptop version), so requests go to the same address the page came from.
const RAW_URL = import.meta.env.VITE_API_URL as string | undefined;
const BASE = RAW_URL === 'same-origin' ? '' : RAW_URL?.replace(/\/$/, '');
const TOKEN_KEY = 'qms_api_token';

export const apiEnabled = Boolean(RAW_URL);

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

  decideQuote: (id: string, status: 'approved' | 'rejected', notes?: string) =>
    request<any>(`/api/quotes/${encodeURIComponent(id)}/decision`, send('PUT', { status, notes })),
  getManagementOverview: (department?: string) =>
    request<any>(`/api/management/overview${department && department !== 'all' ? `?department=${encodeURIComponent(department)}` : ''}`),

  adminOverview: () => request<any>('/api/admin/overview'),
  adminUsers: () => request<any[]>('/api/admin/users'),
  adminCreateUser: (user: any) => request<any>('/api/admin/users', send('POST', user)),
  adminUpdateUser: (id: string, user: any) => request<any>(`/api/admin/users/${encodeURIComponent(id)}`, send('PUT', user)),
  adminDeleteUser: (id: string) => request<void>(`/api/admin/users/${encodeURIComponent(id)}`, send('DELETE')),
  adminAudit: () => request<any[]>('/api/admin/audit?limit=300'),

  getTargets: (year?: number) => request<any[]>(`/api/targets${year ? `?year=${year}` : ''}`),
  createTarget: (t: any) => request<any>('/api/targets', send('POST', t)),
  updateTarget: (id: string, t: any) => request<any>(`/api/targets/${encodeURIComponent(id)}`, send('PUT', t)),
  deleteTarget: (id: string) => request<void>(`/api/targets/${encodeURIComponent(id)}`, send('DELETE')),
  setPersonalTarget: (id: string, month: number, amount: number) =>
    request<any>(`/api/targets/${encodeURIComponent(id)}/personal`, send('PUT', { month, amount })),
  getSalesStaff: () => request<any[]>('/api/management/sales-staff'),

  getDepartments: () => request<string[]>('/api/departments'),
  adminDepartments: () => request<any[]>('/api/admin/departments'),
  adminCreateDepartment: (d: any) => request<any>('/api/admin/departments', send('POST', d)),
  adminUpdateDepartment: (id: string, d: any) => request<any>(`/api/admin/departments/${encodeURIComponent(id)}`, send('PUT', d)),
  adminSettings: () => request<any[]>('/api/admin/settings'),
  adminUpdateSetting: (key: string, value: string) => request<any>(`/api/admin/settings/${encodeURIComponent(key)}`, send('PUT', { value })),

  getPublicSettings: () =>
    fetch(`${BASE}/api/public-settings`).then(r => (r.ok ? r.json() : null)).catch(() => null) as Promise<{
      allowSelfSignup: boolean; selfApproval: boolean; salesCanEditCatalogue: boolean; firstRun: boolean; signupRoles: string[]; showDemoAccounts: boolean;
    } | null>,

  getCompanyProfile: () => request<Record<string, string>>('/api/company-profile'),
  saveCompanyProfile: (profile: Record<string, string>) => request<Record<string, string>>('/api/company-profile', send('PUT', profile)),

  getTests: (includeInactive = false) => request<any[]>(`/api/tests${includeInactive ? '?includeInactive=true' : ''}`),
  createTest: (t: any) => request<any>('/api/tests', send('POST', t)),
  updateTest: (id: string, t: any) => request<any>(`/api/tests/${encodeURIComponent(id)}`, send('PUT', t)),
  deleteTest: (id: string) => request<void>(`/api/tests/${encodeURIComponent(id)}`, send('DELETE')),
  importTests: (rows: any[]) =>
    request<{ created: number; skipped: number; errors: { row: number; message: string }[] }>('/api/tests/import', send('POST', { rows })),
  getSalesMetrics: (period: string) => request<any>(`/api/sales/metrics?period=${period}`)
};
