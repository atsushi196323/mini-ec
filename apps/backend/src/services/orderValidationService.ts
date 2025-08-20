import { productCrudService } from './productCrudService';

import type { Order, OrderValidationResult, ShippingAddress, BillingAddress, PaymentMethod } from '../types/order';

export class OrderValidationService {
  private validateOrderStatus(order: Order, errors: string[]): void {
    if (order.status !== 'pending') {
      errors.push('Order is not in pending status');
    }

    if (order.paymentStatus !== 'pending') {
      errors.push('Payment has already been processed');
    }
  }

  private async validateOrderStock(order: Order, errors: string[], warnings: string[]): Promise<void> {
    for (const item of order.items) {
      const product = await productCrudService.getProductById(item.productId);
      if (!product) {
        errors.push(`Product ${item.product.name} is no longer available`);
        continue;
      }

      if (product.stock < 0) {
        warnings.push(`Product ${product.name} is out of stock`);
      }

      if (product.price !== item.unitPrice) {
        warnings.push(`Price has changed for ${product.name}`);
      }
    }
  }

  private validateOrderAddresses(order: Order, errors: string[]): void {
    if (!this.isValidAddress(order.shippingAddress)) {
      errors.push('Invalid shipping address');
    }

    if (!this.isValidAddress(order.billingAddress)) {
      errors.push('Invalid billing address');
    }
  }

  private isValidAddress(address: ShippingAddress | BillingAddress): boolean {
    const requiredFields: (keyof (ShippingAddress & BillingAddress))[] = ['firstName', 'lastName', 'address1', 'city', 'state', 'postalCode', 'country'];
    return requiredFields.every(field => {
      const value = address[field];
      return typeof value === 'string' && value.trim() !== '';
    });
  }

  private isValidPaymentMethod(paymentMethod: PaymentMethod): boolean {
    switch (paymentMethod.type) {
      case 'credit_card':
      case 'debit_card': {
        return Boolean(paymentMethod.cardNumber && paymentMethod.expiryMonth && 
                 paymentMethod.expiryYear && paymentMethod.cvv && paymentMethod.cardHolderName);
      }
      case 'paypal': {
        return Boolean(paymentMethod.paypalEmail);
      }
      case 'bank_transfer': {
        return Boolean(paymentMethod.bankAccount);
      }
      default: {
        return false;
      }
    }
  }

  async validateOrderForPayment(order: Order): Promise<OrderValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    this.validateOrderStatus(order, errors);
    await this.validateOrderStock(order, errors, warnings);
    this.validateOrderAddresses(order, errors);

    if (!this.isValidPaymentMethod(order.paymentMethod)) {
      errors.push('Invalid payment method');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }
}

export const orderValidationService = new OrderValidationService();