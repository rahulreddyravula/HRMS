import apiClient from '../../services/apiClient';
import { API_ENDPOINTS } from '../../services/apiEndpoints';

export const applyLeave = async (payload) => {
  const response = await apiClient.post(API_ENDPOINTS.LEAVES.BASE, payload);
  return response.data;
};

export const getMyLeaves = async (params = {}) => {
  const response = await apiClient.get(API_ENDPOINTS.LEAVES.MY, { params });
  return response.data;
};

export const getAllLeaves = async (params = {}) => {
  const response = await apiClient.get(API_ENDPOINTS.LEAVES.BASE, { params });
  return response.data;
};

export const getLeaveById = async (id) => {
  const response = await apiClient.get(API_ENDPOINTS.LEAVES.BY_ID(id));
  return response.data;
};

export const approveLeave = async (id, reviewComment = '') => {
  const response = await apiClient.patch(API_ENDPOINTS.LEAVES.APPROVE(id), {
    reviewComment,
  });
  return response.data;
};

export const rejectLeave = async (id, reviewComment = '') => {
  const response = await apiClient.patch(API_ENDPOINTS.LEAVES.REJECT(id), {
    reviewComment,
  });
  return response.data;
};

export const cancelLeave = async (id) => {
  const response = await apiClient.patch(API_ENDPOINTS.LEAVES.CANCEL(id));
  return response.data;
};
