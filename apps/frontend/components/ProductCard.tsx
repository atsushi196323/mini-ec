'use client';

import { useCart } from '../hooks/useCart';

import type { Product } from '../types/cart';

interface IProductCardProps {
  product: Product;
  className?: string;
}

export default function ProductCard({ product, className = '' }: IProductCardProps): JSX.Element {
  const { addItem, getItemQuantity, updateQuantity } = useCart();
  const currentQuantity = getItemQuantity(product.id);

  const handleAddToCart = (): void => {
    addItem(product, 1);
  };

  const handleIncrement = (): void => {
    addItem(product, 1);
  };

  const handleDecrement = (): void => {
    if (currentQuantity > 0) {
      updateQuantity(product.id, currentQuantity - 1);
    }
  };

  const handleQuantityChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const newQuantity = Number.parseInt(e.target.value, 10);
    if (!Number.isNaN(newQuantity) && newQuantity >= 0) {
      updateQuantity(product.id, newQuantity);
    }
  };

  return (
    <div className={`bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition-shadow ${className}`}>
      <img
        src={product.imageUrl ?? `https://via.placeholder.com/400x300/f3f4f6/6b7280?text=${encodeURIComponent(product.name)}`}
        alt={product.name}
        className="w-full h-48 object-cover"
      />
      
      <div className="p-4">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">{product.name}</h3>
        <p className="text-sm text-gray-600 mb-2 line-clamp-2">{product.description}</p>
        
        <div className="flex items-center justify-between mb-2">
          <span className="text-xl font-bold text-gray-900">
            {product.currency === 'USD' ? '$' : `${product.currency} `}{product.price.toFixed(2)}
          </span>
          {product.rating && (
            <div className="flex items-center">
              <span className="text-yellow-400">★</span>
              <span className="text-sm text-gray-600 ml-1">
                {product.rating} ({product.reviews})
              </span>
            </div>
          )}
        </div>

        <div className="text-sm text-gray-600 mb-3">
          <span className={`inline-block px-2 py-1 rounded text-xs ${
            product.stock > 0 ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
          }`}>
            {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
          </span>
        </div>

        {currentQuantity === 0 ? (
          <button
            onClick={handleAddToCart}
            disabled={product.stock === 0}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed text-white font-semibold py-2 px-4 rounded-md transition-colors"
            aria-label={`Add ${product.name} to cart`}
          >
            {product.stock === 0 ? 'Out of Stock' : 'Add to Cart'}
          </button>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-center gap-2">
              <button
                onClick={handleDecrement}
                className="w-8 h-8 flex items-center justify-center bg-gray-200 hover:bg-gray-300 rounded-md text-gray-700"
                aria-label="Decrease quantity"
              >
                -
              </button>
              
              <input
                type="number"
                value={currentQuantity}
                onChange={handleQuantityChange}
                min="0"
                max={product.stock}
                className="w-16 text-center border border-gray-300 rounded-md py-1"
                aria-label={`Quantity for ${product.name}`}
              />
              
              <button
                onClick={handleIncrement}
                disabled={currentQuantity >= product.stock}
                className="w-8 h-8 flex items-center justify-center bg-gray-200 hover:bg-gray-300 disabled:bg-gray-100 disabled:cursor-not-allowed rounded-md text-gray-700"
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>
            
            <p className="text-center text-sm text-gray-600">
              {currentQuantity} in cart
            </p>
          </div>
        )}
      </div>
    </div>
  );
}