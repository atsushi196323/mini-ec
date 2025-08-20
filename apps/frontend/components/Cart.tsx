'use client';

import { useCart } from '../hooks/useCart';

import type { CartItem as CartItemType } from '../types/cart';

interface ICartItemProps {
  item: CartItemType;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
}

function CartItem({ item, onUpdateQuantity, onRemove }: ICartItemProps): JSX.Element {
  const { product, quantity } = item;

  const handleQuantityChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const newQuantity = Number.parseInt(e.target.value, 10);
    if (!Number.isNaN(newQuantity) && newQuantity >= 0) {
      onUpdateQuantity(product.id, newQuantity);
    }
  };

  const incrementQuantity = (): void => {
    onUpdateQuantity(product.id, quantity + 1);
  };

  const decrementQuantity = (): void => {
    if (quantity > 1) {
      onUpdateQuantity(product.id, quantity - 1);
    }
  };

  return (
    <div className="flex items-center gap-4 p-4 border-b border-gray-200">
      <img
        src={product.imageUrl}
        alt={product.name}
        className="w-16 h-16 object-cover rounded-md"
      />
      
      <div className="flex-1">
        <h3 className="font-semibold text-gray-900">{product.name}</h3>
        <p className="text-sm text-gray-600">{product.description}</p>
        <p className="text-lg font-bold text-gray-900">
          {product.currency} {product.price.toFixed(2)}
        </p>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={decrementQuantity}
          className="w-8 h-8 flex items-center justify-center bg-gray-200 hover:bg-gray-300 rounded-md text-gray-700"
          aria-label="Decrease quantity"
        >
          -
        </button>
        
        <input
          type="number"
          value={quantity}
          onChange={handleQuantityChange}
          min="0"
          className="w-16 text-center border border-gray-300 rounded-md py-1"
          aria-label={`Quantity for ${product.name}`}
        />
        
        <button
          onClick={incrementQuantity}
          className="w-8 h-8 flex items-center justify-center bg-gray-200 hover:bg-gray-300 rounded-md text-gray-700"
          aria-label="Increase quantity"
        >
          +
        </button>
      </div>

      <div className="text-right">
        <p className="font-semibold text-gray-900">
          {product.currency} {(product.price * quantity).toFixed(2)}
        </p>
        <button
          onClick={() => onRemove(product.id)}
          className="text-sm text-red-600 hover:text-red-800 mt-1"
          aria-label={`Remove ${product.name} from cart`}
        >
          Remove
        </button>
      </div>
    </div>
  );
}

interface ICartProps {
  className?: string;
  showHeader?: boolean;
}

export default function Cart({ className = '', showHeader = true }: ICartProps): JSX.Element {
  const {
    items,
    totalQuantity,
    totalPrice,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  if (items.length === 0) {
    return (
      <div className={`bg-white rounded-lg shadow-md p-6 ${className}`}>
        {showHeader && (
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Shopping Cart</h2>
        )}
        <div className="text-center py-8">
          <p className="text-gray-600 text-lg">Your cart is empty</p>
          <p className="text-gray-500 text-sm mt-2">
            Add some products to get started!
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-white rounded-lg shadow-md ${className}`}>
      {showHeader && (
        <div className="p-6 border-b border-gray-200">
          <div className="flex justify-between items-center">
            <h2 className="text-2xl font-bold text-gray-900">
              Shopping Cart ({totalQuantity} items)
            </h2>
            <button
              onClick={clearCart}
              className="text-sm text-red-600 hover:text-red-800"
              aria-label="Clear all items from cart"
            >
              Clear Cart
            </button>
          </div>
        </div>
      )}

      <div className="divide-y divide-gray-200">
        {items.map((item) => (
          <CartItem
            key={item.product.id}
            item={item}
            onUpdateQuantity={updateQuantity}
            onRemove={removeItem}
          />
        ))}
      </div>

      <div className="p-6 bg-gray-50 rounded-b-lg">
        <div className="flex justify-between items-center text-lg font-semibold text-gray-900">
          <span>Total:</span>
          <span>
            {items.length > 0 ? items[0].product.currency : 'USD'} {totalPrice.toFixed(2)}
          </span>
        </div>
        
        <button
          className="w-full mt-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-md transition-colors"
          aria-label="Proceed to checkout"
        >
          Proceed to Checkout
        </button>
      </div>
    </div>
  );
}