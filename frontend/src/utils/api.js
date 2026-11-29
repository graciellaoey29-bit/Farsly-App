/**
 * Centralized API client for Farsly frontend.
 * All backend requests go through this module to avoid hardcoded URLs.
 */

const DEFAULT_PROD_API = 'https://farsly-api.kotaawan.net';
const API_BASE = (import.meta.env.VITE_API_URL || DEFAULT_PROD_API).trim().replace(/\/+$/, '');

/**
 * Get the stored JWT token.
 */
function getToken() {
  try {
    const stored = localStorage.getItem('farsly_token');
    return stored || null;
  } catch {
    return null;
  }
}

/**
 * Store the JWT token.
 */
export function setToken(token) {
  if (token) {
    localStorage.setItem('farsly_token', token);
  } else {
    localStorage.removeItem('farsly_token');
  }
}

/**
 * Core fetch wrapper with auth headers and error handling.
 * @param {string} endpoint  e.g. '/api/auth/login'
 * @param {object} options   fetch options override
 * @returns {Promise<any>}   parsed JSON body
 */
async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;

  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  const token = getToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let res;
  try {
    res = await fetch(url, {
      ...options,
      headers,
    });
  } catch (networkErr) {
    console.error(`[Farsly Web API] Network failure: ${options.method || 'GET'} ${url}`, networkErr);
    const error = new Error(
      `Unable to reach API at ${API_BASE}. Please check your connection or server CORS settings.`
    );
    error.status = 0;
    error.url = url;
    throw error;
  }

  // Parse JSON body (handle empty responses)
  let data;
  const contentType = res.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    data = await res.json();
  } else {
    data = {};
  }

  if (!res.ok) {
    const message = data.error || `Request failed with status ${res.status}`;
    console.error(`[Farsly Web API] HTTP ${res.status}: ${options.method || 'GET'} ${url} - ${message}`);
    const error = new Error(message);
    error.status = res.status;
    error.url = url;
    error.data = data;
    throw error;
  }

  return data;
}

/* ──────────────────────────────────────────
   Auth API
   ────────────────────────────────────────── */

export async function apiLogin(email, password) {
  const data = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  if (data.token) {
    setToken(data.token);
  }
  return data;
}

export async function apiRegister(name, email, password, role = 'customer') {
  const data = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password, role }),
  });
  if (data.token) {
    setToken(data.token);
  }
  return data;
}

export async function apiGetMe() {
  return request('/api/auth/me');
}

export function apiLogout() {
  setToken(null);
}

/* ──────────────────────────────────────────
   Menu API
   ────────────────────────────────────────── */

export async function apiGetMenu() {
  return request('/api/menu');
}

export async function apiGetMenuItem(id) {
  return request(`/api/menu/${id}`);
}

export async function apiCreateMenuItem(itemData) {
  return request('/api/menu', {
    method: 'POST',
    body: JSON.stringify(itemData),
  });
}

export async function apiUpdateMenuItem(id, itemData) {
  return request(`/api/menu/${id}`, {
    method: 'PUT',
    body: JSON.stringify(itemData),
  });
}

export async function apiDeleteMenuItem(id) {
  return request(`/api/menu/${id}`, {
    method: 'DELETE',
  });
}

/* ──────────────────────────────────────────
   Orders API
   ────────────────────────────────────────── */

export async function apiGetOrders() {
  return request('/api/orders');
}

export async function apiGetOrder(id) {
  return request(`/api/orders/${id}`);
}

export async function apiCreateOrder(orderData) {
  return request('/api/orders', {
    method: 'POST',
    body: JSON.stringify(orderData),
  });
}

export async function apiValidatePromo(promoCode, subtotal) {
  return request('/api/orders/validate-promo', {
    method: 'POST',
    body: JSON.stringify({ promoCode, subtotal }),
  });
}

/* ──────────────────────────────────────────
   Farrel AI Meal Assistant
   ────────────────────────────────────────── */

export async function apiAskFarrel(payload) {
  return request('/api/ai/farrel', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function apiUpdateOrderStatus(orderId, status) {
  return request(`/api/orders/${orderId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

/* ──────────────────────────────────────────
   Membership (Farsly Club) API
   ────────────────────────────────────────── */

export async function apiGetMembershipPlans() {
  return request('/api/membership/plans');
}

export async function apiGetMembership() {
  return request('/api/membership');
}

export async function apiEnrollMembership(tier) {
  return request('/api/membership/enroll', {
    method: 'POST',
    body: JSON.stringify(tier ? { tier } : {}),
  });
}

export async function apiUpgradeMembership(tier) {
  return request('/api/membership/upgrade', {
    method: 'POST',
    body: JSON.stringify({ tier }),
  });
}

export async function apiRenewMembership() {
  return request('/api/membership/renew', {
    method: 'POST',
  });
}

export async function apiRedeemVoucher(voucherCode) {
  return request('/api/membership/redeem', {
    method: 'POST',
    body: JSON.stringify({ voucherCode }),
  });
}

/* ──────────────────────────────────────────
   Health check
   ────────────────────────────────────────── */

export async function apiHealthCheck() {
  return request('/api/health');
}
