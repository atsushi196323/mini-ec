'use client';

import { useState, useCallback, useMemo, useEffect } from 'react';

import { type Product, type CartItem } from '../types/cart';

export interface ShoppingCartState {
  items: CartItem[];
  totalQuantity: number;
  totalPrice: number;
  totalDiscount: number;
  finalPrice: number;
  isLoading: boolean;
  error: string | null;
}

export interface ShoppingCartActions {
  addItem: (product: Product, quantity?: number) => void;
  removeItem: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  clearCart: () => void;
  getItemQuantity: (productId: string) => number;
  applyDiscount: (code: string) => Promise<boolean>;
  removeDiscount: () => void;
  saveCart: () => Promise<boolean>;
  loadCart: () => Promise<boolean>;
}

export interface DiscountCode {
  code: string;
  type: 'percentage' | 'fixed';
  value: number;
  minAmount?: number;
  maxDiscount?: number;
}

const CART_STORAGE_KEY = 'shopping-cart';
const DISCOUNT_STORAGE_KEY = 'applied-discount';

// Mock discount codes for testing
const MOCK_DISCOUNT_CODES: DiscountCode[] = [
  { code: 'SAVE10', type: 'percentage', value: 10, minAmount: 50 },
  { code: 'SAVE20', type: 'fixed', value: 20, minAmount: 100 },
  { code: 'WELCOME', type: 'percentage', value: 15, maxDiscount: 50 },
];

function loadFromStorage<T>(key: string, defaultValue: T): T {
  if (typeof window === 'undefined') return defaultValue;
  
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : defaultValue;
  } catch (error) {
    if (process.env['NODE_ENV'] === 'development') {
      // eslint-disable-next-line no-console
      console.error(`Failed to load ${key} from storage:`, error);
    }
    return defaultValue;
  }
}

function saveToStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    if (process.env['NODE_ENV'] === 'development') {
      // eslint-disable-next-line no-console
      console.error(`Failed to save ${key} to storage:`, error);
    }
  }
}

