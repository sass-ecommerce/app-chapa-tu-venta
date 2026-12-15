export interface ProductCategory {
  id: string;
  parentId: string | null;
  name: string;
  slug: string;
}

export interface ProductImage {
  id: string;
  s3Key: string;
  /** URL pública de CloudFront guardada por el backend; null en imágenes aún sin backfill. */
  url: string | null;
  isPrimary: boolean;
  sortOrder: number;
}

export interface ProductAttribute {
  attributeKey: string;
  attributeLabel: string;
  value: string;
}

export interface Product {
  id: string;
  tenantId: string;
  categoryId: string | null;
  name: string;
  description?: string;
  basePrice: number;
  isActive: boolean;
  category?: ProductCategory | null;
  categories?: ProductCategory[];
  images: ProductImage[];
  attributes?: ProductAttribute[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiProductResponse {
  id: string;
  tenantId: string;
  categoryId: string | null;
  name: string;
  description?: string;
  basePrice: number | string;
  isActive: boolean;
  category?: ProductCategory | null;
  categories?: ProductCategory[];
  images?: ProductImage[];
  attributes?: ProductAttribute[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductsMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ProductAttributeInput {
  attributeKey: string;
  attributeLabel: string;
  value: string;
}

export interface CreateProductData {
  name: string;
  description?: string;
  basePrice: number;
  isActive: boolean;
  categoryId?: string;
  attributes?: ProductAttributeInput[];
}

/** An image the product already has, or a file just uploaded to S3. */
export type ProductImageRef = { id: string } | { s3Key: string };

export interface UpdateProductData extends Partial<Omit<CreateProductData, 'description'>> {
  /** `null` clears the description. */
  description?: string | null;
  /**
   * The product's final image list, in order (the first one is the cover).
   * Images left out are removed; omit it to leave the images as they are.
   */
  images?: ProductImageRef[];
}
