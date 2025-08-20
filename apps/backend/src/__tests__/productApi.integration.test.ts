import { sign } from 'jsonwebtoken';
import request from 'supertest';

import app from '../index';
import { authService } from '../services/authService';
import { productCrudService } from '../services/productCrudService';
import { TokenPayload } from '../types/user';

const JWT_SECRET = process.env.JWT_SECRET ?? 'development-only-secret-never-use-in-production';

const generateMockToken = (payload: TokenPayload): string => {
  return sign(payload, JWT_SECRET, { expiresIn: '1h' });
};

describe('Product API Integration Tests', () => {
  let adminToken: string;

  beforeEach(() => {
    productCrudService.resetDatabase();
    authService.resetDatabase();

    adminToken = generateMockToken({
      userId: 'admin1',
      email: 'admin@example.com',
      role: 'admin'
    });
  });

  describe('GET /api/products', () => {
    it('should return all products with default pagination', async () => {
      const response = await request(app)
        .get('/api/products')
        .expect(200);

      expect(response.body).toHaveProperty('data');
      expect(response.body).toHaveProperty('pagination');
      expect(response.body.data).toHaveLength(3);
      expect(response.body.pagination).toEqual({
        total: 3,
        page: 1,
        limit: 10,
        pages: 1
      });
    });

    it('should filter products by category', async () => {
      const response = await request(app)
        .get('/api/products?category=Electronics')
        .expect(200);

      expect(response.body.data).toHaveLength(2);
      response.body.data.forEach((product: any) => {
        expect(product.category).toBe('Electronics');
      });
    });

    it('should filter products by price range', async () => {
      const response = await request(app)
        .get('/api/products?minPrice=100&maxPrice=500')
        .expect(200);

      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].name).toBe('Office Chair');
    });

    it('should filter products by stock availability', async () => {
      const response = await request(app)
        .get('/api/products?inStock=true')
        .expect(200);

      expect(response.body.data).toHaveLength(3);
      response.body.data.forEach((product: any) => {
        expect(product.stock).toBeGreaterThan(0);
      });
    });

    it('should search products by name or description', async () => {
      const response = await request(app)
        .get('/api/products?search=wireless')
        .expect(200);

      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].name).toBe('Wireless Mouse');
    });

    it('should handle pagination correctly', async () => {
      const response = await request(app)
        .get('/api/products?page=2&limit=2')
        .expect(200);

      expect(response.body.data).toHaveLength(1);
      expect(response.body.pagination.page).toBe(2);
      expect(response.body.pagination.limit).toBe(2);
    });

    it('should sort products by price ascending', async () => {
      const response = await request(app)
        .get('/api/products?sortBy=price&sortOrder=asc')
        .expect(200);

      const prices = response.body.data.map((p: any) => p.price);
      expect(prices).toEqual([29.99, 399.99, 1299.99]);
    });

    it('should sort products by name descending', async () => {
      const response = await request(app)
        .get('/api/products?sortBy=name&sortOrder=desc')
        .expect(200);

      const names = response.body.data.map((p: any) => p.name);
      expect(names).toEqual(['Wireless Mouse', 'Office Chair', 'Laptop']);
    });
  });

  describe('GET /api/products/:id', () => {
    it('should return a specific product by ID', async () => {
      const response = await request(app)
        .get('/api/products/1')
        .expect(200);

      expect(response.body).toHaveProperty('id', '1');
      expect(response.body).toHaveProperty('name', 'Laptop');
      expect(response.body).toHaveProperty('price', 1299.99);
    });

    it('should return 404 for non-existent product', async () => {
      const response = await request(app)
        .get('/api/products/999')
        .expect(404);

      expect(response.body).toHaveProperty('error', 'Product not found');
    });
  });

  describe('POST /api/products', () => {
    it('should create a new product', async () => {
      const newProduct = {
        name: 'Keyboard',
        description: 'Mechanical gaming keyboard',
        price: 149.99,
        category: 'Electronics',
        stock: 25,
        imageUrl: 'https://example.com/keyboard.jpg'
      };

      const response = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(newProduct)
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body.name).toBe(newProduct.name);
      expect(response.body.price).toBe(newProduct.price);
      expect(response.body.stock).toBe(newProduct.stock);
    });

    it('should validate required fields', async () => {
      const invalidProduct = {
        name: 'Test Product'
      };

      const response = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(invalidProduct)
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('Missing required fields');
    });

    it('should reject negative price', async () => {
      const invalidProduct = {
        name: 'Test Product',
        description: 'Test description',
        price: -10,
        category: 'Test',
        stock: 10
      };

      const response = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(invalidProduct)
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Price must be non-negative');
    });

    it('should reject negative stock', async () => {
      const invalidProduct = {
        name: 'Test Product',
        description: 'Test description',
        price: 100,
        category: 'Test',
        stock: -5
      };

      const response = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(invalidProduct)
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Stock must be non-negative');
    });

    it('should set default values for optional fields', async () => {
      const minimalProduct = {
        name: 'Minimal Product',
        description: 'Minimal description',
        price: 99.99,
        category: 'Test',
        stock: 10
      };

      const response = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(minimalProduct)
        .expect(201);

      expect(response.body.currency).toBe('USD');
      expect(response.body.rating).toBe(0);
      expect(response.body.reviews).toBe(0);
    });
  });

  describe('PUT /api/products/:id', () => {
    it('should update an existing product', async () => {
      const updates = {
        name: 'Updated Laptop',
        price: 999.99,
        stock: 5
      };

      const response = await request(app)
        .put('/api/products/1')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updates)
        .expect(200);

      expect(response.body.name).toBe(updates.name);
      expect(response.body.price).toBe(updates.price);
      expect(response.body.stock).toBe(updates.stock);
      expect(response.body.description).toBe('High-performance laptop for professionals');
    });

    it('should return 404 for non-existent product', async () => {
      const updates = { name: 'Updated Name' };

      const response = await request(app)
        .put('/api/products/999')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updates)
        .expect(404);

      expect(response.body).toHaveProperty('error', 'Product not found');
    });

    it('should reject negative price in update', async () => {
      const updates = { price: -50 };

      const response = await request(app)
        .put('/api/products/1')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updates)
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Price must be non-negative');
    });

    it('should reject negative stock in update', async () => {
      const updates = { stock: -10 };

      const response = await request(app)
        .put('/api/products/1')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updates)
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Stock must be non-negative');
    });

    it('should allow partial updates', async () => {
      const updates = { name: 'Partially Updated Laptop' };

      const response = await request(app)
        .put('/api/products/1')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updates)
        .expect(200);

      expect(response.body.name).toBe(updates.name);
      expect(response.body.price).toBe(1299.99);
      expect(response.body.stock).toBe(10);
    });
  });

  describe('DELETE /api/products/:id', () => {
    it('should delete an existing product', async () => {
      await request(app)
        .delete('/api/products/1')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(204);

      const getResponse = await request(app)
        .get('/api/products/1')
        .expect(404);

      expect(getResponse.body).toHaveProperty('error', 'Product not found');
    });

    it('should return 404 for non-existent product', async () => {
      const response = await request(app)
        .delete('/api/products/999')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(404);

      expect(response.body).toHaveProperty('error', 'Product not found');
    });

    it('should actually remove product from list', async () => {
      await request(app)
        .delete('/api/products/2')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(204);

      const response = await request(app)
        .get('/api/products')
        .expect(200);

      expect(response.body.data).toHaveLength(2);
      expect(response.body.data.find((p: any) => p.id === '2')).toBeUndefined();
    });
  });

  describe('GET /api/products/categories', () => {
    it('should return all unique categories', async () => {
      const response = await request(app)
        .get('/api/products/categories')
        .expect(200);

      expect(response.body).toHaveProperty('categories');
      expect(response.body.categories).toEqual(['Electronics', 'Furniture']);
    });

    it('should update categories list after adding new product', async () => {
      const newProduct = {
        name: 'Book',
        description: 'Programming book',
        price: 49.99,
        category: 'Books',
        stock: 100
      };

      await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(newProduct)
        .expect(201);

      const response = await request(app)
        .get('/api/products/categories')
        .expect(200);

      expect(response.body.categories).toContain('Books');
      expect(response.body.categories).toHaveLength(3);
    });
  });

  describe('GET /api/products/:id/stock', () => {
    it('should check if stock is available for given quantity', async () => {
      const response = await request(app)
        .get('/api/products/1/stock?quantity=5')
        .expect(200);

      expect(response.body).toHaveProperty('available', true);
    });

    it('should return false when stock is insufficient', async () => {
      const response = await request(app)
        .get('/api/products/1/stock?quantity=15')
        .expect(200);

      expect(response.body).toHaveProperty('available', false);
    });

    it('should default to quantity 1 when not specified', async () => {
      const response = await request(app)
        .get('/api/products/1/stock')
        .expect(200);

      expect(response.body).toHaveProperty('available', true);
    });

    it('should reject invalid quantity', async () => {
      const response = await request(app)
        .get('/api/products/1/stock?quantity=0')
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Quantity must be positive');
    });

    it('should return 404 for non-existent product', async () => {
      const response = await request(app)
        .get('/api/products/999/stock?quantity=1')
        .expect(404);

      expect(response.body).toHaveProperty('error', 'Product not found');
    });
  });

  describe('PATCH /api/products/:id/stock', () => {
    it('should update product stock', async () => {
      const response = await request(app)
        .patch('/api/products/1/stock')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ quantity: 20 })
        .expect(200);

      expect(response.body).toHaveProperty('stock', 20);
    });

    it('should return 404 for non-existent product', async () => {
      const response = await request(app)
        .patch('/api/products/999/stock')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ quantity: 10 })
        .expect(404);

      expect(response.body).toHaveProperty('error', 'Product not found');
    });

    it('should reject negative stock value', async () => {
      const response = await request(app)
        .patch('/api/products/1/stock')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ quantity: -5 })
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Valid quantity is required');
    });

    it('should reject missing quantity', async () => {
      const response = await request(app)
        .patch('/api/products/1/stock')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Valid quantity is required');
    });

    it('should allow setting stock to 0', async () => {
      const response = await request(app)
        .patch('/api/products/1/stock')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ quantity: 0 })
        .expect(200);

      expect(response.body).toHaveProperty('stock', 0);
    });
  });

  describe('POST /api/products/bulk-price-update', () => {
    it('should update multiple product prices', async () => {
      const updates = {
        updates: [
          { id: '1', price: 1199.99 },
          { id: '2', price: 39.99 },
          { id: '3', price: 349.99 }
        ]
      };

      const response = await request(app)
        .post('/api/products/bulk-price-update')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updates)
        .expect(200);

      expect(response.body).toHaveProperty('updatedCount', 3);

      const product1 = await request(app).get('/api/products/1');
      expect(product1.body.price).toBe(1199.99);

      const product2 = await request(app).get('/api/products/2');
      expect(product2.body.price).toBe(39.99);
    });

    it('should handle partial updates when some products do not exist', async () => {
      const updates = {
        updates: [
          { id: '1', price: 1099.99 },
          { id: '999', price: 99.99 },
          { id: '2', price: 34.99 }
        ]
      };

      const response = await request(app)
        .post('/api/products/bulk-price-update')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updates)
        .expect(200);

      expect(response.body).toHaveProperty('updatedCount', 2);
    });

    it('should reject empty updates array', async () => {
      const response = await request(app)
        .post('/api/products/bulk-price-update')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ updates: [] })
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Updates array is required');
    });

    it('should reject missing updates field', async () => {
      const response = await request(app)
        .post('/api/products/bulk-price-update')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Updates array is required');
    });

    it('should validate each update item', async () => {
      const updates = {
        updates: [
          { id: '1', price: 100 },
          { price: 50 },
          { id: '3', price: 200 }
        ]
      };

      const response = await request(app)
        .post('/api/products/bulk-price-update')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updates)
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('valid id');
    });

    it('should reject negative prices in bulk update', async () => {
      const updates = {
        updates: [
          { id: '1', price: -100 }
        ]
      };

      const response = await request(app)
        .post('/api/products/bulk-price-update')
        .set('Authorization', `Bearer ${adminToken}`)
        .send(updates)
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('non-negative price');
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid JSON in request body', async () => {
      const response = await request(app)
        .post('/api/products')
        .set('Content-Type', 'application/json')
        .set('Authorization', `Bearer ${adminToken}`)
        .send('{ invalid json }')
        .expect(400);

      expect(response.body).toHaveProperty('status', 'error');
    });

    it('should handle missing Content-Type header', async () => {
      const response = await request(app)
        .post('/api/products')
        .set('Authorization', `Bearer ${adminToken}`)
        .send('plain text')
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });
  });

  describe('Concurrent Operations', () => {
    it('should handle concurrent product creations', async () => {
      const products = [
        {
          name: 'Product A',
          description: 'Description A',
          price: 100,
          category: 'Test',
          stock: 10
        },
        {
          name: 'Product B',
          description: 'Description B',
          price: 200,
          category: 'Test',
          stock: 20
        },
        {
          name: 'Product C',
          description: 'Description C',
          price: 300,
          category: 'Test',
          stock: 30
        }
      ];

      const promises = products.map(product =>
        request(app)
          .post('/api/products')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(product)
      );

      const responses = await Promise.all(promises);

      responses.forEach(response => {
        expect(response.status).toBe(201);
        expect(response.body).toHaveProperty('id');
      });

      const allProducts = await request(app).get('/api/products');
      expect(allProducts.body.data).toHaveLength(6);
    });

    it('should handle concurrent updates to the same product', async () => {
      const updates = [
        { name: 'Update 1' },
        { price: 1500 },
        { stock: 15 }
      ];

      const promises = updates.map(update =>
        request(app)
          .put('/api/products/1')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(update)
      );

      const responses = await Promise.all(promises);

      responses.forEach(response => {
        expect(response.status).toBe(200);
      });

      const finalProduct = await request(app).get('/api/products/1');
      expect(finalProduct.body.stock).toBe(15);
    });
  });
});