import apiClient from '../../services/apiClient';
import { API_ENDPOINTS } from '../../services/apiEndpoints';

export const getHolidays = async (params) => {
  const { data } = await apiClient.get(API_ENDPOINTS.SHIFTS.HOLIDAYS, { params });
  return data;
};

export const createHoliday = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.SHIFTS.HOLIDAYS, payload);
  return data;
};

export const deleteHoliday = async (id) => {
  const { data } = await apiClient.delete(API_ENDPOINTS.SHIFTS.HOLIDAY_BY_ID(id));
  return data;
};

export const getShifts = async () => {
  const { data } = await apiClient.get(API_ENDPOINTS.SHIFTS.BASE);
  return data;
};

export const createShift = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.SHIFTS.BASE, payload);
  return data;
};

export const assignShiftEmployees = async (id, assignedEmployees) => {
  const { data } = await apiClient.patch(API_ENDPOINTS.SHIFTS.ASSIGN(id), {
    assignedEmployees,
  });
  return data;
};
