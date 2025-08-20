import axios, { type AxiosError } from 'axios';

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  currency: string;
  category: string;
  stock: number;
  imageUrl: string;
  rating?: number;
  reviews?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductApiResponse {
  products: Product[];
  total: number;
  page: number;
  limit: number;
}

export interface ProductFilters {
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  sortBy?: 'price' | 'rating' | 'name';
  sortOrder?: 'asc' | 'desc';
}

export class ProductServiceError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public originalError?: Error
  ) {
    super(message);
    this.name = 'ProductServiceError';
  }
}

const DEFAULT_API_URL = process.env.PRODUCT_API_URL || 'https://api.example.com/products';
const DEFAULT_TIMEOUT = 10_000;
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000;

interface RetryConfig {
  maxRetries?: number;
  retryDelay?: number;
  shouldRetry?: (error: AxiosError) => boolean;
}

const defaultShouldRetry = (error: AxiosError): boolean => {
  if (!error.response) {
    return true;
  }
  
  const {status} = error.response;
  return status === 429 || status === 503 || status >= 500;
};

const sleep = (ms: number): Promise<void> => 
  new Promise(resolve => setTimeout(resolve, ms));

async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  config: RetryConfig = {}
): Promise<T> {
  const {
    maxRetries = MAX_RETRIES,
    retryDelay = RETRY_DELAY,
    shouldRetry = defaultShouldRetry
  } = config;

  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;

      if (attempt === maxRetries) {
        break;
      }

      if (axios.isAxiosError(error) && !shouldRetry(error)) {
        break;
      }

      const delay = retryDelay * Math.pow(2, attempt);
      if (process.env['NODE_ENV'] === 'development') {
        // eslint-disable-next-line no-console
        console.log(`Retry attempt ${attempt + 1}/${maxRetries} after ${delay}ms`);
      }
      await sleep(delay);
    }
  }

  throw lastError;
}

export async function fetchProducts(
  filters?: ProductFilters,
  page: number = 1,
  limit: number = 20
): Promise<ProductApiResponse> {
  try {
    const params = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
    });

    if (filters) {
      if (filters.category) {
        params.append('category', filters.category);
      }
      if (filters.minPrice !== undefined) {
        params.append('minPrice', filters.minPrice.toString());
      }
      if (filters.maxPrice !== undefined) {
        params.append('maxPrice', filters.maxPrice.toString());
      }
      if (filters.inStock !== undefined) {
        params.append('inStock', filters.inStock.toString());
      }
      if (filters.sortBy) {
        params.append('sortBy', filters.sortBy);
      }
      if (filters.sortOrder) {
        params.append('sortOrder', filters.sortOrder);
      }
    }

    const response = await retryWithBackoff(async () => {
      return await axios.get<ProductApiResponse>(`${DEFAULT_API_URL}`, {
        params,
        timeout: DEFAULT_TIMEOUT,
        headers: {
          'Accept': 'application/json',
          'X-API-Key': process.env.PRODUCT_API_KEY || '',
        },
      });
    });

    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const message = error.response?.data?.message || error.message;
      throw new ProductServiceError(
        `Failed to fetch products: ${message}`,
        error.response?.status,
        error
      );
    }
    throw new ProductServiceError(
      'An unexpected error occurred while fetching products',
      undefined,
      error as Error
    );
  }
}

export async function fetchProductById(productId: string): Promise<Product> {
  if (!productId || productId.trim() === '') {
    throw new ProductServiceError('Product ID is required', 400);
  }

  try {
    const response = await retryWithBackoff(async () => {
      return await axios.get<Product>(`${DEFAULT_API_URL}/${productId}`, {
        timeout: DEFAULT_TIMEOUT,
        headers: {
          'Accept': 'application/json',
          'X-API-Key': process.env.PRODUCT_API_KEY || '',
        },
      });
    });

    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      if (error.response?.status === 404) {
        throw new ProductServiceError(
          `Product with ID ${productId} not found`,
          404,
          error
        );
      }
      const message = error.response?.data?.message || error.message;
      throw new ProductServiceError(
        `Failed to fetch product ${productId}: ${message}`,
        error.response?.status,
        error
      );
    }
    throw new ProductServiceError(
      `An unexpected error occurred while fetching product ${productId}`,
      undefined,
      error as Error
    );
  }
}

