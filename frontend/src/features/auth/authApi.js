import apiClient from '../../services/apiClient';
import { API_ENDPOINTS } from '../../services/apiEndpoints';

export const loginRequest = async ({ email, password, totpCode }) => {
  const response = await apiClient.post(API_ENDPOINTS.AUTH.LOGIN, {
    email,
    password,
    ...(totpCode ? { totpCode } : {}),
  });
  return response.data;
};

export const setupTwoFactorRequest = async () => {
  const response = await apiClient.post(API_ENDPOINTS.AUTH.TWO_FACTOR_SETUP);
  return response.data;
};

export const enableTwoFactorRequest = async (code) => {
  const response = await apiClient.post(API_ENDPOINTS.AUTH.TWO_FACTOR_ENABLE, { code });
  return response.data;
};

export const disableTwoFactorRequest = async (code) => {
  const response = await apiClient.post(API_ENDPOINTS.AUTH.TWO_FACTOR_DISABLE, { code });
  return response.data;
};

export const logoutRequest = async () => {
  const response = await apiClient.post(API_ENDPOINTS.AUTH.LOGOUT);
  return response.data;
};

export const getMeRequest = async () => {
  const response = await apiClient.get(API_ENDPOINTS.AUTH.ME);
  return response.data;
};

export const changePasswordRequest = async ({ currentPassword, newPassword }) => {
  const response = await apiClient.post(API_ENDPOINTS.AUTH.CHANGE_PASSWORD, {
    currentPassword,
    newPassword,
  });
  return response.data;
};

export const forgotPasswordRequest = async ({ email }) => {
  const response = await apiClient.post(API_ENDPOINTS.AUTH.FORGOT_PASSWORD, { email });
  return response.data;
};

export const resetPasswordRequest = async ({ token, newPassword }) => {
  const response = await apiClient.post(API_ENDPOINTS.AUTH.RESET_PASSWORD, {
    token,
    newPassword,
  });
  return response.data;
};

export const getSsoProvidersRequest = async () => {
  const response = await apiClient.get(API_ENDPOINTS.AUTH.SSO_PROVIDERS);
  return response.data;
};

export const startSsoRequest = async (provider) => {
  const response = await apiClient.get(API_ENDPOINTS.AUTH.SSO_START(provider));
  return response.data;
};
