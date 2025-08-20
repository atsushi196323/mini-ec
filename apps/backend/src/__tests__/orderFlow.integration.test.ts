import request from 'supertest';

import app from '../index';
import { authService } from '../services/authService';
import { cartService } from '../services/cartService';
import { orderService } from '../services/orderService';
import { paymentService } from '../services/paymentService';
import { productCrudService } from '../services/productCrudService';

describe('Order Processing Flow Integration Tests', () => {
  let userToken: string;
  let adminToken: string;

  beforeEach(async () => {
    // Reset all services
    authService.resetDatabase();
    productCrudService.resetDatabase();
    cartService.resetDatabase();
    orderService.resetDatabase();
    paymentService.resetDatabase();

    // Login as regular user
    const userLogin = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'user@example.com',
        password: 'user123'
      });
    
    userToken = userLogin.body.token;

    // Login as admin
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'admin@example.com',
        password: 'admin123'
      });
    
    adminToken = adminLogin.body.token;
  });

  describe('Complete Order Flow: Cart → Order → Payment → Completion', () => {
    it('should complete full order processing flow successfully', async () => {
      // 1. Get initial cart (should create empty cart)
      const initialCart = await request(app)
        .get('/api/orders/cart')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(initialCart.body.items).toHaveLength(0);
      expect(initialCart.body.totalAmount).toBe(0);

      // 2. Add items to cart
      await request(app)
        .post('/api/orders/cart/items')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          productId: '1',
          quantity: 2
        })
        .expect(200);

      await request(app)
        .post('/api/orders/cart/items')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          productId: '2',
          quantity: 1
        })
        .expect(200);

      // 3. Verify cart contents
      const cartWithItems = await request(app)
        .get('/api/orders/cart')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(cartWithItems.body.items).toHaveLength(2);
      expect(cartWithItems.body.subtotal).toBeGreaterThan(0);
      expect(cartWithItems.body.totalAmount).toBeGreaterThan(cartWithItems.body.subtotal);

      // 4. Update cart item quantity
      await request(app)
        .put('/api/orders/cart/items/1')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ quantity: 3 })
        .expect(200);

      // 5. Apply discount code
      await request(app)
        .post('/api/orders/cart/discount')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ discountCode: 'SAVE10' })
        .expect(200);

      // 6. Validate cart before order
      const cartValidation = await request(app)
        .get('/api/orders/cart/validate')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(cartValidation.body.isValid).toBe(true);

      // 7. Create order
      const orderData = {
        cartId: cartWithItems.body.id,
        shippingAddress: {
          firstName: 'John',
          lastName: 'Doe',
          address1: '123 Main St',
          city: 'New York',
          state: 'NY',
          postalCode: '10001',
          country: 'USA'
        },
        billingAddress: {
          firstName: 'John',
          lastName: 'Doe',
          address1: '123 Main St',
          city: 'New York',
          state: 'NY',
          postalCode: '10001',
          country: 'USA'
        },
        paymentMethod: {
          type: 'credit_card',
          cardNumber: '4111111111111111',
          expiryMonth: '12',
          expiryYear: '2025',
          cvv: '123',
          cardHolderName: 'John Doe'
        },
        notes: 'Test order'
      };

      const orderResponse = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${userToken}`)
        .send(orderData)
        .expect(201);

      expect(orderResponse.body).toHaveProperty('id');
      expect(orderResponse.body).toHaveProperty('orderNumber');
      expect(orderResponse.body.status).toBe('pending');
      expect(orderResponse.body.paymentStatus).toBe('pending');
      expect(orderResponse.body.items).toHaveLength(2);

      const orderId = orderResponse.body.id;

      // 8. Verify cart is cleared after order creation
      const clearedCart = await request(app)
        .get('/api/orders/cart')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(clearedCart.body.items).toHaveLength(0);

      // 9. Process payment
      const paymentResponse = await request(app)
        .post(`/api/orders/${orderId}/payment`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(paymentResponse.body.payment.success).toBe(true);
      expect(paymentResponse.body.payment.status).toBe('completed');
      expect(paymentResponse.body.order.paymentStatus).toBe('completed');
      expect(paymentResponse.body.order.status).toBe('confirmed');

      // 10. Verify order details
      const finalOrder = await request(app)
        .get(`/api/orders/${orderId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(finalOrder.body.status).toBe('confirmed');
      expect(finalOrder.body.paymentStatus).toBe('completed');
      expect(finalOrder.body.paymentId).toBeTruthy();

      // 11. Verify stock was reduced
      const product1 = await request(app)
        .get('/api/products/1')
        .expect(200);

      expect(product1.body.stock).toBe(7); // Original 10 - 3 ordered

      const product2 = await request(app)
        .get('/api/products/2')
        .expect(200);

      expect(product2.body.stock).toBe(49); // Original 50 - 1 ordered
    });

    it('should handle payment failure and restore stock', async () => {
      // Add items to cart
      await request(app)
        .post('/api/orders/cart/items')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          productId: '1',
          quantity: 2
        })
        .expect(200);

      // Create order
      const orderData = {
        cartId: '1',
        shippingAddress: {
          firstName: 'John',
          lastName: 'Doe',
          address1: '123 Main St',
          city: 'New York',
          state: 'NY',
          postalCode: '10001',
          country: 'USA'
        },
        billingAddress: {
          firstName: 'John',
          lastName: 'Doe',
          address1: '123 Main St',
          city: 'New York',
          state: 'NY',
          postalCode: '10001',
          country: 'USA'
        },
        paymentMethod: {
          type: 'credit_card',
          cardNumber: '4111111111110000', // Test card that fails
          expiryMonth: '12',
          expiryYear: '2025',
          cvv: '123',
          cardHolderName: 'John Doe'
        }
      };

      const orderResponse = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${userToken}`)
        .send(orderData)
        .expect(201);

      const orderId = orderResponse.body.id;

      // Check initial stock reduction
      const productAfterOrder = await request(app)
        .get('/api/products/1')
        .expect(200);

      expect(productAfterOrder.body.stock).toBe(8); // 10 - 2

      // Process payment (should fail)
      const paymentResponse = await request(app)
        .post(`/api/orders/${orderId}/payment`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(paymentResponse.body.payment.success).toBe(false);
      expect(paymentResponse.body.payment.status).toBe('failed');
      expect(paymentResponse.body.order.paymentStatus).toBe('failed');
      expect(paymentResponse.body.order.status).toBe('cancelled');

      // Verify stock was restored
      const productAfterFailure = await request(app)
        .get('/api/products/1')
        .expect(200);

      expect(productAfterFailure.body.stock).toBe(10); // Stock restored
    });

    it('should handle order cancellation and stock restoration', async () => {
      // Create and confirm order
      await request(app)
        .post('/api/orders/cart/items')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          productId: '1',
          quantity: 3
        })
        .expect(200);

      const orderData = {
        cartId: '1',
        shippingAddress: {
          firstName: 'John',
          lastName: 'Doe',
          address1: '123 Main St',
          city: 'New York',
          state: 'NY',
          postalCode: '10001',
          country: 'USA'
        },
        billingAddress: {
          firstName: 'John',
          lastName: 'Doe',
          address1: '123 Main St',
          city: 'New York',
          state: 'NY',
          postalCode: '10001',
          country: 'USA'
        },
        paymentMethod: {
          type: 'credit_card',
          cardNumber: '4111111111111111',
          expiryMonth: '12',
          expiryYear: '2025',
          cvv: '123',
          cardHolderName: 'John Doe'
        }
      };

      const orderResponse = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${userToken}`)
        .send(orderData)
        .expect(201);

      const orderId = orderResponse.body.id;

      // Verify stock reduction
      const productAfterOrder = await request(app)
        .get('/api/products/1')
        .expect(200);

      expect(productAfterOrder.body.stock).toBe(7); // 10 - 3

      // Cancel order
      await request(app)
        .post(`/api/orders/${orderId}/cancel`)
        .set('Authorization', `Bearer ${userToken}`)
        .send({ reason: 'Customer requested cancellation' })
        .expect(200);

      // Verify order status
      const cancelledOrder = await request(app)
        .get(`/api/orders/${orderId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(cancelledOrder.body.status).toBe('cancelled');

      // Verify stock restoration
      const productAfterCancellation = await request(app)
        .get('/api/products/1')
        .expect(200);

      expect(productAfterCancellation.body.stock).toBe(10); // Stock restored
    });
  });

  describe('Cart Management Flow', () => {
    it('should handle complex cart operations', async () => {
      // Add multiple items
      await request(app)
        .post('/api/orders/cart/items')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ productId: '1', quantity: 2 })
        .expect(200);

      await request(app)
        .post('/api/orders/cart/items')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ productId: '2', quantity: 3 })
        .expect(200);

      await request(app)
        .post('/api/orders/cart/items')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ productId: '3', quantity: 1 })
        .expect(200);

      // Update quantities
      await request(app)
        .put('/api/orders/cart/items/1')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ quantity: 5 })
        .expect(200);

      // Remove item
      await request(app)
        .delete('/api/orders/cart/items/3')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      // Apply discount
      await request(app)
        .post('/api/orders/cart/discount')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ discountCode: 'FREESHIP' })
        .expect(200);

      // Verify final cart state
      const finalCart = await request(app)
        .get('/api/orders/cart')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(finalCart.body.items).toHaveLength(2);
      expect(finalCart.body.shippingCost).toBe(0); // Free shipping applied
      const item = finalCart.body.items.find((item: { productId: string }) => item.productId === '1');
      expect(item?.quantity).toBe(5);
    });

    it('should handle stock validation during cart operations', async () => {
      // Try to add more items than available stock
      const response = await request(app)
        .post('/api/orders/cart/items')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ productId: '2', quantity: 100 }) // More than stock (50)
        .expect(400);

      expect(response.body.error).toContain('stock');

      // Add valid quantity
      await request(app)
        .post('/api/orders/cart/items')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ productId: '2', quantity: 10 })
        .expect(200);

      // Try to update to exceed stock
      const updateResponse = await request(app)
        .put('/api/orders/cart/items/2')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ quantity: 100 })
        .expect(400);

      expect(updateResponse.body.error).toContain('stock');
    });

    it('should handle discount code validation', async () => {
      // Add items to cart
      await request(app)
        .post('/api/orders/cart/items')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ productId: '1', quantity: 1 })
        .expect(200);

      // Try invalid discount code
      await request(app)
        .post('/api/orders/cart/discount')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ discountCode: 'INVALID' })
        .expect(400);

      // Check current cart total first
      const currentCart = await request(app)
        .get('/api/orders/cart')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      // Only test minimum amount if cart is below $50
      if (currentCart.body.subtotal < 50) {
        // Try discount with minimum amount requirement
        await request(app)
          .post('/api/orders/cart/discount')
          .set('Authorization', `Bearer ${userToken}`)
          .send({ discountCode: 'SAVE10' }) // Requires $50 minimum
          .expect(400);
      }

      // Add more items to meet minimum
      await request(app)
        .post('/api/orders/cart/items')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ productId: '2', quantity: 2 })
        .expect(200);

      // Apply discount successfully
      await request(app)
        .post('/api/orders/cart/discount')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ discountCode: 'SAVE10' })
        .expect(200);
    });
  });

  describe('Order Management Flow', () => {
    let orderId: string;

    beforeEach(async () => {
      // Create a test order
      await request(app)
        .post('/api/orders/cart/items')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ productId: '1', quantity: 2 })
        .expect(200);

      const orderData = {
        cartId: '1',
        shippingAddress: {
          firstName: 'John',
          lastName: 'Doe',
          address1: '123 Main St',
          city: 'New York',
          state: 'NY',
          postalCode: '10001',
          country: 'USA'
        },
        billingAddress: {
          firstName: 'John',
          lastName: 'Doe',
          address1: '123 Main St',
          city: 'New York',
          state: 'NY',
          postalCode: '10001',
          country: 'USA'
        },
        paymentMethod: {
          type: 'credit_card',
          cardNumber: '4111111111111111',
          expiryMonth: '12',
          expiryYear: '2025',
          cvv: '123',
          cardHolderName: 'John Doe'
        }
      };

      const orderResponse = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${userToken}`)
        .send(orderData)
        .expect(201);

      orderId = orderResponse.body.id;
    });

    it('should allow admin to update order status', async () => {
      // Process payment first
      await request(app)
        .post(`/api/orders/${orderId}/payment`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      // Admin updates order status
      await request(app)
        .put(`/api/orders/${orderId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'processing' })
        .expect(200);

      // Verify status update
      const updatedOrder = await request(app)
        .get(`/api/orders/${orderId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(updatedOrder.body.status).toBe('processing');
    });

    it('should prevent invalid status transitions', async () => {
      // Try to update from pending to shipped (invalid transition)
      const response = await request(app)
        .put(`/api/orders/${orderId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ status: 'shipped' })
        .expect(400);

      expect(response.body.error).toContain('Invalid status transition');
    });

    it('should allow order refund by admin', async () => {
      // Process payment first
      await request(app)
        .post(`/api/orders/${orderId}/payment`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      // Admin processes refund
      await request(app)
        .post(`/api/orders/${orderId}/refund`)
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      // Verify order status
      const refundedOrder = await request(app)
        .get(`/api/orders/${orderId}`)
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(refundedOrder.body.status).toBe('refunded');
    });

    it('should get user orders with pagination', async () => {
      // Create multiple orders
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post('/api/orders/cart/items')
          .set('Authorization', `Bearer ${userToken}`)
          .send({ productId: '1', quantity: 1 })
          .expect(200);

        await request(app)
          .post('/api/orders')
          .set('Authorization', `Bearer ${userToken}`)
          .send({
            cartId: '1',
            shippingAddress: {
              firstName: 'John',
              lastName: 'Doe',
              address1: '123 Main St',
              city: 'New York',
              state: 'NY',
              postalCode: '10001',
              country: 'USA'
            },
            billingAddress: {
              firstName: 'John',
              lastName: 'Doe',
              address1: '123 Main St',
              city: 'New York',
              state: 'NY',
              postalCode: '10001',
              country: 'USA'
            },
            paymentMethod: {
              type: 'credit_card',
              cardNumber: '4111111111111111',
              expiryMonth: '12',
              expiryYear: '2025',
              cvv: '123',
              cardHolderName: 'John Doe'
            }
          })
          .expect(201);
      }

      // Get orders with pagination
      const ordersResponse = await request(app)
        .get('/api/orders/my-orders?page=1&limit=3')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(ordersResponse.body.orders).toHaveLength(3);
      expect(ordersResponse.body.total).toBe(6); // Including the one from beforeEach
      expect(ordersResponse.body.pages).toBe(2);
    });
  });

  describe('Payment Processing Flow', () => {
    it('should handle different payment methods', async () => {
      const paymentMethods = [
        {
          type: 'credit_card',
          cardNumber: '4111111111111111',
          expiryMonth: '12',
          expiryYear: '2025',
          cvv: '123',
          cardHolderName: 'John Doe'
        },
        {
          type: 'paypal',
          paypalEmail: 'test@paypal.com'
        },
        {
          type: 'bank_transfer',
          bankAccount: '1234567890'
        }
      ];

      for (const paymentMethod of paymentMethods) {
        // Add item to cart
        await request(app)
          .post('/api/orders/cart/items')
          .set('Authorization', `Bearer ${userToken}`)
          .send({ productId: '1', quantity: 1 })
          .expect(200);

        // Create order
        const orderResponse = await request(app)
          .post('/api/orders')
          .set('Authorization', `Bearer ${userToken}`)
          .send({
            cartId: '1',
            shippingAddress: {
              firstName: 'John',
              lastName: 'Doe',
              address1: '123 Main St',
              city: 'New York',
              state: 'NY',
              postalCode: '10001',
              country: 'USA'
            },
            billingAddress: {
              firstName: 'John',
              lastName: 'Doe',
              address1: '123 Main St',
              city: 'New York',
              state: 'NY',
              postalCode: '10001',
              country: 'USA'
            },
            paymentMethod
          })
          .expect(201);

        // Process payment
        const paymentResponse = await request(app)
          .post(`/api/orders/${orderResponse.body.id}/payment`)
          .set('Authorization', `Bearer ${userToken}`)
          .expect(200);

        expect(paymentResponse.body.payment.success).toBe(true);
        expect(paymentResponse.body.payment.status).toBe('completed');
      }
    });

    it('should handle payment validation errors', async () => {
      // Add item to cart
      await request(app)
        .post('/api/orders/cart/items')
        .set('Authorization', `Bearer ${userToken}`)
        .send({ productId: '1', quantity: 1 })
        .expect(200);

      // Create order with missing payment method
      const response = await request(app)
        .post('/api/orders')
        .set('Authorization', `Bearer ${userToken}`)
        .send({
          cartId: '1',
          shippingAddress: {
            firstName: 'John',
            lastName: 'Doe',
            address1: '123 Main St',
            city: 'New York',
            state: 'NY',
            postalCode: '10001',
            country: 'USA'
          },
          billingAddress: {
            firstName: 'John',
            lastName: 'Doe',
            address1: '123 Main St',
            city: 'New York',
            state: 'NY',
            postalCode: '10001',
            country: 'USA'
          }
          // Missing paymentMethod entirely
        })
        .expect(400);

      expect(response.body.error).toContain('payment method');
    });
  });

  describe('Error Handling and Edge Cases', () => {
    it('should handle concurrent order creation', async () => {
      // Add limited stock item
      await request(app)
        .patch('/api/products/1/stock')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ quantity: 2 })
        .expect(200);

      // Multiple users try to order the same item
      const orderPromises = Array.from({length: 3}).fill(null).map(async () => {
        await request(app)
          .post('/api/orders/cart/items')
          .set('Authorization', `Bearer ${userToken}`)
          .send({ productId: '1', quantity: 2 })
          .expect(200);

        return request(app)
          .post('/api/orders')
          .set('Authorization', `Bearer ${userToken}`)
          .send({
            cartId: '1',
            shippingAddress: {
              firstName: 'John',
              lastName: 'Doe',
              address1: '123 Main St',
              city: 'New York',
              state: 'NY',
              postalCode: '10001',
              country: 'USA'
            },
            billingAddress: {
              firstName: 'John',
              lastName: 'Doe',
              address1: '123 Main St',
              city: 'New York',
              state: 'NY',
              postalCode: '10001',
              country: 'USA'
            },
            paymentMethod: {
              type: 'credit_card',
              cardNumber: '4111111111111111',
              expiryMonth: '12',
              expiryYear: '2025',
              cvv: '123',
              cardHolderName: 'John Doe'
            }
          });
      });

      const results = await Promise.allSettled(orderPromises);
      
      // Only one should succeed due to stock constraints
      const successfulOrders = results.filter(result => 
        result.status === 'fulfilled' && result.value.status === 201
      );
      
      expect(successfulOrders).toHaveLength(1);
    });

    it('should handle order summary statistics', async () => {
      // Create multiple completed orders
      for (let i = 0; i < 3; i++) {
        await request(app)
          .post('/api/orders/cart/items')
          .set('Authorization', `Bearer ${userToken}`)
          .send({ productId: '1', quantity: 1 })
          .expect(200);

        const orderResponse = await request(app)
          .post('/api/orders')
          .set('Authorization', `Bearer ${userToken}`)
          .send({
            cartId: '1',
            shippingAddress: {
              firstName: 'John',
              lastName: 'Doe',
              address1: '123 Main St',
              city: 'New York',
              state: 'NY',
              postalCode: '10001',
              country: 'USA'
            },
            billingAddress: {
              firstName: 'John',
              lastName: 'Doe',
              address1: '123 Main St',
              city: 'New York',
              state: 'NY',
              postalCode: '10001',
              country: 'USA'
            },
            paymentMethod: {
              type: 'credit_card',
              cardNumber: '4111111111111111',
              expiryMonth: '12',
              expiryYear: '2025',
              cvv: '123',
              cardHolderName: 'John Doe'
            }
          })
          .expect(201);

        // Process payment and update status
        await request(app)
          .post(`/api/orders/${orderResponse.body.id}/payment`)
          .set('Authorization', `Bearer ${userToken}`)
          .expect(200);

        await request(app)
          .put(`/api/orders/${orderResponse.body.id}`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ status: 'delivered' })
          .expect(200);
      }

      // Get user summary
      const userSummary = await request(app)
        .get('/api/orders/summary')
        .set('Authorization', `Bearer ${userToken}`)
        .expect(200);

      expect(userSummary.body.orderCount).toBe(3);
      expect(userSummary.body.totalRevenue).toBeGreaterThan(0);
      expect(userSummary.body.averageOrderValue).toBeGreaterThan(0);
      expect(userSummary.body.topProducts).toHaveLength(1);

      // Get admin summary (all orders)
      const adminSummary = await request(app)
        .get('/api/orders/summary')
        .set('Authorization', `Bearer ${adminToken}`)
        .expect(200);

      expect(adminSummary.body.orderCount).toBe(3);
    });
  });
});