export interface PriceCalculationResult {
  originalPrice: number;
  finalPrice: number;
  taxAmount: number;
  discountAmount: number;
  shippingFee: number;
}

export class PriceCalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PriceCalculationError';
  }
}

export function calculateTax(price: number, taxRate: number = 0.1): number {
  if (price === null || price === undefined || isNaN(price)) {
    throw new PriceCalculationError('Price must be a valid number');
  }
  if (price < 0) {
    throw new PriceCalculationError('Price cannot be negative');
  }
  if (taxRate < 0 || taxRate > 1) {
    throw new PriceCalculationError('Tax rate must be between 0 and 1');
  }
  
  return Math.floor(price * taxRate);
}

export function calculatePriceWithTax(price: number, taxRate: number = 0.1): number {
  const tax = calculateTax(price, taxRate);
  return price + tax;
}

export function calculateDiscount(
  price: number,
  discountRate: number = 0,
  discountAmount: number = 0
): number {
  if (price === null || price === undefined || isNaN(price)) {
    throw new PriceCalculationError('Price must be a valid number');
  }
  if (price < 0) {
    throw new PriceCalculationError('Price cannot be negative');
  }
  if (discountRate < 0 || discountRate > 1) {
    throw new PriceCalculationError('Discount rate must be between 0 and 1');
  }
  if (discountAmount < 0) {
    throw new PriceCalculationError('Discount amount cannot be negative');
  }
  
  const percentageDiscount = Math.floor(price * discountRate);
  const totalDiscount = percentageDiscount + discountAmount;
  
  return Math.min(totalDiscount, price);
}

export function calculateShippingFee(
  subtotal: number,
  weight: number = 0,
  region: 'local' | 'domestic' | 'international' = 'domestic'
): number {
  if (subtotal === null || subtotal === undefined || isNaN(subtotal)) {
    throw new PriceCalculationError('Subtotal must be a valid number');
  }
  if (weight === null || weight === undefined || isNaN(weight)) {
    throw new PriceCalculationError('Weight must be a valid number');
  }
  if (subtotal < 0 || weight < 0) {
    throw new PriceCalculationError('Subtotal and weight cannot be negative');
  }
  
  const freeShippingThreshold = 5000;
  if (subtotal >= freeShippingThreshold) {
    return 0;
  }
  
  const baseFee = {
    local: 300,
    domestic: 500,
    international: 2000,
  };
  
  const weightFeePerKg = {
    local: 100,
    domestic: 200,
    international: 500,
  };
  
  if (!baseFee[region]) {
    throw new PriceCalculationError('Invalid shipping region');
  }
  
  const base = baseFee[region];
  const weightFee = Math.ceil(weight) * weightFeePerKg[region];
  
  return base + weightFee;
}

export function calculateTotalPrice(
  items: Array<{ price: number; quantity: number }>,
  options: {
    taxRate?: number;
    discountRate?: number;
    discountAmount?: number;
    shippingWeight?: number;
    shippingRegion?: 'local' | 'domestic' | 'international';
  } = {}
): PriceCalculationResult {
  if (!Array.isArray(items) || items.length === 0) {
    throw new PriceCalculationError('Items array cannot be empty');
  }
  
  const subtotal = items.reduce((sum, item) => {
    if (item.price === null || item.price === undefined || isNaN(item.price) ||
        item.quantity === null || item.quantity === undefined || isNaN(item.quantity)) {
      throw new PriceCalculationError('Item price and quantity must be valid numbers');
    }
    if (item.price <= 0 || item.quantity <= 0) {
      throw new PriceCalculationError('Item price and quantity must be positive');
    }
    return sum + item.price * item.quantity;
  }, 0);
  
  const discountAmount = calculateDiscount(
    subtotal,
    options.discountRate || 0,
    options.discountAmount || 0
  );
  
  const discountedPrice = subtotal - discountAmount;
  
  const taxAmount = calculateTax(discountedPrice, options.taxRate || 0.1);
  
  const shippingFee = calculateShippingFee(
    discountedPrice,
    options.shippingWeight || 0,
    options.shippingRegion || 'domestic'
  );
  
  const finalPrice = discountedPrice + taxAmount + shippingFee;
  
  return {
    originalPrice: subtotal,
    finalPrice,
    taxAmount,
    discountAmount,
    shippingFee,
  };
}

export function formatPrice(price: number, currency: string = 'JPY'): string {
  if (price === null || price === undefined || isNaN(price)) {
    throw new PriceCalculationError('Price must be a valid number');
  }
  if (price < 0) {
    throw new PriceCalculationError('Price cannot be negative');
  }
  
  try {
    return new Intl.NumberFormat('ja-JP', {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(price);
  } catch {
    throw new PriceCalculationError(`Invalid currency code: ${currency}`);
  }
}