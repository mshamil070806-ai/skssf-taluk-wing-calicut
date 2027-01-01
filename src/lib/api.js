const TOKEN_KEY = 'ac_auth_token';
const VOTER_KEY = 'ac_voter_id';
const API_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const BASE_URL = import.meta.env.BASE_URL || '/';

export function apiUrl(path = '') {
  const raw = String(path || '');
  if (!raw || /^https?:\/\//i.test(raw)) return raw;
  const normalized = raw.startsWith('/') ? raw : `/${raw}`;
  return API_BASE ? `${API_BASE}${normalized}` : normalized;
}

export function appUrl(path = '') {
  const raw = String(path || '');
  if (!raw) return BASE_URL;
  if (/^(https?:)?\/\//i.test(raw)) return raw;
  const cleanBase = BASE_URL.endsWith('/') ? BASE_URL : `${BASE_URL}/`;
  const normalized = raw.startsWith('/') ? raw : `/${raw}`;
  if (cleanBase !== '/' && (normalized === cleanBase.slice(0, -1) || normalized.startsWith(cleanBase))) {
    return normalized;
  }
  return `${cleanBase}${normalized.slice(1)}`;
}

export function assetUrl(url = '') {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
  if (raw.startsWith('/uploads/') || raw.startsWith('uploads/')) {
    return apiUrl(raw);
  }
  return appUrl(raw);
}

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getVoterId() {
  try {
    let id = localStorage.getItem(VOTER_KEY);
    if (!id) {
      id = `voter-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(VOTER_KEY, id);
    }
    return id;
  } catch {
    return '';
  }
}

export async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const voterId = getVoterId();
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(voterId ? { 'x-voter-id': voterId } : {}),
    ...(options.headers || {}),
  };

  let res;
  try {
    res = await fetch(apiUrl(path), {
      ...options,
      headers,
      credentials: 'include',
      body: isFormData
        ? options.body
        : options.body !== undefined && typeof options.body !== 'string'
          ? JSON.stringify(options.body)
          : options.body,
    });
  } catch (networkErr) {
    if (networkErr instanceof TypeError) {
      throw new Error(
        'Cannot reach the server. Check your connection or backend server status and try again.'
      );
    }
    throw networkErr;
  }

  if (res.status === 204) return null;

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const fallbackError = !contentType.includes('application/json') && res.status === 404
      ? 'API endpoint is unavailable on this host. Open the live backend deployment or configure VITE_API_URL.'
      : `Request failed (${res.status})`;
    const err = new Error((data && data.error) || fallbackError);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

export async function downloadFile(url, fallbackName) {
  const token = getStoredToken();
  let res;
  try {
    res = await fetch(apiUrl(url), {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch (networkErr) {
    if (networkErr instanceof TypeError) {
      throw new Error(
        'Cannot reach the server. Check your connection or backend server status and try again.'
      );
    }
    throw networkErr;
  }
  if (!res.ok) {
    let msg = 'Could not generate the requested export file.';
    try {
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const body = await res.json();
        if (body?.error) msg = body.error;
      }
    } catch {
      // keep fallback message
    }
    throw new Error(msg);
  }
  const blob = await res.blob();
  const link = document.createElement('a');
  const objUrl = URL.createObjectURL(blob);
  link.href = objUrl;
  link.download = fallbackName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
}
