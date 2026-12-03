import apiClient from '../../services/apiClient';
import { API_ENDPOINTS } from '../../services/apiEndpoints';

export const checkIn = async (payload = {}) => {
  const response = await apiClient.post(API_ENDPOINTS.ATTENDANCE.CHECK_IN, payload);
  return response.data;
};

export const checkOut = async (payload = {}) => {
  const response = await apiClient.patch(API_ENDPOINTS.ATTENDANCE.CHECK_OUT, payload);
  return response.data;
};

export const getMyAttendance = async (params = {}) => {
  const response = await apiClient.get(API_ENDPOINTS.ATTENDANCE.MY, { params });
  return response.data;
};

export const getAllAttendance = async (params = {}) => {
  const response = await apiClient.get(API_ENDPOINTS.ATTENDANCE.BASE, { params });
  return response.data;
};

export const getAttendanceById = async (id) => {
  const response = await apiClient.get(API_ENDPOINTS.ATTENDANCE.BY_ID(id));
  return response.data;
};

export const correctAttendance = async (id, payload) => {
  const response = await apiClient.patch(API_ENDPOINTS.ATTENDANCE.BY_ID(id), payload);
  return response.data;
};

export const getAttendancePolicy = async () => {
  const response = await apiClient.get(API_ENDPOINTS.ATTENDANCE.POLICY);
  return response.data;
};

export const updateAttendancePolicy = async (payload) => {
  const response = await apiClient.put(API_ENDPOINTS.ATTENDANCE.POLICY, payload);
  return response.data;
};
