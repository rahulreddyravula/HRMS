import axios from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

let unauthorizedCallback = null;

export const registerUnauthorizedHandler = (handler) => {
  unauthorizedCallback = handler;
};

const apiClient = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const AUTH_SKIP_401_PATHS = [
  '/auth/login',
  '/auth/me',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/sso/',
];

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';

    if (
      status === 401 &&
      unauthorizedCallback &&
      !AUTH_SKIP_401_PATHS.some((path) => requestUrl.includes(path))
    ) {
      unauthorizedCallback();
    }

    return Promise.reject(error);
  }
);

export default apiClient;
