import axios from 'axios';

// Storage keys
const ACCESS_TOKEN_KEY = 'bd_access_token';
const REFRESH_TOKEN_KEY = 'bd_refresh_token';
const USER_KEY = 'bd_user';

// Create base Axios instance
const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '',
  withCredentials: true, // Enables HTTP-Only cookies across web requests
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

// Refresh token concurrency control
let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

/**
 * Request Interceptor:
 * Injects Bearer token if available in storage (crucial for Capacitor / mobile)
 * Attaches active role context for backend RBAC parity enforcement
 */
axiosInstance.interceptors.request.use(
  (config) => {
    if (config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }

    const token = localStorage.getItem(ACCESS_TOKEN_KEY);
    if (token && token !== 'undefined' && token !== 'null' && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    const activeRole = localStorage.getItem('bd_active_role');
    if (activeRole) {
      config.headers['X-Active-Role'] = activeRole;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

/**
 * Response Interceptor:
 * Handles 401 errors, auto-refreshes access token, and retries failed requests.
 */
axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // If no response (network error) or request already retried, reject immediately
    if (!error.response || originalRequest._retry) {
      return Promise.reject(error);
    }

    const status = error.response.status;
    const isAuthEndpoint =
      originalRequest.url?.includes('/api/auth/login') ||
      originalRequest.url?.includes('/api/auth/refresh-token') ||
      originalRequest.url?.includes('/api/auth/verify-otp') ||
      originalRequest.url?.includes('/api/auth/google');

    // Handle 403 Forbidden - Banned User detection across any active API call
    if (
      status === 403 &&
      (error.response.data?.code === 'ACCOUNT_BANNED' ||
        error.response.data?.message?.toLowerCase().includes('banned') ||
        error.response.data?.message?.toLowerCase().includes('deactivated'))
    ) {
      localStorage.removeItem(ACCESS_TOKEN_KEY);
      localStorage.removeItem(REFRESH_TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      localStorage.removeItem('bd_active_role');

      const bannedMessage =
        error.response.data?.message ||
        "You're banned. Contact the customer support to get unbanned.";

      window.dispatchEvent(
        new CustomEvent('bd:user_banned', {
          detail: { message: bannedMessage },
        })
      );
      return Promise.reject(error);
    }

    // Handle 401 Unauthorized (Expired or invalid token)
    if (status === 401 && !isAuthEndpoint) {
      if (isRefreshing) {
        // Queue parallel requests while refresh is in progress
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((newToken) => {
            if (newToken) {
              originalRequest.headers.Authorization = `Bearer ${newToken}`;
            }
            return axiosInstance(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const storedRefreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);

        // Request new tokens (server checks cookie bd_refresh_token or body refreshToken)
        const refreshResponse = await axios.post(
          '/api/auth/refresh-token',
          { refreshToken: storedRefreshToken },
          {
            withCredentials: true,
            headers: { 'Content-Type': 'application/json' },
          }
        );

        const responseData = refreshResponse.data?.data || refreshResponse.data;
        const newAccessToken = responseData?.accessToken;
        const newRefreshToken = responseData?.refreshToken;
        const user = responseData?.user;

        if (newAccessToken) {
          localStorage.setItem(ACCESS_TOKEN_KEY, newAccessToken);
        }
        if (newRefreshToken) {
          localStorage.setItem(REFRESH_TOKEN_KEY, newRefreshToken);
        }
        if (user) {
          localStorage.setItem(USER_KEY, JSON.stringify(user));
        }

        processQueue(null, newAccessToken);

        if (newAccessToken) {
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        }

        return axiosInstance(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        // Clear auth state on total refresh failure
        localStorage.removeItem(ACCESS_TOKEN_KEY);
        localStorage.removeItem(REFRESH_TOKEN_KEY);
        localStorage.removeItem(USER_KEY);

        // Dispatch global auth event so contexts can react
        window.dispatchEvent(new CustomEvent('bd:auth_session_expired'));

        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

/**
 * ApiClient Wrapper with standard HTTP methods & token utilities
 */
export const apiClient = {
  instance: axiosInstance,

  get(url, config = {}) {
    return axiosInstance.get(url, config);
  },

  post(url, data = {}, config = {}) {
    return axiosInstance.post(url, data, config);
  },

  put(url, data = {}, config = {}) {
    return axiosInstance.put(url, data, config);
  },

  patch(url, data = {}, config = {}) {
    return axiosInstance.patch(url, data, config);
  },

  delete(url, config = {}) {
    return axiosInstance.delete(url, config);
  },

  // Token & Storage Management Helpers
  setTokens({ accessToken, refreshToken, user }) {
    if (accessToken && accessToken !== 'undefined') localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    if (refreshToken && refreshToken !== 'undefined') localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    if (user && user !== 'undefined') localStorage.setItem(USER_KEY, JSON.stringify(user));
  },

  clearTokens() {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },

  getAccessToken() {
    const token = localStorage.getItem(ACCESS_TOKEN_KEY);
    return token && token !== 'undefined' && token !== 'null' ? token : null;
  },

  getRefreshToken() {
    const token = localStorage.getItem(REFRESH_TOKEN_KEY);
    return token && token !== 'undefined' && token !== 'null' ? token : null;
  },

  getUser() {
    try {
      const saved = localStorage.getItem(USER_KEY);
      if (!saved || saved === 'undefined' || saved === 'null') return null;
      return JSON.parse(saved);
    } catch {
      return null;
    }
  },
};

export default apiClient;
