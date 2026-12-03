import apiClient from '../../services/apiClient';
import { API_ENDPOINTS } from '../../services/apiEndpoints';

export const getBurnoutRadar = async (params) => {
  const { data } = await apiClient.get(API_ENDPOINTS.RADAR.BASE, { params });
  return data;
};

export const sendWellnessNudge = async (employeeId, message) => {
  const { data } = await apiClient.post(API_ENDPOINTS.RADAR.NUDGE(employeeId), {
    message,
  });
  return data;
};

export const rebalanceWorkload = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.RADAR.REBALANCE, payload);
  return data;
};
