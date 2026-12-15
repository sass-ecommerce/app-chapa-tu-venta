import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getProductsPage,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
} from '../api/products';
import { uploadProductImageFile, type LocalProductImage } from '../api/product-images';
import { uploadNewPhotos, type EditablePhoto } from '../utils/photo-edits';
import type { CreateProductData, UpdateProductData } from '../types';

export const productKeys = {
  all: ['products'] as const,
  detail: (id: string) => ['products', id] as const,
  infinite: () => ['products', 'infinite'] as const,
};

export function useProductsInfiniteQuery() {
  return useInfiniteQuery({
    queryKey: productKeys.infinite(),
    queryFn: ({ pageParam }) => getProductsPage(pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.meta.page < lastPage.meta.totalPages ? lastPage.meta.page + 1 : undefined,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 30000),
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
}

export function useProductQuery(id: string) {
  return useQuery({
    queryKey: productKeys.detail(id),
    queryFn: () => getProduct(id),
    enabled: !!id,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 30000),
  });
}

/** Uploads a new product's photos and adds them, in order (the first is the cover). */
export function useAddProductPhotosMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      productId,
      images,
    }: {
      productId: string;
      images: LocalProductImage[];
    }) => {
      const keys: string[] = [];
      for (const image of images) keys.push(await uploadProductImageFile(productId, image));
      await updateProduct(productId, { images: keys.map((s3Key) => ({ s3Key })) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productKeys.all });
    },
  });
}

export function useCreateProductMutation() {
  return useMutation({
    mutationFn: (data: CreateProductData) => createProduct(data),
  });
}

/**
 * Saves an edit in one request. With `photos`, the new ones are uploaded first
 * and the final list goes in the same PATCH, so fields and photos are saved
 * together or not at all.
 */
export function useSaveProductEditsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      changes,
      photos,
      onPhotosUploaded,
    }: {
      id: string;
      changes: UpdateProductData;
      photos?: EditablePhoto[];
      onPhotosUploaded: (photos: EditablePhoto[]) => void;
    }) => {
      const images = photos ? await uploadNewPhotos(id, photos, onPhotosUploaded) : undefined;
      await updateProduct(id, images ? { ...changes, images } : changes);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: productKeys.all });
    },
  });
}

export function useDeleteProductsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => Promise.all(ids.map((id) => deleteProduct(id))),
    onSuccess: (_, ids) => {
      // A deleted product's detail is only marked stale, not refetched: the
      // detail screen may still be mounted while it closes, and refetching
      // would hit a 404.
      queryClient.invalidateQueries({
        queryKey: productKeys.all,
        predicate: (query) => !ids.includes(String(query.queryKey[1])),
      });
      ids.forEach((id) =>
        queryClient.invalidateQueries({ queryKey: productKeys.detail(id), refetchType: 'none' })
      );
    },
  });
}
