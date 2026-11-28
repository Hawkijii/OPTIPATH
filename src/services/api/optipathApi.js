/**
 * Central OptiPath HTTP client.
 * The React app communicates only with the ASP.NET Core API. Nutrition provider
 * credentials stay on the server; this browser client never calls USDA/Gemini directly.
 */
const API_BASE_URL = String(import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '');
const REQUEST_TIMEOUT_MS = Number(import.meta.env.VITE_API_TIMEOUT_MS || 20000);

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'API_ERROR', errors = null, details = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors;
    this.details = details;
  }
}

function safeSessionStorage() {
  try { return window.sessionStorage; } catch { return null; }
}

export const authStorage = {
  get: () => safeSessionStorage()?.getItem('opti_access_token') || null,
  getExpiresAt: () => safeSessionStorage()?.getItem('opti_access_token_expires_at') || null,
  set: (token, expiresAt) => {
    const store = safeSessionStorage();
    if (!store) throw new ApiError('Session storage is unavailable. Enable browser storage to sign in.', { code: 'STORAGE_UNAVAILABLE' });
    store.setItem('opti_access_token', token);
    if (expiresAt) store.setItem('opti_access_token_expires_at', expiresAt);
    else store.removeItem('opti_access_token_expires_at');
  },
  clear: () => {
    const store = safeSessionStorage();
    store?.removeItem('opti_access_token');
    store?.removeItem('opti_access_token_expires_at');
  },
  hasValidSession: () => {
    const token = authStorage.get();
    if (!token) return false;
    const expiresAt = authStorage.getExpiresAt();
    if (expiresAt && Date.parse(expiresAt) <= Date.now()) {
      authStorage.clear();
      return false;
    }
    return true;
  },
};

function decodeJwtPayload(token) {
  try {
    const encoded = token.split('.')[1];
    if (!encoded) return {};
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(encoded.length / 4) * 4, '=');
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return {};
  }
}

function normalizeRole(user = {}, payload = {}, claims = {}) {
  const role = user.role
    ?? user.roleName
    ?? payload.role
    ?? claims.role
    ?? claims['http://schemas.microsoft.com/ws/2008/06/identity/claims/role']
    ?? '';
  return Array.isArray(role) ? (role[0] ?? '') : role;
}

function normalizeExpiration(value, claims = {}) {
  const claimExpiry = Number(claims.exp);
  if (value !== undefined && value !== null && value !== '') {
    if (typeof value === 'number' || /^\d+(\.\d+)?$/.test(String(value))) {
      const numeric = Number(value);
      const timestamp = numeric > 1e12 ? numeric : numeric > 1e9 ? numeric * 1000 : Date.now() + numeric * 1000;
      if (Number.isFinite(timestamp) && timestamp > Date.now()) return new Date(timestamp).toISOString();
    } else {
      const parsed = Date.parse(value);
      if (Number.isFinite(parsed) && parsed > Date.now()) return new Date(parsed).toISOString();
    }
  }
  return Number.isFinite(claimExpiry) && claimExpiry > 0
    ? new Date(claimExpiry * 1000).toISOString()
    : null;
}

function normalizeIdentity(response = {}, fallback = {}) {
  const user = response?.user ?? response?.data?.user ?? response?.data ?? response ?? {};
  const claims = user?.claims ?? user;
  const firstName = user.firstName ?? user.givenName ?? user['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/givenname'] ?? claims.given_name ?? fallback.firstName ?? '';
  const lastName = user.lastName ?? user.surname ?? user['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/surname'] ?? claims.family_name ?? fallback.lastName ?? '';
  return {
    id: user.id ?? user.userId ?? user['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier'] ?? claims.sub ?? fallback.id ?? '',
    firstName,
    lastName,
    fullName: user.fullName ?? user.name ?? user['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name'] ?? claims.name ?? ([firstName, lastName].filter(Boolean).join(' ') || fallback.fullName || ''),
    email: user.email ?? user['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress'] ?? claims.email ?? fallback.email ?? '',
    role: normalizeRole(user, response, claims) || fallback.role || '',
  };
}

