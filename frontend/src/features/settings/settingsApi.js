import apiClient from '../../services/apiClient';
import { API_ENDPOINTS } from '../../services/apiEndpoints';

export const getUsers = async (params = {}) => {
  const response = await apiClient.get(API_ENDPOINTS.USERS.BASE, { params });
  return response.data;
};

export const updateUserStatus = async (id, isActive) => {
  const response = await apiClient.patch(API_ENDPOINTS.USERS.STATUS(id), { isActive });
  return response.data;
};

export const updateUserRole = async (id, role) => {
  const response = await apiClient.patch(API_ENDPOINTS.USERS.ROLE(id), { role });
  return response.data;
};

export const getAuditLogs = async (params = {}) => {
  const response = await apiClient.get(API_ENDPOINTS.AUDIT_LOGS.BASE, { params });
  return response.data;
};
