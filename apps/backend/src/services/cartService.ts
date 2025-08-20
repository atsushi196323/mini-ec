import { productCrudService } from './productCrudService';

import type { Cart, CartItem, AddToCartDto, UpdateCartItemDto, DiscountCode, ApplyDiscountDto } from '../types/order';

let carts: Cart[] = [];
let cartIdCounter = 1;

const TAX_RATE = 0.08; // 8% tax
const SHIPPING_STANDARD = 5.99;
const SHIPPING_EXPRESS = 12.99;
const SHIPPING_OVERNIGHT = 24.99;

const SHIPPING_RATES = {
  standard: SHIPPING_STANDARD,
  express: SHIPPING_EXPRESS,
  overnight: SHIPPING_OVERNIGHT
};

const DISCOUNT_START_DATE = '2024-01-01';
const DISCOUNT_END_DATE = '2025-12-31';
const CART_NOT_FOUND_ERROR = 'Cart not found';

const discountCodes: DiscountCode[] = [
  {
    code: 'SAVE10',
    type: 'percentage',
    value: 10,
    minOrderAmount: 50,
    validFrom: new Date(DISCOUNT_START_DATE),
    validUntil: new Date(DISCOUNT_END_DATE),
    usageLimit: 1000,
    usedCount: 0,
    isActive: true
  },
  {
    code: 'FREESHIP',
    type: 'free_shipping',
    value: 0,
    minOrderAmount: 75,
    validFrom: new Date(DISCOUNT_START_DATE),
    validUntil: new Date(DISCOUNT_END_DATE),
    usageLimit: 500,
    usedCount: 0,
    isActive: true
  },
  {
    code: 'SAVE25',
    type: 'fixed_amount',
    value: 25,
    minOrderAmount: 100,
    maxDiscountAmount: 25,
    validFrom: new Date(DISCOUNT_START_DATE),
    validUntil: new Date(DISCOUNT_END_DATE),
    usageLimit: 100,
    usedCount: 0,
    isActive: true
  }
];

export class CartService {
  getCart(userId: string): Cart | null {
    return carts.find(cart => cart.userId === userId) ?? null;
  }