/**
 * Teacher's video demonstrates a JWT response with token, message, expiration,
 * and role. Some implementations nest identity under `user`; others return
 * claims as top-level fields. Accept both while keeping one frontend shape.
 */
function normalizeAuthResponse(payload) {
  const token = payload?.token ?? payload?.accessToken ?? payload?.jwtToken;
  if (!token || typeof token !== 'string') {
    throw new ApiError('Login did not return a JWT token. Check the backend AuthResponseDto.', { code: 'AUTH_TOKEN_MISSING' });
  }

  const claims = decodeJwtPayload(token);
  const user = payload.user ?? payload.data?.user ?? payload.data ?? payload;
  const expiration = normalizeExpiration(
    payload.expiresAt ?? payload.expiration ?? payload.expiresOn ?? payload.expirationDate,
    claims,
  );

  if (!expiration) {
    throw new ApiError('Login returned a token without a readable expiry. Return an ISO expiration field or include the JWT exp claim.', { code: 'AUTH_EXPIRATION_MISSING' });
  }

  const identity = normalizeIdentity({ ...payload, user: user }, {
    id: payload.userId ?? claims.sub ?? claims.nameid ?? '',
    firstName: payload.firstName ?? claims.given_name ?? '',
    lastName: payload.lastName ?? claims.family_name ?? '',
    email: payload.email ?? claims.email ?? '',
    role: normalizeRole(user, payload, claims),
  });

  authStorage.set(token, expiration);
  return {
    message: payload.message ?? 'Signed in successfully.',
    tokenType: payload.tokenType ?? 'Bearer',
    expiresAt: expiration,
    user: identity,
  };
}

function readErrorMessage(payload, status) {
  if (payload?.message) return payload.message;
  if (payload?.detail) return payload.detail;
  if (payload?.title) return payload.title;
  if (payload?.errors && typeof payload.errors === 'object') return Object.values(payload.errors).flat().filter(Boolean).join(' ');
  if (status === 400) return 'Some information is missing or invalid. Review the form and try again.';
  if (status === 401) return 'Your session is invalid or has expired. Please sign in again.';
  if (status === 403) return 'You do not have permission to perform this action.';
  if (status === 404) return 'The requested OptiPath resource was not found.';
  if (status === 409) return 'This action conflicts with the current account data.';
  if (status === 422) return 'Please review the information and try again.';
  if (status === 429) return 'Too many requests. Please wait a moment before trying again.';
  return status ? `The server could not complete the request (${status}).` : 'The OptiPath API could not be reached.';
}

async function request(path, options = {}) {
  if (!API_BASE_URL) throw new ApiError('API URL is not configured. Copy .env.example to .env.local and set VITE_API_BASE_URL.', { code: 'API_NOT_CONFIGURED' });

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const externalSignal = options.signal;
  const abortFromExternal = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) abortFromExternal();
    else externalSignal.addEventListener('abort', abortFromExternal, { once: true });
  }

  const token = authStorage.get();
  const headers = new Headers(options.headers || {});
  const isFormData = options.body instanceof FormData;
  if (!isFormData && options.body !== undefined && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  headers.set('Accept', 'application/json');
  if (token && options.auth !== false) headers.set('Authorization', `Bearer ${token}`);

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      credentials: 'omit',
      signal: controller.signal,
    });

    if (response.status === 401 && options.auth !== false && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
      authStorage.clear();
      window.dispatchEvent(new CustomEvent('optipath:unauthorized'));
    }
    if (response.status === 204) return null;

    const contentType = response.headers.get('content-type') || '';
    const payload = contentType.includes('json')
      ? await response.json().catch(() => null)
      : await response.text().catch(() => '');

    if (!response.ok) throw new ApiError(readErrorMessage(payload, response.status), {
      status: response.status,
      code: payload?.code || 'HTTP_ERROR',
      errors: payload?.errors || null,
      details: payload,
    });
    return payload;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error?.name === 'AbortError') throw new ApiError('The request timed out. Check your connection and try again.', { code: 'TIMEOUT' });
    throw new ApiError('Unable to connect to the OptiPath API. Check that ASP.NET Core is running and CORS allows this frontend origin.', { code: 'NETWORK_ERROR' });
  } finally {
    window.clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', abortFromExternal);
  }
}

