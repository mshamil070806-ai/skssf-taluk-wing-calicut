const TOKEN_KEY = 'ac_auth_token';
const VOTER_KEY = 'ac_voter_id';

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
    res = await fetch(path, {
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
        'Cannot reach the server. Make sure the backend is running (run "npm run dev" or "npm start") and try again.'
      );
    }
    throw networkErr;
  }

  if (res.status === 204) return null;

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const err = new Error((data && data.error) || `Request failed (${res.status})`);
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
    res = await fetch(url, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch (networkErr) {
    if (networkErr instanceof TypeError) {
      throw new Error(
        'Cannot reach the server. Make sure the backend is running (run "npm run dev" or "npm start") and try again.'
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
