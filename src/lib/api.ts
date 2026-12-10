import type {
  InquiryRecord,
  ItemRecord,
  MatchRecord,
  MatchingWeights,
  NotificationRecord,
  PlatformStats,
  PlatformStatus,
  ReportType,
  UserProfile,
} from '../types/reclaim';

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getStatus: () => apiRequest<PlatformStatus>('/api/status'),
  getStats: () => apiRequest<PlatformStats>('/api/stats'),

  register: (body: {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
    campusId?: string;
    phone?: string;
  }) =>
    apiRequest<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  login: (body: { email: string; password: string }) =>
    apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  claimAdmin: (body: { name: string; email: string; password: string }) =>
    apiRequest<{ token: string; user: UserProfile }>('/api/auth/admin/claim', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  adminLogin: (body: { email?: string; password: string }) =>
    apiRequest<{ token: string; user: UserProfile }>('/api/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getMe: () => apiRequest<{ user: UserProfile }>('/api/auth/me'),

  updateMe: (body: { name: string; campusId?: string; phone?: string }) =>
    apiRequest<{ user: UserProfile }>('/api/auth/me', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  listItems: (params?: {
    q?: string;
    category?: string;
    location?: string;
    type?: string;
    date?: string;
    mine?: boolean;
    lat?: number;
    lng?: number;
    radiusKm?: number;
    page?: number;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params?.q) qs.set('q', params.q);
    if (params?.category) qs.set('category', params.category);
    if (params?.location) qs.set('location', params.location);
    if (params?.type) qs.set('type', params.type);
    if (params?.date) qs.set('date', params.date);
    if (params?.mine) qs.set('mine', 'true');
    if (params?.lat !== undefined) qs.set('lat', String(params.lat));
    if (params?.lng !== undefined) qs.set('lng', String(params.lng));
    if (params?.radiusKm !== undefined) qs.set('radiusKm', String(params.radiusKm));
    if (params?.page !== undefined) qs.set('page', String(params.page));
    if (params?.limit !== undefined) qs.set('limit', String(params.limit));
    const qStr = qs.toString();
    return apiRequest<{
      items: ItemRecord[];
      total?: number;
      page?: number;
      totalPages?: number;
    }>(`/api/items${qStr ? `?${qStr}` : ''}`);
  },

  getItem: (id: string) => apiRequest<{ item: ItemRecord }>(`/api/items/${id}`),

  createItem: (body: {
    reportType: ReportType;
    itemName: string;
    category: string;
    description: string;
    color: string;
    brand?: string;
    imageUrl?: string;
    date: string;
    time: string;
    location: string;
    latitude: number;
    longitude: number;
    contactInfo: string;
  }) =>
    apiRequest<{ item: ItemRecord; matchesFound: number; matches: MatchRecord[] }>('/api/items', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateItem: (id: string, body: Partial<ItemRecord>) =>
    apiRequest<{ item: ItemRecord }>(`/api/items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  deleteItem: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/items/${id}`, {
      method: 'DELETE',
    }),

  listMatches: (mine?: boolean) =>
    apiRequest<{ matches: MatchRecord[] }>(`/api/matches${mine ? '?mine=true' : ''}`),

  runMatchingSweep: () =>
    apiRequest<{ processed: number }>('/api/matches/run', { method: 'POST' }),

  reportIncorrectMatch: (matchId: string) =>
    apiRequest<{ match: MatchRecord }>(`/api/matches/${matchId}/report-incorrect`, {
      method: 'POST',
    }),

  sendInquiry: (body: { itemId: string; matchId?: string; message: string; contactShare?: string }) =>
    apiRequest<{ inquiry: InquiryRecord }>('/api/inquiries', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  listInquiries: () => apiRequest<{ inquiries: InquiryRecord[] }>('/api/inquiries'),

  getStreamTicket: () =>
    apiRequest<{ ticket: string }>('/api/notifications/stream-ticket', { method: 'POST' }),

  listNotifications: () =>
    apiRequest<{ notifications: NotificationRecord[] }>('/api/notifications'),

  markNotificationRead: (id: string) =>
    apiRequest<{ notification: NotificationRecord }>(`/api/notifications/${id}/read`, {
      method: 'PATCH',
    }),

  markAllNotificationsRead: () =>
    apiRequest<{ ok: boolean }>('/api/notifications/read-all', { method: 'POST' }),

  clearNotifications: () =>
    apiRequest<{ ok: boolean }>('/api/notifications', { method: 'DELETE' }),

  adminUpdateItemStatus: (id: string, status: ItemRecord['status']) =>
    apiRequest<{ item: ItemRecord }>(`/api/admin/items/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  adminConfirmMatchReturned: (matchId: string) =>
    apiRequest<{ match: MatchRecord }>(`/api/admin/matches/${matchId}/return`, {
      method: 'POST',
    }),

  adminUpdateWeights: (weights: Partial<MatchingWeights>) =>
    apiRequest<{ weights: MatchingWeights }>('/api/admin/weights', {
      method: 'PATCH',
      body: JSON.stringify(weights),
    }),
};
