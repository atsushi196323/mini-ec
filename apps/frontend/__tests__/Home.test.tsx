import { render, screen } from '@testing-library/react'

import HomePage from '@/app/page'

// Mock ProductList to return simple test data
jest.mock('../components/ProductList', () => {
  function MockProductList() {
    return (
      <div>
        <div>Product 1</div>
        <div>Product 2</div>
        <div>Product 3</div>
        <button>Add to Cart</button>
        <button>Add to Cart</button>
        <button>Add to Cart</button>
      </div>
    )
  }
  MockProductList.displayName = 'MockProductList'
  return MockProductList
})

describe('HomePage', () => {
  beforeEach(() => {
    render(<HomePage />)
  })

  test('renders welcome message', () => {
    const element = screen.getByText('Welcome to Mini EC Store')
    expect(element).toBeInTheDocument()
  })

  test('renders all products heading', () => {
    const element = screen.getByText('All Products')
    expect(element).toBeInTheDocument()
  })

  test('displays product names', () => {
    expect(screen.getByText('Product 1')).toBeInTheDocument()
    expect(screen.getByText('Product 2')).toBeInTheDocument()
    expect(screen.getByText('Product 3')).toBeInTheDocument()
  })

  test('renders add to cart buttons', () => {
    const buttons = screen.getAllByText('Add to Cart')
    expect(buttons).toHaveLength(3)
  })
})