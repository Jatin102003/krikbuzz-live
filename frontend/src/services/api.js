import axios from 'axios';
import { getStoredToken } from '../utils/storage';

const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export const apiClient = axios.create({
  baseURL: API_BASE_URL || undefined,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(
  (config) => {
    const token = getStoredToken();
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const requestUrl = String(error?.config?.url || '');
    const isAuthAttempt =
      requestUrl.includes('/api/auth/login') || requestUrl.includes('/api/auth/signup');

    if (status === 401 && !isAuthAttempt && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('krikbuzz:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export function extractApiError(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  if (axios.isCancel(error) || error?.name === 'CanceledError' || error?.code === 'ERR_CANCELED') {
    return null;
  }

  const response = error.response;
  if (!response) {
    if (error.code === 'ECONNABORTED') {
      return 'Request timed out. Please check your connection and try again.';
    }
    return 'Unable to reach the Krikbuzz Live server. Please verify the backend is running and VITE_API_URL is configured.';
  }

  const data = response.data;
  const serverMessage =
    (typeof data === 'string' && data.trim()) ||
    data?.message ||
    data?.error ||
    data?.reason ||
    (Array.isArray(data?.errors) ? data.errors.map((e) => e.msg || e.message || e).join(' ') : null);

  if (serverMessage) return String(serverMessage);

  switch (response.status) {
    case 400:
      return 'Invalid request. Please check your input and try again.';
    case 401:
      return 'Authentication required. Please log in again.';
    case 403:
      return 'You do not have permission to perform this action.';
    case 404:
      return 'Requested resource was not found on the server.';
    case 422:
      return 'Submission was rejected by validation or moderation.';
    case 429:
      return 'Too many requests. Please wait a moment and try again.';
    default:
      if (response.status >= 500) {
        return 'Server error occurred. Please try again shortly.';
      }
      return fallback;
  }
}

export function getApiBaseUrl() {
  return API_BASE_URL;
}
