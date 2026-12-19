import { API_CONFIG, apiClient } from './api';

// URLs firmadas de subida: Lambda http-storage (lambda-storage-v1). Sin la
// variable se usa el backend Nest, que expone el mismo endpoint y contrato.
const STORAGE_API_URL = process.env.EXPO_PUBLIC_STORAGE_API_URL || API_CONFIG.baseUrl;

export interface PresignedUploadResult {
  uploadUrl: string;
  key: string;
}

export async function getPresignedUploadUrl(params: {
  folder: string;
  fileName: string;
  contentType: string;
  primaryIdentifier: string;
  secondaryIdentifier?: string;
}): Promise<PresignedUploadResult> {
  const { data } = await apiClient.post<{
    code: number;
    message: string;
    data: PresignedUploadResult;
  }>('/storage/presigned-upload', params, { baseURL: STORAGE_API_URL });
  return data.data;
}

export async function uploadToS3(
  uploadUrl: string,
  fileUri: string,
  contentType: string
): Promise<void> {
  const fileResponse = await fetch(fileUri);
  const blob = await fileResponse.blob();

  const uploadResponse = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': contentType },
    body: blob,
  });

  if (!uploadResponse.ok) {
    throw new Error(`Error al subir imagen a S3: ${uploadResponse.status}`);
  }
}
