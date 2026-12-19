import { API_CONFIG, apiClient } from '@/shared/config/api';
import type { ApiResponse, Category, CreateCategoryData, UpdateCategoryData } from '../types';

export type { Category };

// API de categorías serverless (lambda-categories-v1, output
// api_categories_admin_base_url): escribe y lee de ctv-tbl-categories-write.
// Sin la variable se usa el backend Nest, que expone el mismo contrato.
const CATEGORIES_API_URL = process.env.EXPO_PUBLIC_CATEGORIES_API_URL || API_CONFIG.baseUrl;
const config = { baseURL: CATEGORIES_API_URL };

export async function getCategories(): Promise<Category[]> {
  try {
    const { data } = await apiClient.get<ApiResponse<Category[]>>('/categories', config);
    return data.data;
  } catch (error) {
    console.error('❌ [getCategories] Error:', error instanceof Error ? error.message : error);
    throw error;
  }
}

export async function getCategoryChildren(id: string): Promise<Category[]> {
  try {
    const { data } = await apiClient.get<ApiResponse<Category[]>>(`/categories/${id}`, config);
    return data.data;
  } catch (error) {
    console.error(
      '❌ [getCategoryChildren] Error:',
      error instanceof Error ? error.message : error
    );
    throw error;
  }
}

export async function createCategory(payload: CreateCategoryData): Promise<Category> {
  try {
    const { data } = await apiClient.post<ApiResponse<Category>>('/categories', payload, config);
    return data.data;
  } catch (error) {
    console.error('❌ [createCategory] Error:', error instanceof Error ? error.message : error);
    throw error;
  }
}

export async function updateCategory(id: string, payload: UpdateCategoryData): Promise<Category> {
  try {
    const { data } = await apiClient.patch<ApiResponse<Category>>(
      `/categories/${id}`,
      payload,
      config
    );
    return data.data;
  } catch (error) {
    console.error('❌ [updateCategory] Error:', error instanceof Error ? error.message : error);
    throw error;
  }
}

export async function deleteCategory(id: string): Promise<void> {
  try {
    await apiClient.delete(`/categories/${id}`, config);
  } catch (error) {
    console.error('❌ [deleteCategory] Error:', error instanceof Error ? error.message : error);
    throw error;
  }
}
