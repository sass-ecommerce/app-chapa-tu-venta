import { uploadProductImageFile, type LocalProductImage } from '../api/product-images';
import type { ProductImage, ProductImageRef } from '../types';

/**
 * A photo in the edit screen, in display order (the first kept one is the
 * cover). Saved photos are only flagged as removed until the seller saves,
 * so the removal can be undone.
 */
export type EditablePhoto =
  | { kind: 'saved'; id: string; uri: string | null; removed: boolean }
  // `s3Key` is set once the file is uploaded, so a retry doesn't upload it again.
  | ({ kind: 'new'; localId: string; s3Key?: string } & LocalProductImage);

export const photoKey = (photo: EditablePhoto) =>
  photo.kind === 'saved' ? photo.id : photo.localId;

export const keptPhotos = (photos: EditablePhoto[]) =>
  photos.filter((photo) => photo.kind === 'new' || !photo.removed);

export function sortedProductImages(images: ProductImage[]): ProductImage[] {
  return [...images].sort(
    (a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.sortOrder - b.sortOrder
  );
}

export function photosFromProduct(images: ProductImage[]): EditablePhoto[] {
  return sortedProductImages(images).map((image) => ({
    kind: 'saved',
    id: image.id,
    uri: image.url,
    removed: false,
  }));
}

export function newPhoto(image: LocalProductImage): EditablePhoto {
  return { kind: 'new', localId: `${Date.now()}-${Math.random()}`, ...image };
}

// Any added, removed or reordered photo (a new cover is a reorder).
export function photosChanged(photos: EditablePhoto[], images: ProductImage[]) {
  const current = keptPhotos(photos).map(photoKey);
  const saved = sortedProductImages(images).map((image) => image.id);
  return current.length !== saved.length || current.some((key, index) => key !== saved[index]);
}

/**
 * Uploads the photos that aren't in S3 yet and returns the final image list
 * for PATCH /products/:id. `onProgress` receives the photos after each upload,
 * so a retry after a failure doesn't upload the same photo twice.
 */
export async function uploadNewPhotos(
  productId: string,
  photos: EditablePhoto[],
  onProgress: (photos: EditablePhoto[]) => void
): Promise<ProductImageRef[]> {
  let current = photos;

  for (const photo of keptPhotos(photos)) {
    if (photo.kind === 'new' && !photo.s3Key) {
      const s3Key = await uploadProductImageFile(productId, photo);
      current = current.map((p) => (p === photo ? { ...photo, s3Key } : p));
      onProgress(current);
    }
  }

  return keptPhotos(current).map((photo) =>
    photo.kind === 'saved' ? { id: photo.id } : { s3Key: photo.s3Key! }
  );
}
