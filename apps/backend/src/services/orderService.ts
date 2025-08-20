import { cartService } from './cartService';
import { orderUtilsService } from './orderUtilsService';
import { orderValidationService } from './orderValidationService';
import { productCrudService } from './productCrudService';

import type { Order, OrderItem, CreateOrderDto, UpdateOrderDto, OrderSummary, OrderValidationResult } from '../types/order';

let orders: Order[] = [];
let orderIdCounter = 1;

export class OrderService {
  async createOrder(userId: string, dto: CreateOrderDto): Promise<Order> {
    // Validate cart
    const cart = cartService.getCart(userId);
    if (!cart) {
      throw new Error('Cart not found');
    }

    if (cart.items.length === 0) {
      throw new Error('Cart is empty');
    }

    // Validate cart items and stock
    const validation = await cartService.validateCart(userId);
    if (!validation.isValid) {
      throw new Error(`Cart validation failed: ${validation.errors.join(', ')}`);
    }

    // Reserve stock
    for (const cartItem of cart.items) {
      const product = await productCrudService.getProductById(cartItem.productId);
      if (!product) {
        throw new Error(`Product ${cartItem.productId} not found`);
      }

      const newStock = product.stock - cartItem.quantity;
      if (newStock < 0) {
        throw new Error(`Insufficient stock for ${product.name}`);
      }

      await productCrudService.updateStock(cartItem.productId, newStock);
    }

    // Create order items
    const orderItems: OrderItem[] = cart.items.map(cartItem => ({
      id: `${orderIdCounter}_${cartItem.productId}`,
      productId: cartItem.productId,
      product: cartItem.product,
      quantity: cartItem.quantity,
      unitPrice: cartItem.unitPrice,
      totalPrice: cartItem.totalPrice
    }));

    // Generate order number
    const orderNumber = orderUtilsService.generateOrderNumber();

    const order: Order = {
      id: String(orderIdCounter++),
      userId,
      orderNumber,
      status: 'pending',
      items: orderItems,
      shippingAddress: dto.shippingAddress,
      billingAddress: dto.billingAddress,
      paymentMethod: dto.paymentMethod,
      subtotal: cart.subtotal,
      taxAmount: cart.taxAmount,
      shippingCost: cart.shippingCost,
      discountAmount: cart.discountAmount,
      totalAmount: cart.totalAmount,
      paymentStatus: 'pending',
      notes: dto.notes,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    orders.push(order);

    // Clear cart after successful order creation
    cartService.clearCart(userId);

    return order;
  }

  getOrder(orderId: string): Order | null {
    return orders.find(order => order.id === orderId) ?? null;
  }

  getOrderByNumber(orderNumber: string): Order | null {
    return orders.find(order => order.orderNumber === orderNumber) ?? null;
  }

  getUserOrders(
    userId: string,
    page: number = 1,
    limit: number = 10
  ): { orders: Order[]; total: number; page: number; pages: number } {
    const userOrders = orders.filter(order => order.userId === userId);
    const sortedOrders = userOrders.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedOrders = sortedOrders.slice(startIndex, endIndex);

    return {
      orders: paginatedOrders,
      total: userOrders.length,
      page,
      pages: Math.ceil(userOrders.length / limit)
    };
  }

  getAllOrders(
    page: number = 1,
    limit: number = 10,
    status?: Order['status']
  ): { orders: Order[]; total: number; page: number; pages: number } {
    let filteredOrders = orders;
    
    if (status) {
      filteredOrders = orders.filter(order => order.status === status);
    }

    const sortedOrders = filteredOrders.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedOrders = sortedOrders.slice(startIndex, endIndex);

    return {
      orders: paginatedOrders,
      total: filteredOrders.length,
      page,
      pages: Math.ceil(filteredOrders.length / limit)
    };
  }

  async updateOrder(orderId: string, dto: UpdateOrderDto): Promise<Order | null> {
    const order = this.getOrder(orderId);
    if (!order) {
      return null;
    }

    // Validate status transitions
    if (dto.status) {
      const validTransitions = orderUtilsService.getAllowedTransitions(order.status);
      if (!validTransitions.includes(dto.status)) {
        throw new Error(`Invalid status transition from ${order.status} to ${dto.status}`);
      }
    }

    // Update order
    const updatedOrder = {
      ...order,
      ...dto,
      updatedAt: new Date()
    };

    const orderIndex = orders.findIndex(o => o.id === orderId);
    orders[orderIndex] = updatedOrder;

    // Handle status-specific actions
    if (dto.status === 'cancelled') {
      await this.restoreStock(order);
    }

    return updatedOrder;
  }

  async updatePaymentStatus(orderId: string, paymentStatus: Order['paymentStatus'], paymentId?: string): Promise<Order | null> {
    const order = this.getOrder(orderId);
    if (!order) {
      return null;
    }

    order.paymentStatus = paymentStatus;
    if (paymentId) {
      order.paymentId = paymentId;
    }
    order.updatedAt = new Date();

    // Auto-update order status based on payment status
    if (paymentStatus === 'completed' && order.status === 'pending') {
      order.status = 'confirmed';
    } else if (paymentStatus === 'failed' && order.status === 'pending') {
      order.status = 'cancelled';
      await this.restoreStock(order);
    }

    return order;
  }

  async cancelOrder(orderId: string, reason?: string): Promise<Order | null> {
    const order = this.getOrder(orderId);
    if (!order) {
      return null;
    }

    if (!['pending', 'confirmed'].includes(order.status)) {
      throw new Error('Order cannot be cancelled');
    }

    order.status = 'cancelled';
    order.notes = reason ? `${order.notes ?? ''}\nCancellation reason: ${reason}` : order.notes;
    order.updatedAt = new Date();

    // Restore stock
    await this.restoreStock(order);

    return order;
  }

  getOrderSummary(userId?: string): OrderSummary {
    const relevantOrders = userId 
      ? orders.filter(order => order.userId === userId)
      : orders;

    const completedOrders = relevantOrders.filter(order => 
      ['confirmed', 'processing', 'shipped', 'delivered'].includes(order.status)
    );

    const orderCount = completedOrders.length;
    const totalRevenue = completedOrders.reduce((sum, order) => sum + order.totalAmount, 0);
    const averageOrderValue = orderCount > 0 ? totalRevenue / orderCount : 0;

    // Calculate top products
    const productStats = new Map<string, { name: string; quantity: number; revenue: number }>();
    
    for (const order of completedOrders) {
      for (const item of order.items) {
        const existing = productStats.get(item.productId) ?? { 
          name: item.product.name, 
          quantity: 0, 
          revenue: 0 
        };
        existing.quantity += item.quantity;
        existing.revenue += item.totalPrice;
        productStats.set(item.productId, existing);
      }
    }

    const topProducts = [...productStats.entries()]
      .map(([productId, stats]) => ({
        productId,
        productName: stats.name,
        totalQuantity: stats.quantity,
        totalRevenue: stats.revenue
      }))
      .sort((a, b) => b.totalRevenue - a.totalRevenue)
      .slice(0, 5);

    return {
      orderCount,
      totalRevenue,
      averageOrderValue,
      topProducts
    };
  }

  async validateOrderForPayment(orderId: string): Promise<OrderValidationResult> {
    const order = this.getOrder(orderId);
    if (!order) {
      return {
        isValid: false,
        errors: ['Order not found'],
        warnings: []
      };
    }

    return orderValidationService.validateOrderForPayment(order);
  }

  private async restoreStock(order: Order): Promise<void> {
    for (const item of order.items) {
      const product = await productCrudService.getProductById(item.productId);
      if (product) {
        const newStock = product.stock + item.quantity;
        await productCrudService.updateStock(item.productId, newStock);
      }
    }
  }



  resetDatabase(): void {
    orders = [];
    orderIdCounter = 1;
  }
}

export const orderService = new OrderService();