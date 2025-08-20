import { render, screen, fireEvent } from '@testing-library/react'

import '@testing-library/jest-dom'
import Cart from '../components/Cart'
import { useCart } from '../hooks/useCart'

// Mock the useCart hook
jest.mock('../hooks/useCart')
const mockUseCart = useCart as jest.MockedFunction<typeof useCart>

describe('Cart Component', () => {
  const mockCartFunctions = {
    addItem: jest.fn(),
    removeItem: jest.fn(),
    updateQuantity: jest.fn(),
    clearCart: jest.fn(),
    getItemQuantity: jest.fn(),
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  test('displays empty cart message when no items', () => {
    mockUseCart.mockReturnValue({
      items: [],
      totalQuantity: 0,
      totalPrice: 0,
      ...mockCartFunctions,
    })

    render(<Cart />)
    
    expect(screen.getByText('Your cart is empty')).toBeInTheDocument()
    expect(screen.getByText('Add some products to get started!')).toBeInTheDocument()
  })

  test('displays cart items when items exist', () => {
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

    mockUseCart.mockReturnValue({
      items: [{ product: mockProduct, quantity: 2 }],
      totalQuantity: 2,
      totalPrice: 59.98,
      ...mockCartFunctions,
    })

    render(<Cart />)
    
    expect(screen.getByText('Test Product')).toBeInTheDocument()
    expect(screen.getByText('USD 29.99')).toBeInTheDocument()
    expect(screen.getByDisplayValue('2')).toBeInTheDocument()
  })

  test('calls removeItem when remove button is clicked', () => {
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

    mockUseCart.mockReturnValue({
      items: [{ product: mockProduct, quantity: 2 }],
      totalQuantity: 2,
      totalPrice: 59.98,
      ...mockCartFunctions,
    })

    render(<Cart />)
    
    const removeButton = screen.getByLabelText('Remove Test Product from cart')
    fireEvent.click(removeButton)
    
    expect(mockCartFunctions.removeItem).toHaveBeenCalledWith('1')
  })
})