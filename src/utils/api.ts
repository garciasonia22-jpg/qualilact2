import type {
  AppUser,
  HistorialRecord,
  SeguimientoRecord,
  StationCatalogItem,
  UserSession,
} from '../types';

const TOKEN_KEY = 'qualilact_session_token';

export function getToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.removeItem(TOKEN_KEY);
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Error ${res.status}`);
  }
  return data as T;
}

export const api = {
  getStatus: () => apiFetch<{ mode: 'supabase' | 'memory' }>('/api/status'),

  login: (usuario: string, contrasena: string) =>
    apiFetch<{ user: UserSession; token: string; mode: 'supabase' | 'memory' }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ usuario, contrasena }),
    }),

  me: () => apiFetch<{ user: UserSession; mode: 'supabase' | 'memory' }>('/api/auth/me'),

  logout: () => apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  // Catálogo
  getCatalogo: () => apiFetch<StationCatalogItem[]>('/api/catalogo'),
  addEstacion: (item: StationCatalogItem) =>
    apiFetch<StationCatalogItem>('/api/catalogo', {
      method: 'POST',
      body: JSON.stringify(item),
    }),
  bulkImportCatalogo: (items: StationCatalogItem[]) =>
    apiFetch<{ ok: boolean; count: number }>('/api/catalogo/bulk', {
      method: 'PUT',
      body: JSON.stringify({ items }),
    }),
  updateEstacion: (origCodigo: string, item: StationCatalogItem) =>
    apiFetch<StationCatalogItem>(`/api/catalogo/${encodeURIComponent(origCodigo)}`, {
      method: 'PATCH',
      body: JSON.stringify(item),
    }),
  deleteEstacion: (codigo: string) =>
    apiFetch<{ ok: boolean }>(`/api/catalogo/${encodeURIComponent(codigo)}`, {
      method: 'DELETE',
    }),

  // Historial (Rutas + Transuiza)
  getHistorial: () => apiFetch<HistorialRecord[]>('/api/historial'),
  saveHistorial: (payload: Record<string, any>) =>
    apiFetch<{ id: number }>('/api/historial', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateHistorial: (table: 'rutas' | 'transuiza', id: number, payload: Record<string, any>) =>
    apiFetch<{ ok: boolean }>(`/api/historial/${table}/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  bulkDeleteHistorial: (targets: Array<{ table: string; id: number }>) =>
    apiFetch<{ ok: boolean }>('/api/historial/bulk-delete', {
      method: 'POST',
      body: JSON.stringify({ targets }),
    }),

  // Seguimientos
  getSeguimientos: () => apiFetch<SeguimientoRecord[]>('/api/seguimientos'),
  saveSeguimiento: (payload: Record<string, any>) =>
    apiFetch<{ id: number }>('/api/seguimientos', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateSeguimiento: (
    table: 'seguimientos_estaciones' | 'acompanamientos' | 'contramuestras',
    id: number,
    payload: Record<string, any>
  ) =>
    apiFetch<{ ok: boolean }>(`/api/seguimientos/${table}/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  bulkDeleteSeguimientos: (targets: Array<{ table: string; id: number }>) =>
    apiFetch<{ ok: boolean }>('/api/seguimientos/bulk-delete', {
      method: 'POST',
      body: JSON.stringify({ targets }),
    }),

  // Usuarios
  getUsuarios: () => apiFetch<AppUser[]>('/api/usuarios'),
  createUsuario: (payload: { nombre_usuario: string; contrasena: string; rol: string }) =>
    apiFetch<{ ok: boolean }>('/api/usuarios', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateUsuario: (
    id: number,
    payload: { nombre_usuario?: string; contrasena?: string; rol?: string }
  ) =>
    apiFetch<{ ok: boolean; unchanged?: boolean; updatedSelfName?: string }>(`/api/usuarios/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteUsuario: (id: number) =>
    apiFetch<{ ok: boolean }>(`/api/usuarios/${id}`, {
      method: 'DELETE',
    }),
};
