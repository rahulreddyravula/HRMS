import apiClient from '../../services/apiClient';
import { API_ENDPOINTS } from '../../services/apiEndpoints';

export const getNotifications = async (params = {}) => {
  const response = await apiClient.get(API_ENDPOINTS.NOTIFICATIONS.BASE, { params });
  return response.data;
};

export const markNotificationRead = async (id) => {
  const response = await apiClient.patch(API_ENDPOINTS.NOTIFICATIONS.READ(id));
  return response.data;
};

export const markAllNotificationsRead = async () => {
  const response = await apiClient.patch(API_ENDPOINTS.NOTIFICATIONS.READ_ALL);
  return response.data;
};
