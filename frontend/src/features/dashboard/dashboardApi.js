import apiClient from '../../services/apiClient';
import { API_ENDPOINTS } from '../../services/apiEndpoints';

export const getAdminDashboard = async () => {
  const response = await apiClient.get(API_ENDPOINTS.DASHBOARD.ADMIN);
  return response.data;
};

export const getHrDashboard = async () => {
  const response = await apiClient.get(API_ENDPOINTS.DASHBOARD.HR);
  return response.data;
};

export const getManagerDashboard = async () => {
  const response = await apiClient.get(API_ENDPOINTS.DASHBOARD.MANAGER);
  return response.data;
};

export const getEmployeeDashboard = async () => {
  const response = await apiClient.get(API_ENDPOINTS.DASHBOARD.EMPLOYEE);
  return response.data;
};
