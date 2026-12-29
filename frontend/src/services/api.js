import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';
export const TOKEN_KEY = 'secureweb_token';
export const AUTH_EXPIRED_EVENT = 'secureweb:auth-expired';

const API = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 60_000,
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

API.interceptors.response.use(
  (response) => response,
  (error) => {
    const hadToken = Boolean(error.config?.headers?.Authorization);
    if (error.response?.status === 401 && hadToken) {
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    }
    return Promise.reject(error);
  }
);

/** Extracts a human readable message from an API error. */
export const getErrorMessage = (error, fallback = 'Something went wrong') => {
  const data = error?.response?.data;
  if (data?.errors?.length) return data.errors[0].message;
  if (data?.message) return data.message;
  if (error?.code === 'ECONNABORTED') return 'The request timed out';
  if (error?.message === 'Network Error') return 'Cannot reach the SecureWeb API';
  return fallback;
};

/** Downloads an authenticated file (PDF/CSV) via a blob URL. */
const downloadFile = async (url, fallbackName) => {
  let response;
  try {
    response = await API.get(url, { responseType: 'blob' });
  } catch (error) {
    // Blob error bodies must be parsed back into JSON to read the message.
    if (error.response?.data instanceof Blob) {
      try {
        error.response.data = JSON.parse(await error.response.data.text());
      } catch {
        /* keep original */
      }
    }
    throw error;
  }
  const disposition = response.headers['content-disposition'] || '';
  const match = disposition.match(/filename="?([^"]+)"?/);
  const href = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = href;
  link.download = match ? match[1] : fallbackName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
};

export const authAPI = {
  register: (data) => API.post('/auth/register', data),
  login: (data) => API.post('/auth/login', data),
  forgotPassword: (email) => API.post('/auth/forgot-password', { email }),
  resetPassword: (data) => API.post('/auth/reset-password', data),
  getProfile: () => API.get('/auth/profile'),
  updateProfile: (data) => API.patch('/auth/profile', data),
  changePassword: (data) => API.post('/auth/change-password', data),
  logoutAll: () => API.post('/auth/logout-all'),
  generateApiKey: () => API.post('/auth/api-key'),
  revokeApiKey: () => API.delete('/auth/api-key'),
};

export const websiteAPI = {
  getWebsites: (params) => API.get('/websites', { params }),
  getWebsiteById: (id) => API.get(`/websites/${id}`),
  addWebsite: (data) => API.post('/websites', data),
  updateWebsite: (id, data) => API.patch(`/websites/${id}`, data),
  deleteWebsite: (id) => API.delete(`/websites/${id}`),
  getBadgeUrl: (id) => `${API_BASE_URL}/websites/${id}/badge.svg`,
};

export const scanAPI = {
  runScan: (websiteId) => API.post('/scans', { websiteId }),
  quickScan: (url) => API.post('/scans/quick', { url }),
  getMetrics: () => API.get('/scans/metrics'),
  getScans: (params) => API.get('/scans', { params }),
  getScan: (id) => API.get(`/scans/${id}`),
  getLatestScan: (websiteId) => API.get(`/scans/latest/${websiteId}`),
};

export const alertAPI = {
  getAlerts: (params) => API.get('/alerts', { params }),
  updateStatus: (id, status) => API.patch(`/alerts/${id}`, { status }),
  bulkUpdate: (status, ids) => API.patch('/alerts/bulk', { status, ids }),
  deleteAlert: (id) => API.delete(`/alerts/${id}`),
};

export const reportAPI = {
  downloadPdf: (websiteId) => downloadFile(`/reports/${websiteId}/pdf`, 'SecureWeb-Audit.pdf'),
  downloadCsv: (websiteId) => downloadFile(`/reports/${websiteId}/csv`, 'SecureWeb-Audit.csv'),
};

export const knowledgeAPI = {
  getItems: (params) => API.get('/knowledge', { params }),
  getByTopicId: (topicId) => API.get(`/knowledge/${topicId}`),
};

export const adminAPI = {
  getAnalytics: () => API.get('/admin/analytics'),
  getUsers: (params) => API.get('/admin/users', { params }),
  updateUserRole: (id, role) => API.patch(`/admin/users/${id}/role`, { role }),
  deleteUser: (id) => API.delete(`/admin/users/${id}`),
  getWebsites: (params) => API.get('/admin/websites', { params }),
};

/** Removes empty values so they are not sent as query parameters. */
export const cleanParams = (params) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined));

export default API;
