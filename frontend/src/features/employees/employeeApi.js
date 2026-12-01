import apiClient from '../../services/apiClient';
import { API_ENDPOINTS } from '../../services/apiEndpoints';

export const getEmployees = async (params = {}) => {
  const response = await apiClient.get(API_ENDPOINTS.EMPLOYEES.BASE, { params });
  return response.data;
};

export const getEmployeeById = async (employeeId) => {
  const response = await apiClient.get(API_ENDPOINTS.EMPLOYEES.BY_ID(employeeId));
  return response.data;
};

export const createEmployee = async (employeeData) => {
  const response = await apiClient.post(API_ENDPOINTS.EMPLOYEES.BASE, employeeData);
  return response.data;
};

export const updateEmployee = async (employeeId, employeeData) => {
  const response = await apiClient.patch(
    API_ENDPOINTS.EMPLOYEES.BY_ID(employeeId),
    employeeData
  );
  return response.data;
};

export const deactivateEmployee = async (employeeId) => {
  const response = await apiClient.delete(API_ENDPOINTS.EMPLOYEES.BY_ID(employeeId));
  return response.data;
};
