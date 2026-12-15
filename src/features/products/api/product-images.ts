import { getPresignedUploadUrl, uploadToS3 } from '@/shared/config/storage';
import { STORAGE_FOLDERS } from '@/shared/config/constants';
import { compressProductImage } from '@/shared/utils/image-compression';

/** A photo picked on the device that hasn't been uploaded yet. */
export interface LocalProductImage {
  uri: string;
  fileName: string;
  mimeType: string;
}

/**
 * Uploads the photo to the product's folder in S3 and returns its key. The
 * photo only becomes part of the product once the key is sent in the
 * product's `images` list (PATCH /products/:id).
 */
export async function uploadProductImageFile(
  productId: string,
  image: LocalProductImage
): Promise<string> {
  try {
    const compressed = await compressProductImage({ uri: image.uri, contentType: image.mimeType });
    const { uploadUrl, key } = await getPresignedUploadUrl({
      folder: STORAGE_FOLDERS.PRODUCTS,
      fileName: image.fileName,
      contentType: compressed.contentType,
      primaryIdentifier: productId,
    });
    await uploadToS3(uploadUrl, compressed.uri, compressed.contentType);
    return key;
  } catch (error) {
    console.error(
      '❌ [uploadProductImageFile] Error:',
      error instanceof Error ? error.message : error
    );
    throw error;
  }
}
