import apiClient from '../../services/apiClient';
import { API_ENDPOINTS } from '../../services/apiEndpoints';

export const getAttendanceReport = async (params = {}) => {
  const response = await apiClient.get(API_ENDPOINTS.REPORTS.ATTENDANCE, { params });
  return response.data;
};

export const getEmployeesReport = async (params = {}) => {
  const response = await apiClient.get(API_ENDPOINTS.REPORTS.EMPLOYEES, { params });
  return response.data;
};

export const getLeavesReport = async (params = {}) => {
  const response = await apiClient.get(API_ENDPOINTS.REPORTS.LEAVES, { params });
  return response.data;
};
