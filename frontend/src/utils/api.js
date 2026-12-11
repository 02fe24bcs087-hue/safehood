const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

/**
 * Helper to make API requests to our Express backend.
 * Automatically attaches the saved login token (if present).
 */
export async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem('safehood_token');

  const headers = {
    ...(options.headers || {}),
  };

  // Only set JSON Content-Type when body is not FormData (used later for photos)
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message || `Request failed (${response.status}). Check that the backend server is running.`
    );
  }

  return data;
}

/**
 * Converts a filter object { search, status, category, priority } into "?search=..."
 */
export function buildQueryString(filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value && String(value).trim()) {
      params.set(key, String(value).trim());
    }
  });
  const str = params.toString();
  return str ? `?${str}` : '';
}
