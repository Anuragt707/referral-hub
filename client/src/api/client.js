// ============================================================================
// API Client — Axios instance with JWT interceptors
// ============================================================================

import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

// Request interceptor — attach JWT token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('referral_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Response interceptor — handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('referral_token');
      localStorage.removeItem('referral_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;
