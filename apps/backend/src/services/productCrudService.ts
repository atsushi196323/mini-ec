import { 
  type Product, 
  type CreateProductDto, 
  type UpdateProductDto, 
  type ProductFilters,
  type PaginationOptions,
  type PaginatedResponse 
} from '../types/product';

let products: Product[] = [
  {
    id: '1',
    name: 'Laptop',
    description: 'High-performance laptop for professionals',
    price: 1299.99,
    currency: 'USD',
    category: 'Electronics',
    stock: 10,
    imageUrl: 'https://example.com/laptop.jpg',
    rating: 4.5,
    reviews: 120,
    createdAt: new Date('2024-01-15'),
    updatedAt: new Date('2024-01-15')
  },
  {
    id: '2',
    name: 'Wireless Mouse',
    description: 'Ergonomic wireless mouse with long battery life',
    price: 29.99,
    currency: 'USD',
    category: 'Electronics',
    stock: 50,
    imageUrl: 'https://example.com/mouse.jpg',
    rating: 4.2,
    reviews: 85,
    createdAt: new Date('2024-01-16'),
    updatedAt: new Date('2024-01-16')
  },
  {
    id: '3',
    name: 'Office Chair',
    description: 'Comfortable ergonomic office chair',
    price: 399.99,
    currency: 'USD',
    category: 'Furniture',
    stock: 15,
    imageUrl: 'https://example.com/chair.jpg',
    rating: 4.7,
    reviews: 200,
    createdAt: new Date('2024-01-17'),
    updatedAt: new Date('2024-01-17')
  }
];

let nextId = 4;

export class ProductCrudService {
  async getAllProducts(
    filters?: ProductFilters,
    pagination?: PaginationOptions
  ): Promise<PaginatedResponse<Product>> {
    let filteredProducts = [...products];

    if (filters) {
      if (filters.category) {
        filteredProducts = filteredProducts.filter(
          p => p.category.toLowerCase() === filters.category!.toLowerCase()
        );
      }
      if (filters.minPrice !== undefined) {
        filteredProducts = filteredProducts.filter(p => p.price >= filters.minPrice!);
      }
      if (filters.maxPrice !== undefined) {
        filteredProducts = filteredProducts.filter(p => p.price <= filters.maxPrice!);
      }
      if (filters.inStock !== undefined) {
        filteredProducts = filters.inStock 
          ? filteredProducts.filter(p => p.stock > 0)
          : filteredProducts.filter(p => p.stock === 0);
      }
      if (filters.search) {
        const searchLower = filters.search.toLowerCase();
        filteredProducts = filteredProducts.filter(
          p => p.name.toLowerCase().includes(searchLower) ||
               p.description.toLowerCase().includes(searchLower)
        );
      }
    }

    const sortBy = pagination?.sortBy || 'createdAt';
    const sortOrder = pagination?.sortOrder || 'desc';

    filteredProducts.sort((a, b) => {
      let aValue: any = a[sortBy as keyof Product];
      let bValue: any = b[sortBy as keyof Product];

      if (aValue instanceof Date) {
        aValue = aValue.getTime();
        bValue = bValue.getTime();
      }

      if (sortOrder === 'asc') {
        return aValue > bValue ? 1 : -1;
      } else {
        return aValue < bValue ? 1 : -1;
      }
    });

    const page = pagination?.page || 1;
    const limit = pagination?.limit || 10;
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;

    const paginatedProducts = filteredProducts.slice(startIndex, endIndex);

    return {
      data: paginatedProducts,
      pagination: {
        total: filteredProducts.length,
        page,
        limit,
        pages: Math.ceil(filteredProducts.length / limit)
      }
    };
  }

  async getProductById(id: string): Promise<Product | null> {
    return products.find(p => p.id === id) || null;
  }

  async createProduct(dto: CreateProductDto): Promise<Product> {
    const newProduct: Product = {
      id: String(nextId++),
      name: dto.name,
      description: dto.description,
      price: dto.price,
      currency: dto.currency || 'USD',
      category: dto.category,
      stock: dto.stock,
      imageUrl: dto.imageUrl,
      rating: dto.rating || 0,
      reviews: dto.reviews || 0,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    products.push(newProduct);
    return newProduct;
  }

  async updateProduct(id: string, dto: UpdateProductDto): Promise<Product | null> {
    const index = products.findIndex(p => p.id === id);
    
    if (index === -1) {
      return null;
    }

    const updatedProduct = {
      ...products[index],
      ...dto,
      id: products[index].id,
      createdAt: products[index].createdAt,
      updatedAt: new Date()
    };

    products[index] = updatedProduct;
    return updatedProduct;
  }

  async deleteProduct(id: string): Promise<boolean> {
    const index = products.findIndex(p => p.id === id);
    
    if (index === -1) {
      return false;
    }

    products.splice(index, 1);
    return true;
  }

  async getCategories(): Promise<string[]> {
    const categoriesSet = new Set(products.map(p => p.category));
    return [...categoriesSet].sort();
  }

  async checkStock(id: string, quantity: number): Promise<boolean> {
    const product = await this.getProductById(id);
    if (!product) {
      return false;
    }
    return product.stock >= quantity;
  }

  async updateStock(id: string, quantity: number): Promise<Product | null> {
    const product = await this.getProductById(id);
    if (!product) {
      return null;
    }

    product.stock = quantity;
    product.updatedAt = new Date();
    return product;
  }

  async bulkUpdatePrices(updates: { id: string; price: number }[]): Promise<number> {
    let updatedCount = 0;

    for (const update of updates) {
      const product = products.find(p => p.id === update.id);
      if (product) {
        product.price = update.price;
        product.updatedAt = new Date();
        updatedCount++;
      }
    }

    return updatedCount;
  }

  resetDatabase(): void {
    products = [
      {
        id: '1',
        name: 'Laptop',
        description: 'High-performance laptop for professionals',
        price: 1299.99,
        currency: 'USD',
        category: 'Electronics',
        stock: 10,
        imageUrl: 'https://example.com/laptop.jpg',
        rating: 4.5,
        reviews: 120,
        createdAt: new Date('2024-01-15'),
        updatedAt: new Date('2024-01-15')
      },
      {
        id: '2',
        name: 'Wireless Mouse',
        description: 'Ergonomic wireless mouse with long battery life',
        price: 29.99,
        currency: 'USD',
        category: 'Electronics',
        stock: 50,
        imageUrl: 'https://example.com/mouse.jpg',
        rating: 4.2,
        reviews: 85,
        createdAt: new Date('2024-01-16'),
        updatedAt: new Date('2024-01-16')
      },
      {
        id: '3',
        name: 'Office Chair',
        description: 'Comfortable ergonomic office chair',
        price: 399.99,
        currency: 'USD',
        category: 'Furniture',
        stock: 15,
        imageUrl: 'https://example.com/chair.jpg',
        rating: 4.7,
        reviews: 200,
        createdAt: new Date('2024-01-17'),
        updatedAt: new Date('2024-01-17')
      }
    ];
    nextId = 4;
  }
}

export const productCrudService = new ProductCrudService();