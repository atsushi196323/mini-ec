import { sign, verify, decode } from 'jsonwebtoken';
import request from 'supertest';

import app from '../index';
import { authService } from '../services/authService';
import { productCrudService } from '../services/productCrudService';

const JWT_SECRET = process.env.JWT_SECRET ?? 'your-secret-key-change-in-production';

const generateMockToken = (payload) => {
  return sign(payload, JWT_SECRET, { expiresIn: '1h' });
};

const generateExpiredToken = (payload) => {
  return sign(payload, JWT_SECRET, { expiresIn: '-1h' });
};

const generateInvalidToken = () => {
  return sign({ userId: '999' }, 'wrong-secret', { expiresIn: '1h' });
};

describe('Authentication API Integration Tests', () => {
  beforeEach(() => {
    authService.resetDatabase();
    productCrudService.resetDatabase();
  });

  describe('POST /api/auth/register', () => {
    it('should register a new user successfully', async () => {
      const newUser = {
        email: 'newuser@example.com',
        password: 'password123',
        name: 'New User'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(newUser)
        .expect(201);

      expect(response.body).toHaveProperty('user');
      expect(response.body).toHaveProperty('token');
      expect(response.body).toHaveProperty('refreshToken');
      expect(response.body.user.email).toBe(newUser.email);
      expect(response.body.user.name).toBe(newUser.name);
      expect(response.body.user.role).toBe('user');
      expect(response.body.user).not.toHaveProperty('password');
    });

    it('should validate required fields', async () => {
      const invalidUser = {
        email: 'test@example.com'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(invalidUser)
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('Email, password, and name are required');
    });

    it('should validate email format', async () => {
      const invalidUser = {
        email: 'invalid-email',
        password: 'password123',
        name: 'Test User'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(invalidUser)
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Invalid email format');
    });

    it('should validate password length', async () => {
      const invalidUser = {
        email: 'test@example.com',
        password: '123',
        name: 'Test User'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(invalidUser)
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Password must be at least 6 characters');
    });

    it('should reject duplicate email', async () => {
      const userData = {
        email: 'admin@example.com',
        password: 'password123',
        name: 'Admin User'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(userData)
        .expect(409);

      expect(response.body).toHaveProperty('error', 'Email already registered');
    });

    it('should return valid JWT tokens', async () => {
      const newUser = {
        email: 'newuser@example.com',
        password: 'password123',
        name: 'New User'
      };

      const response = await request(app)
        .post('/api/auth/register')
        .send(newUser)
        .expect(201);

      const decodedToken = verify(response.body.token, JWT_SECRET);
      expect(decodedToken).toHaveProperty('userId');
      expect(decodedToken).toHaveProperty('email', newUser.email);
      expect(decodedToken).toHaveProperty('role', 'user');
    });
  });

  describe('POST /api/auth/login', () => {
    it('should login with valid credentials', async () => {
      const credentials = {
        email: 'admin@example.com',
        password: 'admin123'
      };

      const response = await request(app)
        .post('/api/auth/login')
        .send(credentials)
        .expect(200);

      expect(response.body).toHaveProperty('user');
      expect(response.body).toHaveProperty('token');
      expect(response.body).toHaveProperty('refreshToken');
      expect(response.body.user.email).toBe(credentials.email);
      expect(response.body.user.role).toBe('admin');
    });

    it('should reject invalid email', async () => {
      const credentials = {
        email: 'nonexistent@example.com',
        password: 'password123'
      };

      const response = await request(app)
        .post('/api/auth/login')
        .send(credentials)
        .expect(401);

      expect(response.body).toHaveProperty('error', 'Invalid email or password');
    });

    it('should reject invalid password', async () => {
      const credentials = {
        email: 'admin@example.com',
        password: 'wrongpassword'
      };

      const response = await request(app)
        .post('/api/auth/login')
        .send(credentials)
        .expect(401);

      expect(response.body).toHaveProperty('error', 'Invalid email or password');
    });

    it('should validate required fields', async () => {
      const credentials = {
        email: 'admin@example.com'
      };

      const response = await request(app)
        .post('/api/auth/login')
        .send(credentials)
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Email and password are required');
    });
  });

  describe('POST /api/auth/refresh', () => {
    let refreshToken;

    beforeEach(async () => {
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'admin@example.com',
          password: 'admin123'
        });
      
      refreshToken = loginResponse.body.refreshToken;
    });

    it('should refresh token with valid refresh token', async () => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken })
        .expect(200);

      expect(response.body).toHaveProperty('token');
      expect(response.body).toHaveProperty('refreshToken');
      
      const decodedNewToken = decode(response.body.token);
      const decodedOldToken = decode(refreshToken);
      
      expect(decodedNewToken?.iat).toBeGreaterThanOrEqual(decodedOldToken?.iat ?? 0);
    });

    it('should reject invalid refresh token', async () => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: 'invalid-token' })
        .expect(403);

      expect(response.body).toHaveProperty('error', 'Invalid or expired refresh token');
    });

    it('should reject missing refresh token', async () => {
      const response = await request(app)
        .post('/api/auth/refresh')
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Refresh token is required');
    });
  });

  describe('GET /api/auth/profile', () => {
    let token;

    beforeEach(async () => {
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'admin@example.com',
          password: 'admin123'
        });
      
      token = loginResponse.body.token;
    });

    it('should get user profile with valid token', async () => {
      const response = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('email', 'admin@example.com');
      expect(response.body).toHaveProperty('name', 'Admin User');
      expect(response.body).toHaveProperty('role', 'admin');
      expect(response.body).not.toHaveProperty('password');
    });

    it('should reject request without token', async () => {
      const response = await request(app)
        .get('/api/auth/profile')
        .expect(401);

      expect(response.body).toHaveProperty('error', 'Access token required');
    });

    it('should reject request with invalid token', async () => {
      const invalidToken = generateInvalidToken();

      const response = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${invalidToken}`)
        .expect(403);

      expect(response.body).toHaveProperty('error', 'Invalid token');
    });

    it('should reject request with expired token', async () => {
      const expiredToken = generateExpiredToken({
        userId: '1',
        email: 'admin@example.com',
        role: 'admin'
      });

      const response = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${expiredToken}`)
        .expect(401);

      expect(response.body).toHaveProperty('error', 'Token expired');
    });
  });

  describe('PUT /api/auth/profile', () => {
    let token;

    beforeEach(async () => {
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'user@example.com',
          password: 'user123'
        });
      
      token = loginResponse.body.token;
    });

    it('should update user profile', async () => {
      const updates = {
        name: 'Updated User',
        email: 'updated@example.com'
      };

      const response = await request(app)
        .put('/api/auth/profile')
        .set('Authorization', `Bearer ${token}`)
        .send(updates)
        .expect(200);

      expect(response.body.name).toBe(updates.name);
      expect(response.body.email).toBe(updates.email);
    });

    it('should validate email format', async () => {
      const updates = {
        email: 'invalid-email'
      };

      const response = await request(app)
        .put('/api/auth/profile')
        .set('Authorization', `Bearer ${token}`)
        .send(updates)
        .expect(400);

      expect(response.body).toHaveProperty('error', 'Invalid email format');
    });

    it('should reject duplicate email', async () => {
      const updates = {
        email: 'admin@example.com'
      };

      const response = await request(app)
        .put('/api/auth/profile')
        .set('Authorization', `Bearer ${token}`)
        .send(updates)
        .expect(409);

      expect(response.body).toHaveProperty('error', 'Email already in use');
    });
  });

  describe('POST /api/auth/change-password', () => {
    let token;

    beforeEach(async () => {
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'user@example.com',
          password: 'user123'
        });
      
      token = loginResponse.body.token;
    });

    it('should change password with valid credentials', async () => {
      const passwordData = {
        oldPassword: 'user123',
        newPassword: 'newpassword123'
      };

      const response = await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${token}`)
        .send(passwordData)
        .expect(200);

      expect(response.body).toHaveProperty('message', 'Password changed successfully');
    });

    it('should reject invalid old password', async () => {
      const passwordData = {
        oldPassword: 'wrongpassword',
        newPassword: 'newpassword123'
      };

      const response = await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${token}`)
        .send(passwordData)
        .expect(401);

      expect(response.body).toHaveProperty('error', 'Invalid old password');
    });

    it('should validate new password length', async () => {
      const passwordData = {
        oldPassword: 'user123',
        newPassword: '123'
      };

      const response = await request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${token}`)
        .send(passwordData)
        .expect(400);

      expect(response.body).toHaveProperty('error', 'New password must be at least 6 characters');
    });
  });

  describe('POST /api/auth/logout', () => {
    let token;
    let refreshToken;

    beforeEach(async () => {
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'user@example.com',
          password: 'user123'
        });
      
      token = loginResponse.body.token;
      refreshToken = loginResponse.body.refreshToken;
    });

    it('should logout successfully', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${token}`)
        .send({ refreshToken })
        .expect(200);

      expect(response.body).toHaveProperty('message', 'Logged out successfully');
    });

    it('should logout even without refresh token', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${token}`)
        .send({})
        .expect(200);

      expect(response.body).toHaveProperty('message', 'Logged out successfully');
    });
  });

  describe('Protected Product Routes', () => {
    let adminToken;
    let userToken;

    beforeEach(async () => {
      const adminLogin = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'admin@example.com',
          password: 'admin123'
        });
      
      const userLogin = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'user@example.com',
          password: 'user123'
        });

      adminToken = adminLogin.body.token;
      userToken = userLogin.body.token;
    });

    describe('Admin-only Product Operations', () => {
      it('should allow admin to create product', async () => {
        const newProduct = {
          name: 'Test Product',
          description: 'Test description',
          price: 99.99,
          category: 'Test',
          stock: 10
        };

        const response = await request(app)
          .post('/api/products')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(newProduct)
          .expect(201);

        expect(response.body.name).toBe(newProduct.name);
      });

      it('should reject user from creating product', async () => {
        const newProduct = {
          name: 'Test Product',
          description: 'Test description',
          price: 99.99,
          category: 'Test',
          stock: 10
        };

        const response = await request(app)
          .post('/api/products')
          .set('Authorization', `Bearer ${userToken}`)
          .send(newProduct)
          .expect(403);

        expect(response.body).toHaveProperty('error', 'Admin access required');
      });

      it('should reject unauthenticated user from creating product', async () => {
        const newProduct = {
          name: 'Test Product',
          description: 'Test description',
          price: 99.99,
          category: 'Test',
          stock: 10
        };

        const response = await request(app)
          .post('/api/products')
          .send(newProduct)
          .expect(401);

        expect(response.body).toHaveProperty('error', 'Access token required');
      });

      it('should allow admin to update product', async () => {
        const updates = {
          name: 'Updated Product',
          price: 199.99
        };

        const response = await request(app)
          .put('/api/products/1')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(updates)
          .expect(200);

        expect(response.body.name).toBe(updates.name);
        expect(response.body.price).toBe(updates.price);
      });

      it('should reject user from updating product', async () => {
        const updates = {
          name: 'Updated Product'
        };

        const response = await request(app)
          .put('/api/products/1')
          .set('Authorization', `Bearer ${userToken}`)
          .send(updates)
          .expect(403);

        expect(response.body).toHaveProperty('error', 'Admin access required');
      });

      it('should allow admin to delete product', async () => {
        await request(app)
          .delete('/api/products/1')
          .set('Authorization', `Bearer ${adminToken}`)
          .expect(204);
      });

      it('should reject user from deleting product', async () => {
        const response = await request(app)
          .delete('/api/products/1')
          .set('Authorization', `Bearer ${userToken}`)
          .expect(403);

        expect(response.body).toHaveProperty('error', 'Admin access required');
      });

      it('should allow admin to update stock', async () => {
        const response = await request(app)
          .patch('/api/products/1/stock')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ quantity: 20 })
          .expect(200);

        expect(response.body.stock).toBe(20);
      });

      it('should reject user from updating stock', async () => {
        const response = await request(app)
          .patch('/api/products/1/stock')
          .set('Authorization', `Bearer ${userToken}`)
          .send({ quantity: 20 })
          .expect(403);

        expect(response.body).toHaveProperty('error', 'Admin access required');
      });

      it('should allow admin to bulk update prices', async () => {
        const updates = {
          updates: [
            { id: '1', price: 999.99 },
            { id: '2', price: 49.99 }
          ]
        };

        const response = await request(app)
          .post('/api/products/bulk-price-update')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(updates)
          .expect(200);

        expect(response.body.updatedCount).toBe(2);
      });

      it('should reject user from bulk updating prices', async () => {
        const updates = {
          updates: [
            { id: '1', price: 999.99 }
          ]
        };

        const response = await request(app)
          .post('/api/products/bulk-price-update')
          .set('Authorization', `Bearer ${userToken}`)
          .send(updates)
          .expect(403);

        expect(response.body).toHaveProperty('error', 'Admin access required');
      });
    });

    describe('Public Product Routes', () => {
      it('should allow unauthenticated access to product list', async () => {
        const response = await request(app)
          .get('/api/products')
          .expect(200);

        expect(response.body).toHaveProperty('data');
        expect(response.body).toHaveProperty('pagination');
      });

      it('should allow unauthenticated access to product details', async () => {
        const response = await request(app)
          .get('/api/products/1')
          .expect(200);

        expect(response.body).toHaveProperty('id', '1');
      });

      it('should allow unauthenticated access to categories', async () => {
        const response = await request(app)
          .get('/api/products/categories')
          .expect(200);

        expect(response.body).toHaveProperty('categories');
      });

      it('should allow unauthenticated access to stock check', async () => {
        const response = await request(app)
          .get('/api/products/1/stock?quantity=5')
          .expect(200);

        expect(response.body).toHaveProperty('available');
      });
    });
  });

  describe('Token Validation Edge Cases', () => {
    it('should handle malformed Authorization header', async () => {
      const response = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', 'InvalidFormat')
        .expect(401);

      expect(response.body).toHaveProperty('error', 'Access token required');
    });

    it('should handle Authorization header without Bearer prefix', async () => {
      const token = generateMockToken({
        userId: '1',
        email: 'admin@example.com',
        role: 'admin'
      });

      const response = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', token)
        .expect(401);

      expect(response.body).toHaveProperty('error', 'Access token required');
    });

    it('should handle token with missing user', async () => {
      const token = generateMockToken({
        userId: '999',
        email: 'nonexistent@example.com',
        role: 'user'
      });

      const response = await request(app)
        .get('/api/auth/profile')
        .set('Authorization', `Bearer ${token}`)
        .expect(404);

      expect(response.body).toHaveProperty('error', 'User not found');
    });

    it('should handle concurrent logins', async () => {
      const credentials = {
        email: 'admin@example.com',
        password: 'admin123'
      };

      const promises = Array.from({length: 5}).fill(null).map(() =>
        request(app)
          .post('/api/auth/login')
          .send(credentials)
      );

      const responses = await Promise.all(promises);

      responses.forEach(response => {
        expect(response.status).toBe(200);
        expect(response.body).toHaveProperty('token');
        expect(response.body).toHaveProperty('refreshToken');
      });
    });
  });
});