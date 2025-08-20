import { type Request, type Response, type NextFunction } from 'express';

import { cartService } from '../services/cartService';
import { orderService } from '../services/orderService';
import { paymentService } from '../services/paymentService';
import { 
  type AddToCartDto, 
  type UpdateCartItemDto, 
  type ApplyDiscountDto, 
  type CreateOrderDto, 
  type UpdateOrderDto,
  type PaymentRequest 
} from '../types/order';

export class OrderController {
  // Cart operations
  async getCart(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      let cart = await cartService.getCart(req.user.userId);
      if (!cart) {
        cart = await cartService.createCart(req.user.userId);
      }

      res.json(cart);
    } catch (error) {
      next(error);
    }
  }

  async addToCart(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const dto: AddToCartDto = req.body;

      if (!dto.productId || !dto.quantity || dto.quantity <= 0) {
        res.status(400).json({ error: 'Valid product ID and quantity are required' });
        return;
      }

      const cart = await cartService.addToCart(req.user.userId, dto);
      res.json(cart);
    } catch (error: any) {
      if (error.message.includes('not found') || error.message.includes('stock')) {
        res.status(400).json({ error: error.message });
        return;
      }
      next(error);
    }
  }

  async updateCartItem(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const { productId } = req.params;
      const dto: UpdateCartItemDto = req.body;

      if (dto.quantity === undefined || dto.quantity < 0) {
        res.status(400).json({ error: 'Valid quantity is required' });
        return;
      }

      const cart = await cartService.updateCartItem(req.user.userId, productId, dto);
      res.json(cart);
    } catch (error: any) {
      if (error.message.includes('not found') || error.message.includes('stock')) {
        res.status(400).json({ error: error.message });
        return;
      }
      next(error);
    }
  }

  async removeFromCart(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const { productId } = req.params;
      const cart = await cartService.removeFromCart(req.user.userId, productId);
      res.json(cart);
    } catch (error: any) {
      if (error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
        return;
      }
      next(error);
    }
  }

  async clearCart(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const cart = await cartService.clearCart(req.user.userId);
      res.json(cart);
    } catch (error: any) {
      if (error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
        return;
      }
      next(error);
    }
  }

  async applyDiscountCode(req: Request, res: Response, _next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const dto: ApplyDiscountDto = req.body;

      if (!dto.discountCode) {
        res.status(400).json({ error: 'Discount code is required' });
        return;
      }

      const cart = await cartService.applyDiscountCode(req.user.userId, dto);
      res.json(cart);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  async removeDiscountCode(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const cart = await cartService.removeDiscountCode(req.user.userId);
      res.json(cart);
    } catch (error: any) {
      if (error.message.includes('not found')) {
        res.status(404).json({ error: error.message });
        return;
      }
      next(error);
    }
  }

  async validateCart(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const validation = await cartService.validateCart(req.user.userId);
      res.json(validation);
    } catch (error) {
      next(error);
    }
  }

  // Order operations
  async createOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const dto: CreateOrderDto = req.body;

      // Validate required fields
      if (!dto.shippingAddress || !dto.billingAddress || !dto.paymentMethod) {
        res.status(400).json({ error: 'Shipping address, billing address, and payment method are required' });
        return;
      }

      const order = await orderService.createOrder(req.user.userId, dto);
      res.status(201).json(order);
    } catch (error: any) {
      if (error.message.includes('not found') || 
          error.message.includes('empty') || 
          error.message.includes('stock') ||
          error.message.includes('validation')) {
        res.status(400).json({ error: error.message });
        return;
      }
      next(error);
    }
  }

  async processPayment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const { orderId } = req.params;

      // Get and validate order
      const order = await orderService.getOrder(orderId);
      if (!order) {
        res.status(404).json({ error: 'Order not found' });
        return;
      }

      if (order.userId !== req.user.userId && req.user.role !== 'admin') {
        res.status(403).json({ error: 'Access denied' });
        return;
      }

      // Validate order for payment
      const validation = await orderService.validateOrderForPayment(orderId);
      if (!validation.isValid) {
        res.status(400).json({ 
          error: 'Order validation failed', 
          details: validation.errors,
          warnings: validation.warnings 
        });
        return;
      }

      // Process payment
      const paymentRequest: PaymentRequest = {
        orderId: order.id,
        amount: order.totalAmount,
        currency: 'USD',
        paymentMethod: order.paymentMethod
      };

      const paymentResponse = await paymentService.processPayment(paymentRequest);

      // Update order payment status
      await orderService.updatePaymentStatus(
        orderId,
        paymentResponse.status,
        paymentResponse.paymentId
      );

      res.json({
        order: await orderService.getOrder(orderId),
        payment: paymentResponse
      });
    } catch (error: any) {
      if (error.message.includes('not found') || error.message.includes('validation')) {
        res.status(400).json({ error: error.message });
        return;
      }
      next(error);
    }
  }

  async getOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const { orderId } = req.params;
      const order = await orderService.getOrder(orderId);

      if (!order) {
        res.status(404).json({ error: 'Order not found' });
        return;
      }

      if (order.userId !== req.user.userId && req.user.role !== 'admin') {
        res.status(403).json({ error: 'Access denied' });
        return;
      }

      res.json(order);
    } catch (error) {
      next(error);
    }
  }

  async getUserOrders(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const page = Number.parseInt(req.query.page as string) || 1;
      const limit = Number.parseInt(req.query.limit as string) || 10;

      const result = await orderService.getUserOrders(req.user.userId, page, limit);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  async getAllOrders(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      if (req.user.role !== 'admin') {
        res.status(403).json({ error: 'Admin access required' });
        return;
      }

      const page = Number.parseInt(req.query.page as string) || 1;
      const limit = Number.parseInt(req.query.limit as string) || 10;
      const status = req.query.status as any;

      const result = await orderService.getAllOrders(page, limit, status);
      res.json(result);
    } catch (error) {
      next(error);
    }
  }

  async updateOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      if (req.user.role !== 'admin') {
        res.status(403).json({ error: 'Admin access required' });
        return;
      }

      const { orderId } = req.params;
      const dto: UpdateOrderDto = req.body;

      const order = await orderService.updateOrder(orderId, dto);
      
      if (!order) {
        res.status(404).json({ error: 'Order not found' });
        return;
      }

      res.json(order);
    } catch (error: any) {
      if (error.message.includes('Invalid status transition') || 
          error.message.includes('cannot be')) {
        res.status(400).json({ error: error.message });
        return;
      }
      next(error);
    }
  }

  async cancelOrder(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const { orderId } = req.params;
      const { reason } = req.body;

      const order = await orderService.getOrder(orderId);
      if (!order) {
        res.status(404).json({ error: 'Order not found' });
        return;
      }

      if (order.userId !== req.user.userId && req.user.role !== 'admin') {
        res.status(403).json({ error: 'Access denied' });
        return;
      }

      const cancelledOrder = await orderService.cancelOrder(orderId, reason);
      res.json(cancelledOrder);
    } catch (error: any) {
      if (error.message.includes('cannot be cancelled')) {
        res.status(400).json({ error: error.message });
        return;
      }
      next(error);
    }
  }

  async getOrderSummary(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      const userId = req.user.role === 'admin' ? undefined : req.user.userId;
      const summary = await orderService.getOrderSummary(userId);
      res.json(summary);
    } catch (error) {
      next(error);
    }
  }

  async refundPayment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required' });
        return;
      }

      if (req.user.role !== 'admin') {
        res.status(403).json({ error: 'Admin access required' });
        return;
      }

      const { orderId } = req.params;
      const { amount } = req.body;

      const order = await orderService.getOrder(orderId);
      if (!order) {
        res.status(404).json({ error: 'Order not found' });
        return;
      }

      if (!order.paymentId) {
        res.status(400).json({ error: 'No payment found for this order' });
        return;
      }

      const refundResponse = await paymentService.refundPayment(order.paymentId, amount);

      if (refundResponse.success) {
        await orderService.updateOrder(orderId, { status: 'refunded' });
      }

      res.json({
        order: await orderService.getOrder(orderId),
        refund: refundResponse
      });
    } catch (error: any) {
      if (error.message.includes('not found') || 
          error.message.includes('cannot be refunded') ||
          error.message.includes('exceed')) {
        res.status(400).json({ error: error.message });
        return;
      }
      next(error);
    }
  }
}

export const orderController = new OrderController();