const json = (method, payload) => ({ method, body: JSON.stringify(payload) });
const listFrom = (data) => Array.isArray(data) ? data : (data?.items ?? data?.data ?? []);

export const api = {
  baseUrl: API_BASE_URL,
  system: { health: () => request('/health', { auth: false }) },
  auth: {
    login: async (payload) => {
      const session = normalizeAuthResponse(await request('/auth/login', { ...json('POST', payload), auth: false }));
      try {
        // The class lesson uses /auth/me after issuing the token to resolve user claims.
        const identityResponse = await request('/auth/me');
        return { ...session, user: normalizeIdentity(identityResponse, session.user) };
      } catch (error) {
        authStorage.clear();
        throw error;
      }
    },
    register: (payload) => request('/auth/register', { ...json('POST', payload), auth: false }),
    me: async () => {
      const result = await request('/auth/me');
      return normalizeIdentity(result);
    },
    logout: async () => {
      try { await request('/auth/logout', { ...json('POST', {}), }); }
      catch (error) { if (![404, 405].includes(error.status)) throw error; }
      finally { authStorage.clear(); }
    },
    forgotPassword: (email) => request('/auth/password/forgot', { ...json('POST', { email }), auth: false }),
    verifyResetCode: (payload) => request('/auth/password/verify-code', { ...json('POST', payload), auth: false }),
    resetPassword: (payload) => request('/auth/password/reset', { ...json('POST', payload), auth: false }),
  },
  profile: { get: () => request('/profile'), update: (payload) => request('/profile', json('PUT', payload)) },
  goals: { get: () => request('/goals'), update: (payload) => request('/goals', json('PUT', payload)) },
  meals: {
    list: async (date, { signal } = {}) => listFrom(await request(`/meals?date=${encodeURIComponent(date)}`, { signal })),
    create: (payload) => request('/meals', json('POST', payload)),
    update: (id, payload) => request(`/meals/items/${encodeURIComponent(id)}`, json('PUT', payload)),
    remove: (id) => request(`/meals/items/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    scan: (file, { signal } = {}) => {
      const form = new FormData();
      form.append('image', file);
      return request('/meals/scan', { method: 'POST', body: form, signal });
    },
  },
  nutrition: {
    searchFoods: (query, { signal } = {}) => request(`/nutrition/foods/search?q=${encodeURIComponent(query)}`, { signal }),
    lookupBarcode: (barcode, { signal } = {}) => request(`/nutrition/barcodes/${encodeURIComponent(barcode)}`, { signal }),
  },
  activity: {
    list: async (date) => listFrom(await request(`/activity?date=${encodeURIComponent(date)}`)),
    create: (payload) => request('/activity', json('POST', payload)),
  },
  notifications: {
    list: async () => listFrom(await request('/notifications')),
    markRead: (id) => request(`/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' }),
  },
  preferences: { get: () => request('/preferences'), update: (payload) => request('/preferences', json('PUT', payload)) },
  progress: (range = 'week') => request(`/progress?range=${encodeURIComponent(range)}`),
  feedback: (payload) => request('/feedback', json('POST', payload)),
  privacy: { requestDeletion: (payload = {}) => request('/privacy/data-deletion-requests', json('POST', payload)) },
  reports: {
    nutrition: () => request('/reports/nutrition'),
    exportDiary: async (query = '') => {
      if (!API_BASE_URL) throw new ApiError('API URL is not configured.', { code: 'API_NOT_CONFIGURED' });
      const token = authStorage.get();
      const response = await fetch(`${API_BASE_URL}/reports/nutrition/export${query}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}, credentials: 'omit',
      });
      if (!response.ok) throw new ApiError(`Export failed (${response.status}).`, { status: response.status });
      return response.blob();
    },
  },
};
