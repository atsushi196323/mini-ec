'use client';

import { useState, useEffect } from 'react';

import { apiClient, getErrorMessage } from '../lib/api';

import ProductCard from './ProductCard';

import type { IProductFilters } from '../lib/api';
import type { Product } from '../types/cart';

interface IProductListProps {
  category?: string;
  searchTerm?: string;
  className?: string;
}

interface IProductListState {
  products: Product[];
  loading: boolean;
  error: string | null;
  total: number;
  page: number;
  pages: number;
}

export default function ProductList({ 
  category, 
  searchTerm, 
  className = '' 
}: IProductListProps): JSX.Element {
  const [state, setState] = useState<IProductListState>({
    products: [],
    loading: true,
    error: null,
    total: 0,
    page: 1,
    pages: 1,
  });

  const fetchProducts = async (): Promise<void> => {
    try {
      setState(prev => ({ ...prev, loading: true, error: null }));
      
      const filters: IProductFilters = {};
      if (category) filters.category = category;
      if (searchTerm) filters.search = searchTerm;
      
      const response = await apiClient.getProducts(filters);
      
      setState(prev => ({ 
        ...prev, 
        products: response.data, 
        loading: false,
        total: response.pagination?.total ?? 0,
        page: response.pagination?.page ?? 1,
        pages: response.pagination?.pages ?? 1,
      }));
    } catch (error) {
      setState(prev => ({
        ...prev,
        loading: false,
        error: getErrorMessage(error),
        products: [],
      }));
    }
  };

  useEffect(() => {
    void fetchProducts();
  }, [category, searchTerm]);

  const handleRetry = (): void => {
    void fetchProducts();
  };

  if (state.loading) {
    return (
      <div className={`flex justify-center items-center py-12 ${className}`}>
        <div className="text-center">
          <div 
            className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"
            role="status"
            aria-label="Loading"
          ></div>
          <p className="text-gray-600">Loading products...</p>
        </div>
      </div>
    );
  }

  if (state.error) {
    return (
      <div className={`text-center py-12 ${className}`}>
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-red-800 mb-2">Error Loading Products</h3>
          <p className="text-red-600 mb-4">{state.error}</p>
          <button
            onClick={handleRetry}
            className="bg-red-600 hover:bg-red-700 text-white font-medium py-2 px-4 rounded-md transition-colors"
            aria-label="Retry loading products"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (state.products.length === 0) {
    return (
      <div className={`text-center py-12 ${className}`}>
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-2">No Products Found</h3>
          <p className="text-gray-600">
{(searchTerm ?? category) 
              ? 'Try adjusting your search or filter criteria.'
              : 'No products are currently available.'
            }
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">
          {category ? `${category} Products` : 'All Products'}
          <span className="text-base font-normal text-gray-600 ml-2">
            ({state.total} items{state.pages > 1 ? `, page ${state.page} of ${state.pages}` : ''})
          </span>
        </h2>
        {searchTerm && (
          <p className="text-gray-600 mt-1">
            Search results for "{searchTerm}"
          </p>
        )}
      </div>
      
      <div 
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
        data-testid="product-grid"
      >
        {state.products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </div>
  );
}