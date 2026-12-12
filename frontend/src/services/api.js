import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost:5000/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('afa_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !window.location.pathname.startsWith('/login')) {
      localStorage.removeItem('afa_token');
      localStorage.removeItem('afa_user');
      window.dispatchEvent(new Event('afa:unauthorized'));
    }
    return Promise.reject(error);
  }
);

export const getErrorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
  if (!error?.response) {
    return `Cannot reach the backend server at ${API_BASE_URL}. Please ensure the backend server is running and backend/.env is configured.`;
  }
  if (error?.response?.data?.errors?.length) {
    return error.response.data.errors.join(' ');
  }
  return error?.response?.data?.message || error?.message || fallback;
};

export const healthApi = {
  check: () => api.get('/health').then((r) => r.data.data),
};

export const authApi = {
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data.data),
  me: () => api.get('/auth/me').then((r) => r.data.data),
  updateProfile: (payload) => api.put('/auth/profile', payload).then((r) => r.data),
};

export const dashboardApi = {
  getStats: () => api.get('/dashboard/stats').then((r) => r.data.data),
  getSentiment: () => api.get('/dashboard/sentiment').then((r) => r.data.data),
  getTrends: () => api.get('/dashboard/trends').then((r) => r.data.data),
};

export const feedbackApi = {
  list: (params) => api.get('/feedback', { params }).then((r) => r.data.data),
  getById: (id) => api.get(`/feedback/${id}`).then((r) => r.data.data),
  create: (payload) => api.post('/feedback', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/feedback/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/feedback/${id}`).then((r) => r.data),
};

export const aiApi = {
  analyzeFeedback: (feedbackId) => api.post(`/ai/analyze/${feedbackId}`).then((r) => r.data),
  summarize: (payload) => api.post('/ai/summarize', payload).then((r) => r.data),
  semanticSearch: (payload) => api.post('/ai/search', payload).then((r) => r.data.data),
  syncVectors: () => api.post('/ai/sync-vectors').then((r) => r.data),
  getInsights: (params) => api.get('/ai/insights', { params }).then((r) => r.data.data),
};

export const productsApi = {
  list: (params) => api.get('/products', { params }).then((r) => r.data.data),
  getById: (id) => api.get(`/products/${id}`).then((r) => r.data.data),
  create: (payload) => api.post('/products', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/products/${id}`, payload).then((r) => r.data),
  remove: (id, cascade = false) =>
    api.delete(`/products/${id}`, { params: cascade ? { cascade: true } : {} }).then((r) => r.data),
};

export const categoriesApi = {
  list: () => api.get('/categories').then((r) => r.data.data),
  create: (payload) => api.post('/categories', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/categories/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/categories/${id}`).then((r) => r.data),
};

export default api;

