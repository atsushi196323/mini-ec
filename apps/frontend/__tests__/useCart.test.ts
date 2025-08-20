import { renderHook, act } from '@testing-library/react'

import { useCart } from '../hooks/useCart'

// Mock localStorage
const localStorageMock = {
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
  clear: jest.fn(),
}

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
})

describe('useCart', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    localStorageMock.getItem.mockReturnValue(null)
  })

  test('should initialize with empty cart', () => {
    const { result } = renderHook(() => useCart())
    
    expect(result.current.items).toEqual([])
    expect(result.current.totalQuantity).toBe(0)
    expect(result.current.totalPrice).toBe(0)
  })

  test('should add item to cart', () => {
    const { result } = renderHook(() => useCart())
    
    const mockProduct = {
      id: '1',
      name: 'Test Product',
      description: 'A test product',
      price: 29.99,
      currency: 'USD',
      category: 'Electronics',
      stock: 10,
      imageUrl: 'https://example.com/test.jpg',
      rating: 4.5,
      reviews: 100,
    }

    act(() => {
      result.current.addItem(mockProduct, 2)
    })

    expect(result.current.items).toHaveLength(1)
    expect(result.current.items[0].product.id).toBe('1')
    expect(result.current.items[0].quantity).toBe(2)
    expect(result.current.totalQuantity).toBe(2)
    expect(result.current.totalPrice).toBe(59.98)
  })

  test('should remove item from cart', () => {
    const { result } = renderHook(() => useCart())
    
    const mockProduct = {
      id: '1',
      name: 'Test Product',
      description: 'A test product',
      price: 29.99,
      currency: 'USD',
      category: 'Electronics',
      stock: 10,
      imageUrl: 'https://example.com/test.jpg',
      rating: 4.5,
      reviews: 100,
    }

    act(() => {
      result.current.addItem(mockProduct, 2)
    })

    act(() => {
      result.current.removeItem('1')
    })

    expect(result.current.items).toHaveLength(0)
    expect(result.current.totalQuantity).toBe(0)
    expect(result.current.totalPrice).toBe(0)
  })
})