export async function searchProducts(
  query: string,
  limit: number = 10
): Promise<Product[]> {
  if (!query || query.trim() === '') {
    return [];
  }

  try {
    const response = await retryWithBackoff(async () => {
      return await axios.get<{ results: Product[] }>(`${DEFAULT_API_URL}/search`, {
        params: {
          q: query.trim(),
          limit: limit.toString(),
        },
        timeout: DEFAULT_TIMEOUT,
        headers: {
          'Accept': 'application/json',
          'X-API-Key': process.env.PRODUCT_API_KEY || '',
        },
      });
    });

    return response.data.results || [];
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const message = error.response?.data?.message || error.message;
      throw new ProductServiceError(
        `Search failed: ${message}`,
        error.response?.status,
        error
      );
    }
    throw new ProductServiceError(
      'An unexpected error occurred during search',
      undefined,
      error as Error
    );
  }
}

export async function getProductCategories(): Promise<string[]> {
  try {
    const response = await retryWithBackoff(async () => {
      return await axios.get<{ categories: string[] }>(`${DEFAULT_API_URL}/categories`, {
        timeout: DEFAULT_TIMEOUT,
        headers: {
          'Accept': 'application/json',
          'X-API-Key': process.env.PRODUCT_API_KEY || '',
        },
      });
    });

    return response.data.categories || [];
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const message = error.response?.data?.message || error.message;
      throw new ProductServiceError(
        `Failed to fetch categories: ${message}`,
        error.response?.status,
        error
      );
    }
    throw new ProductServiceError(
      'An unexpected error occurred while fetching categories',
      undefined,
      error as Error
    );
  }
}

export async function getRecommendedProducts(
  productId: string,
  limit: number = 5
): Promise<Product[]> {
  if (!productId || productId.trim() === '') {
    throw new ProductServiceError('Product ID is required for recommendations', 400);
  }

  try {
    const response = await retryWithBackoff(async () => {
      return await axios.get<{ recommendations: Product[] }>(
        `${DEFAULT_API_URL}/${productId}/recommendations`,
        {
          params: {
            limit: limit.toString(),
          },
          timeout: DEFAULT_TIMEOUT,
          headers: {
            'Accept': 'application/json',
            'X-API-Key': process.env.PRODUCT_API_KEY || '',
          },
        }
      );
    });

    return response.data.recommendations || [];
  } catch (error) {
    if (axios.isAxiosError(error)) {
      if (error.response?.status === 404) {
        return [];
      }
      const message = error.response?.data?.message || error.message;
      throw new ProductServiceError(
        `Failed to fetch recommendations: ${message}`,
        error.response?.status,
        error
      );
    }
    throw new ProductServiceError(
      'An unexpected error occurred while fetching recommendations',
      undefined,
      error as Error
    );
  }
}

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

class SimpleCache<T> {
  private readonly cache: Map<string, CacheEntry<T>> = new Map();
  private readonly ttl: number;

  constructor(ttlSeconds: number = 300) {
    this.ttl = ttlSeconds * 1000;
  }

  get(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    if (Date.now() - entry.timestamp > this.ttl) {
      this.cache.delete(key);
      return null;
    }

    return entry.data;
  }

  set(key: string, data: T): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
    });
  }

  clear(): void {
    this.cache.clear();
  }
}

const productCache = new SimpleCache<Product>(600);
const productsListCache = new SimpleCache<ProductApiResponse>(300);

export async function fetchProductByIdWithCache(productId: string): Promise<Product> {
  const cacheKey = `product:${productId}`;
  const cached = productCache.get(cacheKey);
  
  if (cached) {
    return cached;
  }

  const product = await fetchProductById(productId);
  productCache.set(cacheKey, product);
  
  return product;
}

export async function fetchProductsWithCache(
  filters?: ProductFilters,
  page: number = 1,
  limit: number = 20
): Promise<ProductApiResponse> {
  const cacheKey = `products:${JSON.stringify({ filters, page, limit })}`;
  const cached = productsListCache.get(cacheKey);
  
  if (cached) {
    return cached;
  }

  const products = await fetchProducts(filters, page, limit);
  productsListCache.set(cacheKey, products);
  
  return products;
}

export function clearProductCache(): void {
  productCache.clear();
  productsListCache.clear();
}