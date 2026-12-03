import apiClient from '../../services/apiClient';
import { API_ENDPOINTS } from '../../services/apiEndpoints';

export const getJobs = async () => {
  const { data } = await apiClient.get(API_ENDPOINTS.TALENT.JOBS);
  return data;
};

export const createJob = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.TALENT.JOBS, payload);
  return data;
};

export const getCandidates = async (params) => {
  const { data } = await apiClient.get(API_ENDPOINTS.TALENT.CANDIDATES, { params });
  return data;
};

export const createCandidate = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.TALENT.CANDIDATES, payload);
  return data;
};

export const updateCandidateStage = async (id, payload) => {
  const { data } = await apiClient.patch(
    API_ENDPOINTS.TALENT.CANDIDATE_STAGE(id),
    payload
  );
  return data;
};

export const getChecklists = async () => {
  const { data } = await apiClient.get(API_ENDPOINTS.TALENT.CHECKLISTS);
  return data;
};

export const createChecklist = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.TALENT.CHECKLISTS, payload);
  return data;
};

export const toggleChecklistItem = async (id, itemId) => {
  const { data } = await apiClient.patch(
    API_ENDPOINTS.TALENT.TOGGLE_CHECKLIST_ITEM(id, itemId)
  );
  return data;
};

export const getCourses = async () => {
  const { data } = await apiClient.get(API_ENDPOINTS.TALENT.COURSES);
  return data;
};

export const createCourse = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.TALENT.COURSES, payload);
  return data;
};

export const getEnrollments = async () => {
  const { data } = await apiClient.get(API_ENDPOINTS.TALENT.ENROLLMENTS);
  return data;
};

export const assignOrEnrollCourse = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.TALENT.ENROLLMENTS, payload);
  return data;
};

export const updateEnrollment = async (id, payload) => {
  const { data } = await apiClient.patch(API_ENDPOINTS.TALENT.ENROLLMENT_BY_ID(id), payload);
  return data;
};

export const getAssets = async () => {
  const { data } = await apiClient.get(API_ENDPOINTS.TALENT.ASSETS);
  return data;
};

export const createAsset = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.TALENT.ASSETS, payload);
  return data;
};

export const assignAsset = async (id, payload) => {
  const { data } = await apiClient.patch(API_ENDPOINTS.TALENT.ASSIGN_ASSET(id), payload);
  return data;
};