  createCart(userId: string): Cart {
    const existingCart = this.getCart(userId);
    if (existingCart) {
      return existingCart;
    }

    const newCart: Cart = {
      id: String(cartIdCounter++),
      userId,
      items: [],
      subtotal: 0,
      taxAmount: 0,
      shippingCost: SHIPPING_RATES.standard,
      discountAmount: 0,
      totalAmount: 0,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    carts.push(newCart);
    return newCart;
  }

  async addToCart(userId: string, dto: AddToCartDto): Promise<Cart> {
    let cart = this.getCart(userId);
    if (!cart) {
      cart = this.createCart(userId);
    }

    const product = await productCrudService.getProductById(dto.productId);
    if (!product) {
      throw new Error('Product not found');
    }

    if (product.stock < dto.quantity) {
      throw new Error('Insufficient stock');
    }

    const existingItemIndex = cart.items.findIndex(item => item.productId === dto.productId);
    
    if (existingItemIndex >= 0) {
      const existingItem = cart.items[existingItemIndex];
      const newQuantity = existingItem.quantity + dto.quantity;
      
      if (newQuantity > product.stock) {
        throw new Error('Insufficient stock for requested quantity');
      }

      cart.items[existingItemIndex] = {
        ...existingItem,
        quantity: newQuantity,
        totalPrice: newQuantity * product.price
      };
    } else {
      const cartItem: CartItem = {
        productId: dto.productId,
        product,
        quantity: dto.quantity,
        unitPrice: product.price,
        totalPrice: dto.quantity * product.price
      };
      cart.items.push(cartItem);
    }

    cart.updatedAt = new Date();
    return this.recalculateCart(cart);
  }

  async updateCartItem(userId: string, productId: string, dto: UpdateCartItemDto): Promise<Cart> {
    const cart = this.getCart(userId);
    if (!cart) {
      throw new Error(CART_NOT_FOUND_ERROR);
    }

    const itemIndex = cart.items.findIndex(item => item.productId === productId);
    if (itemIndex === -1) {
      throw new Error('Item not found in cart');
    }

    if (dto.quantity <= 0) {
      cart.items.splice(itemIndex, 1);
    } else {
      const product = await productCrudService.getProductById(productId);
      if (!product) {
        throw new Error('Product not found');
      }

      if (dto.quantity > product.stock) {
        throw new Error('Insufficient stock');
      }

      cart.items[itemIndex] = {
        ...cart.items[itemIndex],
        quantity: dto.quantity,
        totalPrice: dto.quantity * product.price
      };
    }

    cart.updatedAt = new Date();
    return this.recalculateCart(cart);
  }

  removeFromCart(userId: string, productId: string): Cart {
    const cart = this.getCart(userId);
    if (!cart) {
      throw new Error(CART_NOT_FOUND_ERROR);
    }

    cart.items = cart.items.filter(item => item.productId !== productId);
    cart.updatedAt = new Date();
    return this.recalculateCart(cart);
  }

  clearCart(userId: string): Cart {
    const cart = this.getCart(userId);
    if (!cart) {
      throw new Error(CART_NOT_FOUND_ERROR);
    }

    cart.items = [];
    cart.discountAmount = 0;
    cart.updatedAt = new Date();
    return this.recalculateCart(cart);
  }

  private validateDiscountCode(discountCode: DiscountCode | undefined): asserts discountCode is DiscountCode {
    if (!discountCode) {
      throw new Error('Invalid discount code');
    }

    const now = new Date();
    if (now < discountCode.validFrom || now > discountCode.validUntil) {
      throw new Error('Discount code has expired');
    }

    if (discountCode.usageLimit && discountCode.usedCount >= discountCode.usageLimit) {
      throw new Error('Discount code usage limit exceeded');
    }
  }

  private calculateDiscountAmount(discountCode: DiscountCode, subtotal: number): number {
    switch (discountCode.type) {
      case 'percentage': {
        let amount = subtotal * (discountCode.value / 100);
        if (discountCode.maxDiscountAmount) {
          amount = Math.min(amount, discountCode.maxDiscountAmount);
        }
        return amount;
      }
      case 'fixed_amount': {
        return discountCode.value;
      }
      default: {
        return 0;
      }
    }
  }

  applyDiscountCode(userId: string, dto: ApplyDiscountDto): Cart {
    const cart = this.getCart(userId);
    if (!cart) {
      throw new Error(CART_NOT_FOUND_ERROR);
    }

    const discountCode = discountCodes.find(
      code => code.code === dto.discountCode && code.isActive
    );

    this.validateDiscountCode(discountCode);

    const subtotal = cart.items.reduce((sum, item) => sum + item.totalPrice, 0);

    if (discountCode.minOrderAmount && subtotal < discountCode.minOrderAmount) {
      throw new Error(`Minimum order amount of $${discountCode.minOrderAmount} required`);
    }

    if (discountCode.type === 'free_shipping') {
      cart.shippingCost = 0;
    } else {
      cart.discountAmount = this.calculateDiscountAmount(discountCode, subtotal);
    }

    cart.updatedAt = new Date();
    return this.recalculateCart(cart);
  }

  removeDiscountCode(userId: string): Cart {
    const cart = this.getCart(userId);
    if (!cart) {
      throw new Error(CART_NOT_FOUND_ERROR);
    }

    cart.discountAmount = 0;
    cart.shippingCost = SHIPPING_RATES.standard;
    cart.updatedAt = new Date();
    return this.recalculateCart(cart);
  }

  async validateCart(userId: string): Promise<{ isValid: boolean; errors: string[] }> {
    const cart = this.getCart(userId);
    if (!cart) {
      return { isValid: false, errors: ['Cart not found'] };
    }

    const errors: string[] = [];

    if (cart.items.length === 0) {
      errors.push('Cart is empty');
    }

    for (const item of cart.items) {
      const product = await productCrudService.getProductById(item.productId);
      if (!product) {
        errors.push(`Product ${item.product.name} is no longer available`);
        continue;
      }

      if (product.stock < item.quantity) {
        errors.push(`Insufficient stock for ${product.name}. Available: ${product.stock}, Requested: ${item.quantity}`);
      }

      if (product.price !== item.unitPrice) {
        errors.push(`Price changed for ${product.name}. Current price: $${product.price}`);
      }
    }

    return { isValid: errors.length === 0, errors };
  }

  private recalculateCart(cart: Cart): Cart {
    const subtotal = cart.items.reduce((sum, item) => sum + item.totalPrice, 0);
    const taxAmount = subtotal * TAX_RATE;
    const totalAmount = Math.max(0, subtotal + taxAmount + cart.shippingCost - cart.discountAmount);
    
    return {
      ...cart,
      subtotal,
      taxAmount,
      totalAmount
    };
  }

  getCartSummary(userId: string): {
    itemCount: number;
    subtotal: number;
    totalAmount: number;
  } {
    const cart = this.getCart(userId);
    if (!cart) {
      return { itemCount: 0, subtotal: 0, totalAmount: 0 };
    }

    const itemCount = cart.items.reduce((sum, item) => sum + item.quantity, 0);
    return {
      itemCount,
      subtotal: cart.subtotal,
      totalAmount: cart.totalAmount
    };
  }

  resetDatabase(): void {
    carts = [];
    cartIdCounter = 1;
    
    // Reset discount codes usage
    for (const code of discountCodes) {
      code.usedCount = 0;
    }
  }
}

export const cartService = new CartService();