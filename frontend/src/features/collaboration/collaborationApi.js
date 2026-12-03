import apiClient from '../../services/apiClient';
import { API_ENDPOINTS } from '../../services/apiEndpoints';

export const getCollaborationUnreadSummary = async () => {
  const { data } = await apiClient.get(API_ENDPOINTS.COLLABORATION.UNREAD_SUMMARY);
  return data;
};

export const getChannels = async () => {
  const { data } = await apiClient.get(API_ENDPOINTS.COLLABORATION.CHANNELS);
  return data;
};

export const createChannel = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.COLLABORATION.CHANNELS, payload);
  return data;
};

export const getChannelMessages = async (channelId) => {
  const { data } = await apiClient.get(
    API_ENDPOINTS.COLLABORATION.CHANNEL_MESSAGES(channelId)
  );
  return data;
};

export const postMessage = async (channelId, payload) => {
  const { data } = await apiClient.post(
    API_ENDPOINTS.COLLABORATION.CHANNEL_MESSAGES(channelId),
    payload
  );
  return data;
};

export const togglePinMessage = async (messageId) => {
  const { data } = await apiClient.patch(
    API_ENDPOINTS.COLLABORATION.PIN_MESSAGE(messageId)
  );
  return data;
};

export const toggleMessageReaction = async (messageId, emoji) => {
  const { data } = await apiClient.post(
    API_ENDPOINTS.COLLABORATION.REACT_MESSAGE(messageId),
    { emoji }
  );
  return data;
};

export const getDmPeers = async () => {
  const { data } = await apiClient.get(API_ENDPOINTS.COLLABORATION.DM_PEERS);
  return data;
};

export const getDirectMessages = async (peerUserId) => {
  const { data } = await apiClient.get(API_ENDPOINTS.COLLABORATION.DM_THREAD(peerUserId));
  return data;
};

export const sendDirectMessage = async (peerUserId, content, attachments = []) => {
  const { data } = await apiClient.post(API_ENDPOINTS.COLLABORATION.DM_THREAD(peerUserId), {
    content,
    attachments,
  });
  return data;
};

export const getTasks = async (params) => {
  const { data } = await apiClient.get(API_ENDPOINTS.COLLABORATION.TASKS, { params });
  return data;
};

export const createTask = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.COLLABORATION.TASKS, payload);
  return data;
};

export const updateTask = async (id, payload) => {
  const { data } = await apiClient.patch(
    API_ENDPOINTS.COLLABORATION.TASK_BY_ID(id),
    payload
  );
  return data;
};

export const addTaskSubtask = async (id, title) => {
  const { data } = await apiClient.post(API_ENDPOINTS.COLLABORATION.TASK_SUBTASKS(id), {
    title,
  });
  return data;
};

export const toggleTaskSubtask = async (id, subtaskId) => {
  const { data } = await apiClient.patch(
    API_ENDPOINTS.COLLABORATION.TASK_SUBTASK_TOGGLE(id, subtaskId)
  );
  return data;
};

export const addTaskComment = async (id, text) => {
  const { data } = await apiClient.post(API_ENDPOINTS.COLLABORATION.TASK_COMMENTS(id), {
    text,
  });
  return data;
};

export const logTaskTime = async (id, payload) => {
  const { data } = await apiClient.post(
    API_ENDPOINTS.COLLABORATION.TASK_TIME_LOGS(id),
    payload
  );
  return data;
};

export const getMeetings = async () => {
  const { data } = await apiClient.get(API_ENDPOINTS.COLLABORATION.MEETINGS);
  return data;
};

export const createMeeting = async (payload) => {
  const { data } = await apiClient.post(API_ENDPOINTS.COLLABORATION.MEETINGS, payload);
  return data;
};

export const updateMeetingStatus = async (id, status) => {
  const { data } = await apiClient.patch(API_ENDPOINTS.COLLABORATION.MEETING_STATUS(id), {
    status,
  });
  return data;
};
