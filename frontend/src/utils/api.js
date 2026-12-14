const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

// Short in-memory GET cache + in-flight request deduplication (prevents duplicate calls & speeds up tab switching)
const CACHE_TTL_MS = 20000;
const getResponseCache = new Map();
const inflightGetMap = new Map();
let lastWarmupAt = 0;

export function clearApiCache() {
  getResponseCache.clear();
  inflightGetMap.clear();
}

/**
 * Non-blocking backend wake-up call so Render free tier starts booting immediately.
 */
export function warmupBackend() {
  const now = Date.now();
  if (now - lastWarmupAt < 10 * 60 * 1000) return;
  lastWarmupAt = now;
  fetch(`${API_URL}/api/health`).catch(() => {});
}

/**
 * Returns an optimized Cloudinary delivery URL (auto format, auto quality, width limit)
 * for thumbnails and detail views while leaving non-Cloudinary URLs untouched.
 */
export function getOptimizedImageUrl(url, { width = 800, quality = 'auto' } = {}) {
  if (!url || typeof url !== 'string') return url;
  if (!url.includes('res.cloudinary.com') || !url.includes('/upload/')) return url;
  const [prefix, rest] = url.split('/upload/');
  if (!rest || rest.startsWith('w_') || rest.startsWith('f_') || rest.startsWith('q_')) {
    return url;
  }
  return `${prefix}/upload/w_${width},c_limit,q_${quality},f_auto/${rest}`;
}

/**
 * Helper to call the SafeHood Express API.
 * - Automatically attaches the saved JWT token.
 * - Deduplicates identical concurrent GET calls and caches safe GET responses for 20s.
 * - Invalidates cached GET responses after any write (POST/PATCH/PUT/DELETE).
 */
export async function apiRequest(endpoint, options = {}) {
  const { bypassCache = false, ...fetchOptions } = options;
  const method = (fetchOptions.method || 'GET').toUpperCase();
  const token = localStorage.getItem('safehood_token');
  const cacheKey = `${token || 'anon'}::${endpoint}`;

  if (method === 'GET' && !bypassCache) {
    const cached = getResponseCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
    if (inflightGetMap.has(cacheKey)) {
      return inflightGetMap.get(cacheKey);
    }
  }

  const headers = { ...(fetchOptions.headers || {}) };
  const isFormData = fetchOptions.body instanceof FormData;

  if (!isFormData && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const requestPromise = (async () => {
    let response;
    try {
      response = await fetch(`${API_URL}${endpoint}`, {
        ...fetchOptions,
        method,
        headers,
      });
    } catch {
      throw new Error(
        'Cannot reach SafeHood server right now (it may be waking up). Please wait a few seconds and click Retry.'
      );
    }

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.message || 'Something went wrong. Please try again.');
    }

    if (method === 'GET') {
      getResponseCache.set(cacheKey, {
        data,
        expiresAt: Date.now() + CACHE_TTL_MS,
      });
    } else {
      // Any mutation clears cached GET data so dashboards/lists reflect updates immediately
      getResponseCache.clear();
    }

    return data;
  })();

  if (method === 'GET' && !bypassCache) {
    inflightGetMap.set(cacheKey, requestPromise);
    try {
      return await requestPromise;
    } finally {
      inflightGetMap.delete(cacheKey);
    }
  }

  return requestPromise;
}

/**
 * Helper to build URL query string from non-empty filter keys.
 */
export function buildQueryString(filters) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      params.set(key, String(value).trim());
    }
  });
  const str = params.toString();
  return str ? `?${str}` : '';
}
