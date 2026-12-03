import apiClient from '../../services/apiClient';
import { API_ENDPOINTS } from '../../services/apiEndpoints';

export const getOrgChart = async () => {
  const { data } = await apiClient.get(API_ENDPOINTS.PERFORMANCE.ORG_CHART);
  return data;
};

export const getGoals = async (params) => {
  const { data } = await apiClient.get(API_ENDPOINTS.PERFORMANCE.GOALS, { params });
  return data;
};

export const createGoal = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.PERFORMANCE.GOALS, payload);
  return data;
};

export const updateGoal = async (id, payload) => {
  const { data } = await apiClient.patch(API_ENDPOINTS.PERFORMANCE.GOAL_BY_ID(id), payload);
  return data;
};

export const getReviews = async (params) => {
  const { data } = await apiClient.get(API_ENDPOINTS.PERFORMANCE.REVIEWS, { params });
  return data;
};

export const createReview = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.PERFORMANCE.REVIEWS, payload);
  return data;
};

export const updateReview = async (id, payload) => {
  const { data } = await apiClient.patch(API_ENDPOINTS.PERFORMANCE.REVIEW_BY_ID(id), payload);
  return data;
};

export const getPeerFeedback = async () => {
  const { data } = await apiClient.get(API_ENDPOINTS.PERFORMANCE.FEEDBACK);
  return data;
};

export const createPeerFeedback = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.PERFORMANCE.FEEDBACK, payload);
  return data;
};

export const getSkills = async () => {
  const { data } = await apiClient.get(API_ENDPOINTS.PERFORMANCE.SKILLS);
  return data;
};

export const upsertSkill = async (payload) => {
  const { data } = await apiClient.put(API_ENDPOINTS.PERFORMANCE.SKILLS, payload);
  return data;
};

export const getCareerEvents = async () => {
  const { data } = await apiClient.get(API_ENDPOINTS.PERFORMANCE.CAREER_EVENTS);
  return data;
};

export const createCareerEvent = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.PERFORMANCE.CAREER_EVENTS, payload);
  return data;
};

export const getSuccessionPlans = async () => {
  const { data } = await apiClient.get(API_ENDPOINTS.PERFORMANCE.SUCCESSION);
  return data;
};

export const upsertSuccessionPlan = async (payload) => {
  const { data } = await apiClient.put(API_ENDPOINTS.PERFORMANCE.SUCCESSION, payload);
  return data;
};
