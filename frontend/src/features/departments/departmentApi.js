import apiClient from '../../services/apiClient';
import { API_ENDPOINTS } from '../../services/apiEndpoints';

export const getDepartments = async (params = {}) => {
  const response = await apiClient.get(API_ENDPOINTS.DEPARTMENTS.BASE, { params });
  return response.data;
};

export const getDepartmentById = async (id) => {
  const response = await apiClient.get(API_ENDPOINTS.DEPARTMENTS.BY_ID(id));
  return response.data;
};

export const createDepartment = async (data) => {
  const response = await apiClient.post(API_ENDPOINTS.DEPARTMENTS.BASE, data);
  return response.data;
};

export const updateDepartment = async (id, data) => {
  const response = await apiClient.patch(API_ENDPOINTS.DEPARTMENTS.BY_ID(id), data);
  return response.data;
};

export const assignDepartmentHead = async (id, departmentHead) => {
  const response = await apiClient.patch(API_ENDPOINTS.DEPARTMENTS.HEAD(id), {
    departmentHead,
  });
  return response.data;
};

export const getDepartmentEmployees = async (id, params = {}) => {
  const response = await apiClient.get(API_ENDPOINTS.DEPARTMENTS.EMPLOYEES(id), {
    params,
  });
  return response.data;
};

export const deactivateDepartment = async (id) => {
  const response = await apiClient.delete(API_ENDPOINTS.DEPARTMENTS.BY_ID(id));
  return response.data;
};
