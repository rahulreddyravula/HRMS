import apiClient from '../../services/apiClient';
import { API_ENDPOINTS } from '../../services/apiEndpoints';

export const getDocumentStorageStatus = async () => {
  const { data } = await apiClient.get(API_ENDPOINTS.DOCUMENTS.STORAGE_STATUS);
  return data;
};

export const uploadDocument = async ({ file, category = 'other' }) => {
  const mimeType = file.type || 'application/octet-stream';

  // Try direct pre-signed S3/R2 PUT first when cloud storage is enabled
  try {
    const presignRes = await apiClient.post(API_ENDPOINTS.DOCUMENTS.PRESIGN_UPLOAD, {
      fileName: file.name,
      mimeType,
      sizeBytes: file.size || 1,
      category,
    });
    const presignData = presignRes?.data?.data;
    if (presignData?.uploadUrl && presignData?.document) {
      const putRes = await fetch(presignData.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': mimeType },
        body: file,
      });
      if (!putRes.ok) {
        throw new Error(`Direct cloud storage upload failed (${putRes.status})`);
      }
      return presignRes.data;
    }
  } catch (err) {
    // Only fall back to base64 if pre-signing wasn't supported or failed on S3 config
    if (err?.message?.includes('cloud storage upload failed')) {
      throw err;
    }
  }

  const contentBase64 = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  const { data } = await apiClient.post(API_ENDPOINTS.DOCUMENTS.BASE, {
    fileName: file.name,
    mimeType,
    category,
    contentBase64,
  });
  return data;
};

export const listDocuments = async () => {
  const { data } = await apiClient.get(API_ENDPOINTS.DOCUMENTS.BASE);
  return data;
};

export const deleteDocument = async (id) => {
  const { data } = await apiClient.delete(API_ENDPOINTS.DOCUMENTS.BY_ID(id));
  return data;
};

export const downloadDocumentFile = async (id, fileName) => {
  const response = await apiClient.get(API_ENDPOINTS.DOCUMENTS.DOWNLOAD(id), {
    responseType: 'blob',
  });
  const url = URL.createObjectURL(response.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName || 'document';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};
