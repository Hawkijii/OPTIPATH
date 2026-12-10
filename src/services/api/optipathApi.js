const configuredBaseUrl = import.meta.env?.VITE_API_BASE_URL || '/api';
const pageHostname = typeof window === 'undefined' ? '' : window.location.hostname.toLowerCase();
const localPageHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const configuredApiIsLoopback = /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?(?:\/|$)/i.test(configuredBaseUrl);
// On a phone, localhost is the phone; use the host's same-origin API proxy.
const useLanApiProxy = pageHostname !== ''
  && !localPageHosts.has(pageHostname)
  && (Boolean(import.meta.env?.DEV) || configuredApiIsLoopback);
export const API_BASE_URL = (useLanApiProxy ? '/api' : configuredBaseUrl).replace(/\/+$/, '');

const TOKEN_KEY = 'optipath.accessToken';
const USER_KEY = 'optipath.sessionUser';
const EXPIRY_KEY = 'optipath.expiresAt';

function getSessionStorage() {
  return typeof window !== 'undefined' ? window.sessionStorage : null;
}

export const authStorage = {
  getToken() {
    return getSessionStorage()?.getItem(TOKEN_KEY) ?? null;
  },
  setToken(token) {
    if (token) getSessionStorage()?.setItem(TOKEN_KEY, token);
    else getSessionStorage()?.removeItem(TOKEN_KEY);
  },
  get() {
    return this.getToken();
  },
  getExpiresAt() {
    return getSessionStorage()?.getItem(EXPIRY_KEY) ?? null;
  },
  setExpiresAt(value) {
    const storage = getSessionStorage();
    if (value) storage?.setItem(EXPIRY_KEY, value);
    else storage?.removeItem(EXPIRY_KEY);
  },
  hasValidSession() {
    const token = this.getToken();
    const expiry = this.getExpiresAt();
    if (!token || !expiry) return false;
    const timestamp = Date.parse(expiry);
    if (!Number.isFinite(timestamp) || timestamp <= Date.now()) {
      this.clear();
      return false;
    }
    return true;
  },
  getUser() {
    const raw = getSessionStorage()?.getItem(USER_KEY);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch { return null; }
  },
  setUser(user) {
    if (user) getSessionStorage()?.setItem(USER_KEY, JSON.stringify(user));
    else getSessionStorage()?.removeItem(USER_KEY);
  },
  clear() {
    getSessionStorage()?.removeItem(TOKEN_KEY);
    getSessionStorage()?.removeItem(USER_KEY);
    getSessionStorage()?.removeItem(EXPIRY_KEY);
  },
};

