const BASE = '/api';

// The token lives in localStorage. Trade-off worth knowing: this is
// readable by any JavaScript on the page, so it is vulnerable to XSS.
// An httpOnly cookie would not be, but then the API needs CSRF protection
// and cookie/CORS configuration. For an internal tool this is the simpler
// side of the trade.
export function getToken() {
  return localStorage.getItem('token');
}

export function saveSession(token, user) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}

export function loadUser() {
  const raw = localStorage.getItem('user');
  return raw ? JSON.parse(raw) : null;
}

export function clearSession() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

async function request(path, options = {}) {
  const token = getToken();

  const res = await fetch(BASE + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  // One place handles the expired token, instead of every screen
  // checking for it.
  if (res.status === 401 && token) {
    clearSession();
    window.location.href = '/login';
    throw new Error('Your session expired. Please log in again.');
  }

  const data = await res.json().catch(() => ({}));

  // The API always answers { error: "..." } on failure, so the message
  // the user sees is the one the server actually gave.
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);

  return data;
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body: JSON.stringify(body) }),
  patch: (path, body) => request(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: (path) => request(path, { method: 'DELETE' }),
};