export function useShoppingCart(): ShoppingCartState & ShoppingCartActions {
  const [items, setItems] = useState<CartItem[]>([]);
  const [appliedDiscount, setAppliedDiscount] = useState<DiscountCode | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load initial data
  useEffect(() => {
    const savedItems = loadFromStorage<CartItem[]>(CART_STORAGE_KEY, []);
    const savedDiscount = loadFromStorage<DiscountCode | null>(DISCOUNT_STORAGE_KEY, null);
    setItems(savedItems);
    setAppliedDiscount(savedDiscount);
  }, []);

  // Auto-save to localStorage when items change
  useEffect(() => {
    saveToStorage(CART_STORAGE_KEY, items);
  }, [items]);

  // Auto-save discount when it changes
  useEffect(() => {
    saveToStorage(DISCOUNT_STORAGE_KEY, appliedDiscount);
  }, [appliedDiscount]);

  const addItem = useCallback((product: Product, quantity: number = 1) => {
    setError(null);
    
    if (quantity <= 0) {
      setError('Quantity must be greater than 0');
      return;
    }

    if (product.stock === 0) {
      setError('Product is out of stock');
      return;
    }

    setItems((prevItems) => {
      const existingItemIndex = prevItems.findIndex(
        (item) => item.product.id === product.id
      );

      if (existingItemIndex >= 0) {
        const existingItem = prevItems[existingItemIndex];
        const newQuantity = existingItem.quantity + quantity;
        
        if (newQuantity > product.stock) {
          setError(`Cannot add more items. Only ${product.stock} in stock`);
          return prevItems;
        }

        return prevItems.map((item, index) =>
          index === existingItemIndex
            ? { ...item, quantity: newQuantity }
            : item
        );
      } else {
        if (quantity > product.stock) {
          setError(`Cannot add ${quantity} items. Only ${product.stock} in stock`);
          return prevItems;
        }
        
        return [...prevItems, { product, quantity }];
      }
    });
  }, []);

  const removeItem = useCallback((productId: string) => {
    setError(null);
    setItems((prevItems) => prevItems.filter((item) => item.product.id !== productId));
  }, []);

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    setError(null);
    
    if (quantity < 0) {
      setError('Quantity cannot be negative');
      return;
    }

    if (quantity === 0) {
      removeItem(productId);
      return;
    }

    setItems((prevItems) => {
      return prevItems.map((item) => {
        if (item.product.id === productId) {
          if (quantity > item.product.stock) {
            setError(`Cannot set quantity to ${quantity}. Only ${item.product.stock} in stock`);
            return item;
          }
          return { ...item, quantity };
        }
        return item;
      });
    });
  }, [removeItem]);

  const clearCart = useCallback(() => {
    setError(null);
    setItems([]);
    setAppliedDiscount(null);
  }, []);

  const getItemQuantity = useCallback((productId: string): number => {
    const item = items.find((item) => item.product.id === productId);
    return item ? item.quantity : 0;
  }, [items]);

  const applyDiscount = useCallback(async (code: string): Promise<boolean> => {
    setIsLoading(true);
    setError(null);

    try {
      // Simulate API call delay
      await new Promise(resolve => setTimeout(resolve, 500));

      const discount = MOCK_DISCOUNT_CODES.find(d => d.code === code);
      
      if (!discount) {
        setError('Invalid discount code');
        return false;
      }

      const subtotal = items.reduce((total, item) => total + (item.product.price * item.quantity), 0);
      
      if (discount.minAmount && subtotal < discount.minAmount) {
        setError(`Minimum order amount of $${discount.minAmount} required for this discount`);
        return false;
      }

      setAppliedDiscount(discount);
      return true;
    } catch {
      setError('Failed to apply discount code');
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [items]);

  const removeDiscount = useCallback(() => {
    setError(null);
    setAppliedDiscount(null);
  }, []);

  const saveCart = useCallback(async (): Promise<boolean> => {
    setIsLoading(true);
    setError(null);

    try {
      // Simulate API call delay
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Simulate potential failure
      if (Math.random() < 0.1) {
        throw new Error('Failed to save cart');
      }

      saveToStorage(CART_STORAGE_KEY, items);
      saveToStorage(DISCOUNT_STORAGE_KEY, appliedDiscount);
      return true;
    } catch {
      setError('Failed to save cart');
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [items, appliedDiscount]);

  const loadCart = useCallback(async (): Promise<boolean> => {
    setIsLoading(true);
    setError(null);

    try {
      // Simulate API call delay
      await new Promise(resolve => setTimeout(resolve, 800));
      
      const savedItems = loadFromStorage<CartItem[]>(CART_STORAGE_KEY, []);
      const savedDiscount = loadFromStorage<DiscountCode | null>(DISCOUNT_STORAGE_KEY, null);
      
      setItems(savedItems);
      setAppliedDiscount(savedDiscount);
      return true;
    } catch {
      setError('Failed to load cart');
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const totalQuantity = useMemo(() => {
    return items.reduce((total, item) => total + item.quantity, 0);
  }, [items]);

  const totalPrice = useMemo(() => {
    return items.reduce((total, item) => total + (item.product.price * item.quantity), 0);
  }, [items]);

  const totalDiscount = useMemo(() => {
    if (!appliedDiscount) return 0;

    if (appliedDiscount.type === 'percentage') {
      const discount = totalPrice * (appliedDiscount.value / 100);
      return appliedDiscount.maxDiscount ? Math.min(discount, appliedDiscount.maxDiscount) : discount;
    } else {
      return appliedDiscount.value;
    }
  }, [appliedDiscount, totalPrice]);

  const finalPrice = useMemo(() => {
    return Math.max(0, totalPrice - totalDiscount);
  }, [totalPrice, totalDiscount]);

  return {
    items,
    totalQuantity,
    totalPrice,
    totalDiscount,
    finalPrice,
    isLoading,
    error,
    addItem,
    removeItem,
    updateQuantity,
    clearCart,
    getItemQuantity,
    applyDiscount,
    removeDiscount,
    saveCart,
    loadCart,
  };
}