async function request(path, options = {}) {
  const {
    method = 'GET', body, json, headers = {}, signal, responseType = 'json', auth = true, cache,
  } = options;
  const payload = json !== undefined ? json : body;
  const requestHeaders = new Headers(headers);
  requestHeaders.set('Accept', responseType === 'blob' ? '*/*' : 'application/json');

  if (auth) {
    const token = authStorage.getToken();
    if (token) requestHeaders.set('Authorization', `Bearer ${token}`);
  }

  let requestBody;
  if (payload instanceof FormData) {
    requestBody = payload;
    // Let the browser set the multipart boundary.
  } else if (payload !== undefined && payload !== null) {
    requestHeaders.set('Content-Type', 'application/json');
    requestBody = JSON.stringify(payload);
  }

  const requestPath = path.startsWith('/') ? path : `/${path}`;
  const requestUrl = `${API_BASE_URL}${requestPath}`;
  let response;
  try {
    response = await fetch(requestUrl, {
      method, headers: requestHeaders, body: requestBody, signal, cache,
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    const apiOrigin = typeof window === 'undefined' ? API_BASE_URL : new URL(requestUrl, window.location.href).origin;
    throw new Error(`Cannot reach the OptiPath API at ${apiOrigin}. Check that the backend is running and the API URL is correct.`, { cause: error });
  }

  if (!response.ok) {
    if (auth && response.status === 401) {
      authStorage.clear();
      window.dispatchEvent(new CustomEvent('optipath:unauthorized'));
    }
    let detail;
    const contentType = response.headers.get('content-type') || '';
    try {
      if (contentType.toLowerCase().includes('json')) detail = await response.json();
      else detail = { detail: await response.text() };
    } catch {
      // Fall back to the HTTP status when the response body is not readable.
    }
    const validationMessage = detail?.errors && typeof detail.errors === 'object'
      ? Object.entries(detail.errors)
        .flatMap(([field, messages]) => (Array.isArray(messages) ? messages : [messages])
          .filter(Boolean).map((message) => `${field}: ${message}`))
        .join(' ')
      : '';
    const message = detail?.detail || detail?.message || detail?.title || validationMessage
      || `The API request failed (HTTP ${response.status}).`;
    const error = new Error(message);
    error.status = response.status;
    error.code = detail?.code;
    error.details = detail;
    throw error;
  }

  if (response.status === 204) return null;
  if (responseType === 'blob') return response.blob();
  if (response.status === 205) return null;
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('json')) return response.text();
  return response.json();
}

function queryDate(date) {
  return date ? `?date=${encodeURIComponent(date)}` : '';
}

function asEmail(value) {
  return typeof value === 'string' ? value : (value?.email ?? '');
}

export const api = {
  auth: {
    register: (payload) => request('/auth/register', { method: 'POST', body: payload, auth: false }),
    verifyEmailCode: (emailOrPayload, code) => {
      const payload = typeof emailOrPayload === 'object' && emailOrPayload !== null
        ? { email: String(emailOrPayload.email ?? '').trim(), code: String(emailOrPayload.code ?? emailOrPayload.verificationCode ?? '').trim() }
        : { email: String(emailOrPayload ?? '').trim(), code: String(code ?? '').trim() };
      return request('/auth/email-verification/verify-code', { method: 'POST', body: payload, auth: false });
    },
    resendEmailVerification: (email) => request('/auth/email-verification/resend', { method: 'POST', body: { email: asEmail(email) }, auth: false }),
    requestEmailChange: (email) => request('/auth/email-change/request', { method: 'POST', body: { email: asEmail(email) } }),
    verifyEmailChange: (email, code) => request('/auth/email-change/verify', { method: 'POST', body: { email: asEmail(email), code: String(code ?? '').trim() } }),
    async login(payload) {
      const result = await request('/auth/login', { method: 'POST', body: payload, auth: false });
      if (!result?.token) throw new Error('The API did not return an access token.');
      authStorage.setToken(result.token);
      authStorage.setExpiresAt(result.expiration ?? result.expiresAt ?? null);
      authStorage.setUser(result.user ?? null);
      return result;
    },
    me: () => request('/auth/me'),
    async logout() {
      try { await request('/auth/logout', { method: 'POST', body: {} }); }
      finally { authStorage.clear(); }
    },
    forgotPassword: (value) => request('/auth/password/forgot', { method: 'POST', body: { email: asEmail(value) }, auth: false }),
    verifyResetCode: (emailOrPayload, code) => {
      const payload = typeof emailOrPayload === 'object' && emailOrPayload !== null
        ? { email: emailOrPayload.email, code: emailOrPayload.code ?? emailOrPayload.verificationCode }
        : { email: emailOrPayload, code };
      return request('/auth/password/verify-code', { method: 'POST', body: payload, auth: false });
    },
    verifyCode: (emailOrPayload, code) => {
      const payload = typeof emailOrPayload === 'object' && emailOrPayload !== null
        ? { email: emailOrPayload.email, code: emailOrPayload.code ?? emailOrPayload.verificationCode }
        : { email: emailOrPayload, code };
      return request('/auth/password/verify-code', { method: 'POST', body: payload, auth: false });
    },
    resetPassword: (tokenOrPayload, newPassword) => {
      const payload = typeof tokenOrPayload === 'object' && tokenOrPayload !== null
        ? { resetToken: tokenOrPayload.resetToken ?? tokenOrPayload.token, newPassword: tokenOrPayload.newPassword ?? tokenOrPayload.password }
        : { resetToken: tokenOrPayload, newPassword };
      return request('/auth/password/reset', { method: 'POST', body: payload, auth: false });
    },
  },

  profile: {
    get: () => request('/profile'),
    update: (payload) => request('/profile', { method: 'PUT', body: payload }),
    photo: () => request('/profile/photo', { responseType: 'blob', cache: 'no-store' }),
    uploadPhoto: (file) => {
      const form = new FormData();
      form.append('image', file);
      return request('/profile/photo', { method: 'POST', body: form });
    },
    removePhoto: () => request('/profile/photo', { method: 'DELETE' }),
  },

  goals: {
    get: () => request('/goals'),
    update: (payload) => request('/goals', { method: 'PUT', body: payload }),
  },

  meals: {
    list: (date) => request(`/meals${queryDate(date)}`),
    create: (payload) => request('/meals', { method: 'POST', body: payload }),
    update: (id, payload) => request(`/meals/items/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
    remove: (id) => request(`/meals/items/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    scan: (file, source = 'Upload', { signal, aiConsent = false } = {}) => {
      if (!(file instanceof File)) throw new TypeError('Choose an image file before starting the scan.');
      if (aiConsent !== true) throw new Error('Please review and accept the food-image analysis notice before scanning.');
      const form = new FormData();
      form.append('image', file);
      form.append('source', source === 'Camera' ? 'Camera' : 'Upload');
      form.append('aiConsent', String(aiConsent));
      return request('/meals/scan', { method: 'POST', body: form, signal });
    },
  },

  nutrition: {
    searchFoods: (query, { signal } = {}) => request(`/nutrition/foods/search?q=${encodeURIComponent(query)}`, { signal }),
    lookupBarcode: (barcode, { signal } = {}) => request(`/nutrition/barcodes/${encodeURIComponent(barcode)}`, { signal }),
    // RapidAPI food-nutrition-information proxy — key stays on the backend
    searchRapidFoods: (query, pageSize = 8, { signal } = {}) =>
      request('/nutrition/foods/search-rapid', { method: 'POST', json: { query, pageSize }, signal }),
    getRapidFoodDetail: (fdcId, { signal } = {}) =>
      request(`/nutrition/foods/rapid/${encodeURIComponent(fdcId)}`, { signal }),
  },

  activity: {
    list: (date) => request(`/activity${queryDate(date)}`),
    create: (payload) => request('/activity', { method: 'POST', body: payload }),
    update: (id, payload) => request(`/activity/${encodeURIComponent(id)}`, { method: 'PUT', body: payload }),
    delete: (id) => request(`/activity/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  },

  wellness: {
    get: (date) => request(`/wellness${queryDate(date)}`),
    update: (payload) => request('/wellness', { method: 'PUT', body: payload }),
  },

  notifications: {
    list: (timeZone) => request(`/notifications${timeZone ? `?timeZone=${encodeURIComponent(timeZone)}` : ''}`),
    markRead: (id) => request(`/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH', body: {} }),
    dismiss: (id) => request(`/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  },

  preferences: {
    get: () => request('/preferences'),
    update: (payload) => request('/preferences', { method: 'PUT', body: payload }),
  },

  progress: {
    get: (range = 'week', timeZone) => request(`/progress?range=${encodeURIComponent(range)}${timeZone ? `&timeZone=${encodeURIComponent(timeZone)}` : ''}`),
  },

  privacy: {
    exportData: () => request('/privacy/data-export', { responseType: 'blob' }),
    export: () => request('/privacy/data-export', { responseType: 'blob' }),
    deleteAccount: (payload) => request('/privacy/delete-account', { method: 'POST', body: payload }),
  },

  system: {
    health: () => request('/health', { auth: false }),
  },
};

export default api;
