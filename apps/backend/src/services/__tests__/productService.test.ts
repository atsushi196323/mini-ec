import axios, { AxiosError, AxiosRequestConfig } from 'axios';

import {
  fetchProducts,
  fetchProductById,
  searchProducts,
  getProductCategories,
  getRecommendedProducts,
  fetchProductByIdWithCache,
  fetchProductsWithCache,
  clearProductCache,
  ProductServiceError,
  Product,
  ProductApiResponse,
  ProductFilters,
} from '../productService';

jest.mock('axios');
const mockedAxios = jest.mocked(axios);

// Mock timers globally for retry tests
jest.setTimeout(15000);

// Type definitions for mock objects
interface MockAxiosError {
  response?: {
    status: number;
    data: Record<string, unknown>;
    statusText: string;
    headers: Record<string, unknown>;
    config: AxiosRequestConfig;
  };
  isAxiosError: boolean;
  message: string;
}

describe('ProductService', () => {
  const mockProduct: Product = {
    id: '123',
    name: 'Test Product',
    description: 'A test product',
    price: 99.99,
    currency: 'USD',
    category: 'Electronics',
    stock: 10,
    imageUrl: 'https://example.com/image.jpg',
    rating: 4.5,
    reviews: 100,
    createdAt: '2024-01-01T00:00:00Z',
    updatedAt: '2024-01-01T00:00:00Z',
  };

  const mockProductApiResponse: ProductApiResponse = {
    products: [mockProduct],
    total: 1,
    page: 1,
    limit: 20,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
    clearProductCache();
    process.env.PRODUCT_API_URL = 'https://api.example.com/products';
    process.env.PRODUCT_API_KEY = 'test-api-key';
    
    // Default mock for isAxiosError
    (axios.isAxiosError as unknown as jest.Mock) = jest.fn((payload: unknown): payload is AxiosError => {
      return payload !== null && 
             typeof payload === 'object' && 
             'isAxiosError' in payload && 
             (payload as { isAxiosError: boolean }).isAxiosError === true;
    });
  });

  describe('fetchProducts', () => {
    it('should fetch products successfully without filters', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: mockProductApiResponse });

      const result = await fetchProducts();

      expect(result).toEqual(mockProductApiResponse);
      expect(mockedAxios.get).toHaveBeenCalledWith(
        'https://api.example.com/products',
        expect.objectContaining({
          params: expect.any(URLSearchParams),
          timeout: 10000,
          headers: {
            'Accept': 'application/json',
            'X-API-Key': 'test-api-key',
          },
        })
      );
    });

    it('should fetch products with filters', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: mockProductApiResponse });

      const filters: ProductFilters = {
        category: 'Electronics',
        minPrice: 50,
        maxPrice: 150,
        inStock: true,
        sortBy: 'price',
        sortOrder: 'asc',
      };

      const result = await fetchProducts(filters, 2, 10);

      expect(result).toEqual(mockProductApiResponse);
      const [, callArgs] = mockedAxios.get.mock.calls[0];
      const params = callArgs?.params as URLSearchParams;
      
      expect(params.get('page')).toBe('2');
      expect(params.get('limit')).toBe('10');
      expect(params.get('category')).toBe('Electronics');
      expect(params.get('minPrice')).toBe('50');
      expect(params.get('maxPrice')).toBe('150');
      expect(params.get('inStock')).toBe('true');
      expect(params.get('sortBy')).toBe('price');
      expect(params.get('sortOrder')).toBe('asc');
    });

    it('should retry on network errors', async () => {
      jest.useFakeTimers();
      
      const networkError = new Error('Network error');
      mockedAxios.get
        .mockRejectedValueOnce(networkError)
        .mockRejectedValueOnce(networkError)
        .mockResolvedValueOnce({ data: mockProductApiResponse });

      const fetchPromise = fetchProducts();
      
      // Advance timers for retries
      await jest.advanceTimersByTimeAsync(1000);
      await jest.advanceTimersByTimeAsync(2000);
      
      const result = await fetchPromise;

      expect(result).toEqual(mockProductApiResponse);
      expect(mockedAxios.get).toHaveBeenCalledTimes(3);
      
      jest.useRealTimers();
    });

    it('should retry on 503 errors', async () => {
      jest.useFakeTimers();
      
      const error503: MockAxiosError = {
        response: { 
          status: 503, 
          data: {}, 
          statusText: 'Service Unavailable',
          headers: {},
          config: {} as AxiosRequestConfig,
        },
        isAxiosError: true,
        message: 'Service Unavailable',
      };

      mockedAxios.get
        .mockRejectedValueOnce(error503)
        .mockResolvedValueOnce({ data: mockProductApiResponse });

      const fetchPromise = fetchProducts();
      
      await jest.advanceTimersByTimeAsync(1000);
      
      const result = await fetchPromise;

      expect(result).toEqual(mockProductApiResponse);
      expect(mockedAxios.get).toHaveBeenCalledTimes(2);
      
      jest.useRealTimers();
    });

    it('should not retry on 400 errors', async () => {
      const error400: MockAxiosError = {
        response: { 
          status: 400, 
          data: { message: 'Bad Request' }, 
          statusText: 'Bad Request',
          headers: {},
          config: {} as AxiosRequestConfig,
        },
        isAxiosError: true,
        message: 'Bad Request',
      };

      mockedAxios.get.mockRejectedValueOnce(error400);

      await expect(fetchProducts()).rejects.toThrow(ProductServiceError);
      expect(mockedAxios.get).toHaveBeenCalledTimes(1);
    });

    it('should throw ProductServiceError on axios error after exhausting retries', async () => {
      const axiosError: MockAxiosError = {
        response: { 
          status: 500, 
          data: { message: 'Internal Server Error' }, 
          statusText: 'Internal Server Error',
          headers: {},
          config: {} as AxiosRequestConfig,
        },
        isAxiosError: true,
        message: 'Internal Server Error',
      };

      mockedAxios.get.mockRejectedValue(axiosError);

      await expect(fetchProducts()).rejects.toThrow('Failed to fetch products: Internal Server Error');
    }, 30000);

    it('should throw ProductServiceError on unexpected error', async () => {
      const unexpectedError = new Error('Unexpected error');
      mockedAxios.get.mockRejectedValue(unexpectedError);
      
      (axios.isAxiosError as unknown as jest.Mock).mockReturnValue(false);

      await expect(fetchProducts()).rejects.toThrow('An unexpected error occurred while fetching products');
    }, 30000);
  });

  describe('fetchProductById', () => {
    it('should fetch a product by ID successfully', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: mockProduct });

      const result = await fetchProductById('123');

      expect(result).toEqual(mockProduct);
      expect(mockedAxios.get).toHaveBeenCalledWith(
        'https://api.example.com/products/123',
        expect.objectContaining({
          timeout: 10000,
          headers: {
            'Accept': 'application/json',
            'X-API-Key': 'test-api-key',
          },
        })
      );
    });

    it('should throw error for empty product ID', async () => {
      await expect(fetchProductById('')).rejects.toThrow(ProductServiceError);
      await expect(fetchProductById('')).rejects.toThrow('Product ID is required');
      await expect(fetchProductById('   ')).rejects.toThrow('Product ID is required');
      expect(mockedAxios.get).not.toHaveBeenCalled();
    });

    it('should throw specific error for 404 responses', async () => {
      const error404: MockAxiosError = {
        response: { 
          status: 404, 
          data: {}, 
          statusText: 'Not Found',
          headers: {},
          config: {} as AxiosRequestConfig,
        },
        isAxiosError: true,
        message: 'Not Found',
      };

      mockedAxios.get.mockRejectedValueOnce(error404);

      try {
        await fetchProductById('123');
        fail('Should have thrown an error');
      } catch (error) {
        expect(error).toBeInstanceOf(ProductServiceError);
        expect((error as ProductServiceError).message).toContain('Product with ID 123 not found');
      }
    });

    it('should retry on network errors', async () => {
      jest.useFakeTimers();
      
      const networkError = new Error('Network error');
      mockedAxios.get
        .mockRejectedValueOnce(networkError)
        .mockResolvedValueOnce({ data: mockProduct });
      
      (axios.isAxiosError as unknown as jest.Mock).mockReturnValue(false);

      const fetchPromise = fetchProductById('123');
      
      await jest.advanceTimersByTimeAsync(1000);
      
      const result = await fetchPromise;

      expect(result).toEqual(mockProduct);
      expect(mockedAxios.get).toHaveBeenCalledTimes(2);
      
      jest.useRealTimers();
    });
  });

  describe('searchProducts', () => {
    const mockSearchResults = {
      results: [mockProduct],
    };

    it('should search products successfully', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: mockSearchResults });

      const result = await searchProducts('laptop', 5);

      expect(result).toEqual([mockProduct]);
      expect(mockedAxios.get).toHaveBeenCalledWith(
        'https://api.example.com/products/search',
        expect.objectContaining({
          params: {
            q: 'laptop',
            limit: '5',
          },
          timeout: 10000,
          headers: {
            'Accept': 'application/json',
            'X-API-Key': 'test-api-key',
          },
        })
      );
    });

    it('should return empty array for empty query', async () => {
      const result = await searchProducts('');
      expect(result).toEqual([]);
      expect(mockedAxios.get).not.toHaveBeenCalled();

      const result2 = await searchProducts('   ');
      expect(result2).toEqual([]);
    });

    it('should handle empty search results', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { results: null } });

      const result = await searchProducts('nonexistent');

      expect(result).toEqual([]);
    });

    it('should throw ProductServiceError on search failure after retries', async () => {
      const axiosError: MockAxiosError = {
        response: { 
          status: 500, 
          data: { message: 'Search service unavailable' }, 
          statusText: 'Internal Server Error',
          headers: {},
          config: {} as AxiosRequestConfig,
        },
        isAxiosError: true,
        message: 'Internal Server Error',
      };

      mockedAxios.get.mockRejectedValue(axiosError);

      await expect(searchProducts('laptop')).rejects.toThrow('Search failed: Search service unavailable');
    }, 30000);
  });

  describe('getProductCategories', () => {
    const mockCategories = {
      categories: ['Electronics', 'Clothing', 'Books'],
    };

    it('should fetch categories successfully', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: mockCategories });

      const result = await getProductCategories();

      expect(result).toEqual(['Electronics', 'Clothing', 'Books']);
      expect(mockedAxios.get).toHaveBeenCalledWith(
        'https://api.example.com/products/categories',
        expect.objectContaining({
          timeout: 10000,
          headers: {
            'Accept': 'application/json',
            'X-API-Key': 'test-api-key',
          },
        })
      );
    });

    it('should handle empty categories response', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { categories: null } });

      const result = await getProductCategories();

      expect(result).toEqual([]);
    });

    it('should retry on network errors', async () => {
      jest.useFakeTimers();
      
      const networkError = new Error('Network error');
      mockedAxios.get
        .mockRejectedValueOnce(networkError)
        .mockResolvedValueOnce({ data: mockCategories });
      
      (axios.isAxiosError as unknown as jest.Mock).mockReturnValue(false);

      const fetchPromise = getProductCategories();
      
      await jest.advanceTimersByTimeAsync(1000);
      
      const result = await fetchPromise;

      expect(result).toEqual(['Electronics', 'Clothing', 'Books']);
      expect(mockedAxios.get).toHaveBeenCalledTimes(2);
      
      jest.useRealTimers();
    });

    it('should throw ProductServiceError on failure after retries', async () => {
      const axiosError: MockAxiosError = {
        response: { 
          status: 503, 
          data: { message: 'Service temporarily unavailable' }, 
          statusText: 'Service Unavailable',
          headers: {},
          config: {} as AxiosRequestConfig,
        },
        isAxiosError: true,
        message: 'Service Unavailable',
      };

      mockedAxios.get.mockRejectedValue(axiosError);

      await expect(getProductCategories()).rejects.toThrow('Failed to fetch categories: Service temporarily unavailable');
    }, 30000);
  });

  describe('getRecommendedProducts', () => {
    const mockRecommendations = {
      recommendations: [mockProduct],
    };

    it('should fetch recommendations successfully', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: mockRecommendations });

      const result = await getRecommendedProducts('123', 3);

      expect(result).toEqual([mockProduct]);
      expect(mockedAxios.get).toHaveBeenCalledWith(
        'https://api.example.com/products/123/recommendations',
        expect.objectContaining({
          params: {
            limit: '3',
          },
          timeout: 10000,
          headers: {
            'Accept': 'application/json',
            'X-API-Key': 'test-api-key',
          },
        })
      );
    });

    it('should throw error for empty product ID', async () => {
      await expect(getRecommendedProducts('')).rejects.toThrow(ProductServiceError);
      await expect(getRecommendedProducts('')).rejects.toThrow('Product ID is required for recommendations');
      await expect(getRecommendedProducts('   ')).rejects.toThrow('Product ID is required for recommendations');
      expect(mockedAxios.get).not.toHaveBeenCalled();
    });

    it('should return empty array for 404 responses', async () => {
      const error404: MockAxiosError = {
        response: { 
          status: 404, 
          data: {}, 
          statusText: 'Not Found',
          headers: {},
          config: {} as AxiosRequestConfig,
        },
        isAxiosError: true,
        message: 'Not Found',
      };

      mockedAxios.get.mockRejectedValueOnce(error404);

      const result = await getRecommendedProducts('123');

      expect(result).toEqual([]);
    });

    it('should handle empty recommendations response', async () => {
      mockedAxios.get.mockResolvedValueOnce({ data: { recommendations: null } });

      const result = await getRecommendedProducts('123');

      expect(result).toEqual([]);
    });

    it('should throw ProductServiceError on non-404 failures after retries', async () => {
      const axiosError: MockAxiosError = {
        response: { 
          status: 500, 
          data: { message: 'Recommendation engine error' }, 
          statusText: 'Internal Server Error',
          headers: {},
          config: {} as AxiosRequestConfig,
        },
        isAxiosError: true,
        message: 'Internal Server Error',
      };

      mockedAxios.get.mockRejectedValue(axiosError);

      await expect(getRecommendedProducts('123')).rejects.toThrow('Failed to fetch recommendations: Recommendation engine error');
    }, 30000);
  });

  describe('Caching functions', () => {
    describe('fetchProductByIdWithCache', () => {
      it('should fetch product and cache it', async () => {
        mockedAxios.get.mockResolvedValueOnce({ data: mockProduct });

        const result1 = await fetchProductByIdWithCache('123');
        expect(result1).toEqual(mockProduct);
        expect(mockedAxios.get).toHaveBeenCalledTimes(1);

        const result2 = await fetchProductByIdWithCache('123');
        expect(result2).toEqual(mockProduct);
        expect(mockedAxios.get).toHaveBeenCalledTimes(1);
      });

      it('should fetch different products independently', async () => {
        const mockProduct2 = { ...mockProduct, id: '456', name: 'Product 2' };
        mockedAxios.get
          .mockResolvedValueOnce({ data: mockProduct })
          .mockResolvedValueOnce({ data: mockProduct2 });

        const result1 = await fetchProductByIdWithCache('123');
        expect(result1).toEqual(mockProduct);

        const result2 = await fetchProductByIdWithCache('456');
        expect(result2).toEqual(mockProduct2);

        expect(mockedAxios.get).toHaveBeenCalledTimes(2);
      });
    });

    describe('fetchProductsWithCache', () => {
      it('should fetch products and cache them', async () => {
        mockedAxios.get.mockResolvedValueOnce({ data: mockProductApiResponse });

        const result1 = await fetchProductsWithCache();
        expect(result1).toEqual(mockProductApiResponse);
        expect(mockedAxios.get).toHaveBeenCalledTimes(1);

        const result2 = await fetchProductsWithCache();
        expect(result2).toEqual(mockProductApiResponse);
        expect(mockedAxios.get).toHaveBeenCalledTimes(1);
      });

      it('should cache different filter combinations separately', async () => {
        const mockResponse2 = { ...mockProductApiResponse, total: 5 };
        mockedAxios.get
          .mockResolvedValueOnce({ data: mockProductApiResponse })
          .mockResolvedValueOnce({ data: mockResponse2 });

        const result1 = await fetchProductsWithCache({ category: 'Electronics' });
        expect(result1).toEqual(mockProductApiResponse);

        const result2 = await fetchProductsWithCache({ category: 'Books' });
        expect(result2).toEqual(mockResponse2);

        expect(mockedAxios.get).toHaveBeenCalledTimes(2);
      });
    });

    describe('clearProductCache', () => {
      it('should clear all caches', async () => {
        mockedAxios.get
          .mockResolvedValueOnce({ data: mockProduct })
          .mockResolvedValueOnce({ data: mockProductApiResponse })
          .mockResolvedValueOnce({ data: mockProduct })
          .mockResolvedValueOnce({ data: mockProductApiResponse });

        await fetchProductByIdWithCache('123');
        await fetchProductsWithCache();
        expect(mockedAxios.get).toHaveBeenCalledTimes(2);

        clearProductCache();

        await fetchProductByIdWithCache('123');
        await fetchProductsWithCache();
        expect(mockedAxios.get).toHaveBeenCalledTimes(4);
      });
    });
  });

  describe('ProductServiceError', () => {
    it('should create error with all properties', () => {
      const originalError = new Error('Original error');
      const error = new ProductServiceError('Test error', 400, originalError);

      expect(error.message).toBe('Test error');
      expect(error.name).toBe('ProductServiceError');
      expect(error.statusCode).toBe(400);
      expect(error.originalError).toBe(originalError);
    });

    it('should create error without optional properties', () => {
      const error = new ProductServiceError('Test error');

      expect(error.message).toBe('Test error');
      expect(error.name).toBe('ProductServiceError');
      expect(error.statusCode).toBeUndefined();
      expect(error.originalError).toBeUndefined();
    });
  });

  describe('Retry mechanism', () => {
    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('should apply exponential backoff on retries', async () => {
      const networkError = new Error('Network error');
      mockedAxios.get
        .mockRejectedValueOnce(networkError)
        .mockRejectedValueOnce(networkError)
        .mockResolvedValueOnce({ data: mockProductApiResponse });

      const fetchPromise = fetchProducts();

      // First retry after 1000ms
      await jest.advanceTimersByTimeAsync(1000);

      // Second retry after 2000ms
      await jest.advanceTimersByTimeAsync(2000);

      const result = await fetchPromise;

      expect(result).toEqual(mockProductApiResponse);
      expect(mockedAxios.get).toHaveBeenCalledTimes(3);
    });

    it('should stop retrying after max attempts', async () => {
      jest.clearAllMocks();
      const networkError = new Error('Network error');
      mockedAxios.get.mockRejectedValue(networkError);
      
      (axios.isAxiosError as unknown as jest.Mock).mockReturnValue(false);

      const fetchPromise = fetchProducts();

      // Advance all timers at once to complete all retries
      await jest.advanceTimersByTimeAsync(10000); // Enough time for all retries

      await expect(fetchPromise).rejects.toThrow('An unexpected error occurred while fetching products');
      expect(mockedAxios.get).toHaveBeenCalledTimes(4); // initial + 3 retries
    });

    it('should retry on 429 (rate limit) errors', async () => {
      const error429: MockAxiosError = {
        response: { 
          status: 429, 
          data: { message: 'Too Many Requests' }, 
          statusText: 'Too Many Requests',
          headers: {},
          config: {} as AxiosRequestConfig,
        },
        isAxiosError: true,
        message: 'Too Many Requests',
      };

      mockedAxios.get
        .mockRejectedValueOnce(error429)
        .mockResolvedValueOnce({ data: mockProductApiResponse });

      const fetchPromise = fetchProducts();

      // First retry after 1000ms
      await jest.advanceTimersByTimeAsync(1000);

      const result = await fetchPromise;

      expect(result).toEqual(mockProductApiResponse);
      expect(mockedAxios.get).toHaveBeenCalledTimes(2);
    });
  });

  describe('Environment variables', () => {
    it('should use default values when env vars are not set', async () => {
      delete process.env.PRODUCT_API_URL;
      delete process.env.PRODUCT_API_KEY;

      mockedAxios.get.mockResolvedValueOnce({ data: mockProductApiResponse });

      await fetchProducts();

      expect(mockedAxios.get).toHaveBeenCalledWith(
        'https://api.example.com/products',
        expect.objectContaining({
          headers: {
            'Accept': 'application/json',
            'X-API-Key': '',
          },
        })
      );
    });
  });
});