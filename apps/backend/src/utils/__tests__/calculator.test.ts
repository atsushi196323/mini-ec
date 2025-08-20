import {
  calculateTax,
  calculatePriceWithTax,
  calculateDiscount,
  calculateShippingFee,
  calculateTotalPrice,
  formatPrice,
  PriceCalculationError,
} from '../calculator';

describe('Calculator Utils', () => {
  describe('calculateTax', () => {
    test.each([
      [1000, undefined, 100],
      [1000, 0.08, 80],
      [999, 0.1, 99],
      [0, undefined, 0],
    ])('should calculate tax correctly for price=%i, rate=%s', (price, taxRate, expected) => {
      const tax = taxRate === undefined ? calculateTax(price) : calculateTax(price, taxRate);
      expect(tax).toBe(expected);
    });

    describe('error handling', () => {
      test.each([
        [-100, undefined, 'Price cannot be negative'],
        [-1, 0.1, 'Price cannot be negative'],
      ])('should throw error for negative price=%i', (price, taxRate, errorMessage) => {
        expect(() => calculateTax(price, taxRate)).toThrow(PriceCalculationError);
        expect(() => calculateTax(price, taxRate)).toThrow(errorMessage);
      });

      test.each([
        [1000, -0.1],
        [1000, 1.5],
        [1000, 2],
      ])('should throw error for invalid tax rate=%f', (price, taxRate) => {
        expect(() => calculateTax(price, taxRate)).toThrow(PriceCalculationError);
        expect(() => calculateTax(price, taxRate)).toThrow('Tax rate must be between 0 and 1');
      });

      test.each([
        [null],
        [undefined],
      ])('should handle %s gracefully', (price) => {
        expect(() => calculateTax(price as any)).toThrow();
      });
    });
  });

  describe('calculatePriceWithTax', () => {
    test.each([
      [1000, undefined, 1100],
      [1000, 0.08, 1080],
      [0, undefined, 0],
    ])('should return price with tax for price=%i, rate=%s', (price, taxRate, expected) => {
      const priceWithTax = taxRate === undefined ? calculatePriceWithTax(price) : calculatePriceWithTax(price, taxRate);
      expect(priceWithTax).toBe(expected);
    });

    describe('error handling', () => {
      test.each([
        [-500],
        [-1],
      ])('should throw error for negative price=%i', (price) => {
        expect(() => calculatePriceWithTax(price)).toThrow(PriceCalculationError);
        expect(() => calculatePriceWithTax(price)).toThrow('Price cannot be negative');
      });

      test.each([
        [1000, -0.05],
        [1000, 1.1],
      ])('should throw error for invalid tax rate=%f', (price, taxRate) => {
        expect(() => calculatePriceWithTax(price, taxRate)).toThrow(PriceCalculationError);
        expect(() => calculatePriceWithTax(price, taxRate)).toThrow('Tax rate must be between 0 and 1');
      });
    });
  });

  describe('calculateDiscount', () => {
    test.each([
      [1000, 0.2, 0, 200],
      [1000, 0, 300, 300],
      [1000, 0.1, 50, 150],
      [100, 0.5, 100, 100], // Should not exceed original price
      [1000, 0, 0, 0],
    ])('should calculate discount for price=%i, rate=%f, amount=%i', (price, discountRate, discountAmount, expected) => {
      const discount = discountAmount > 0 
        ? calculateDiscount(price, discountRate, discountAmount)
        : discountRate > 0 
          ? calculateDiscount(price, discountRate)
          : calculateDiscount(price);
      expect(discount).toBe(expected);
    });

    describe('error handling', () => {
      test.each([
        [-1000],
        [-1],
      ])('should throw error for negative price=%i', (price) => {
        expect(() => calculateDiscount(price)).toThrow(PriceCalculationError);
        expect(() => calculateDiscount(price)).toThrow('Price cannot be negative');
      });

      test.each([
        [1000, -0.1, 0],
        [1000, 1.5, 0],
      ])('should throw error for invalid discount rate=%f', (price, discountRate, discountAmount) => {
        expect(() => calculateDiscount(price, discountRate, discountAmount)).toThrow(PriceCalculationError);
        expect(() => calculateDiscount(price, discountRate, discountAmount)).toThrow('Discount rate must be between 0 and 1');
      });

      test.each([
        [1000, 0, -100],
        [1000, 0, -1],
      ])('should throw error for negative discount amount=%i', (price, discountRate, discountAmount) => {
        expect(() => calculateDiscount(price, discountRate, discountAmount)).toThrow(PriceCalculationError);
        expect(() => calculateDiscount(price, discountRate, discountAmount)).toThrow('Discount amount cannot be negative');
      });

      test.each([
        [null],
        [undefined],
      ])('should handle %s inputs', (price) => {
        expect(() => calculateDiscount(price as any)).toThrow();
      });

      it('should handle null/undefined discount parameters', () => {
        expect(() => calculateDiscount(1000, null as any)).not.toThrow();
      });
    });
  });

  describe('calculateShippingFee', () => {
    test.each([
      [5000, 1, 'domestic', 0], // Free shipping over 5000
      [1000, 2, 'local', 500],
      [1000, 2, 'domestic', 900],
      [1000, 2, 'international', 3000],
      [1000, 0, 'domestic', 500],
      [1000, 1.1, 'domestic', 900], // Round up weight
    ])('should calculate shipping fee for subtotal=%i, weight=%f, region=%s', (subtotal, weight, region, expected) => {
      const shippingFee = calculateShippingFee(subtotal, weight, region as any);
      expect(shippingFee).toBe(expected);
    });

    describe('error handling', () => {
      test.each([
        [-1000, 1],
        [-1, 1],
      ])('should throw error for negative subtotal=%i', (subtotal, weight) => {
        expect(() => calculateShippingFee(subtotal, weight)).toThrow(PriceCalculationError);
        expect(() => calculateShippingFee(subtotal, weight)).toThrow('Subtotal and weight cannot be negative');
      });

      test.each([
        [1000, -1],
        [1000, -0.5],
      ])('should throw error for negative weight=%f', (subtotal, weight) => {
        expect(() => calculateShippingFee(subtotal, weight)).toThrow(PriceCalculationError);
        expect(() => calculateShippingFee(subtotal, weight)).toThrow('Subtotal and weight cannot be negative');
      });

      it('should handle invalid region gracefully', () => {
        const invalidRegion = 'invalid' as any;
        expect(() => calculateShippingFee(1000, 1, invalidRegion)).toThrow();
      });

      test.each([
        [null],
        [undefined],
      ])('should handle %s subtotal inputs', (subtotal) => {
        expect(() => calculateShippingFee(subtotal as any)).toThrow();
      });

      it('should handle undefined weight', () => {
        expect(calculateShippingFee(1000, undefined as any)).toBe(500);
      });
    });
  });

  describe('calculateTotalPrice', () => {
    const testCases = [
      {
        description: 'single item',
        items: [{ price: 1000, quantity: 2 }],
        options: undefined,
        expected: {
          originalPrice: 2000,
          taxAmount: 200,
          discountAmount: 0,
          shippingFee: 500,
          finalPrice: 2700,
        },
      },
      {
        description: 'multiple items',
        items: [
          { price: 1000, quantity: 2 },
          { price: 500, quantity: 3 },
          { price: 300, quantity: 1 },
        ],
        options: undefined,
        expected: {
          originalPrice: 3800,
          taxAmount: 380,
          discountAmount: 0,
          shippingFee: 500,
          finalPrice: 4680,
        },
      },
      {
        description: 'with discounts before tax',
        items: [{ price: 1000, quantity: 1 }],
        options: {
          discountRate: 0.2,
          taxRate: 0.1,
        },
        expected: {
          originalPrice: 1000,
          discountAmount: 200,
          taxAmount: 80,
          shippingFee: 500,
          finalPrice: 1380,
        },
      },
      {
        description: 'free shipping over 5000',
        items: [{ price: 3000, quantity: 2 }],
        options: undefined,
        expected: {
          originalPrice: 6000,
          taxAmount: 600,
          discountAmount: 0,
          shippingFee: 0,
          finalPrice: 6600,
        },
      },
      {
        description: 'all options',
        items: [
          { price: 2000, quantity: 1 },
          { price: 1500, quantity: 2 },
        ],
        options: {
          taxRate: 0.08,
          discountRate: 0.15,
          discountAmount: 100,
          shippingWeight: 3,
          shippingRegion: 'international' as const,
        },
        expected: {
          originalPrice: 5000,
          discountAmount: 850,
          taxAmount: 332,
          shippingFee: 3500,
          finalPrice: 7982,
        },
      },
    ];

    test.each(testCases)('should calculate total for $description', ({ items, options, expected }) => {
      const result = options ? calculateTotalPrice(items, options) : calculateTotalPrice(items);
      expect(result.originalPrice).toBe(expected.originalPrice);
      expect(result.taxAmount).toBe(expected.taxAmount);
      expect(result.discountAmount).toBe(expected.discountAmount);
      expect(result.shippingFee).toBe(expected.shippingFee);
      expect(result.finalPrice).toBe(expected.finalPrice);
    });

    describe('error handling', () => {
      it('should throw error for empty items array', () => {
        expect(() => calculateTotalPrice([])).toThrow(PriceCalculationError);
        expect(() => calculateTotalPrice([])).toThrow('Items array cannot be empty');
      });

      test.each([
        [{ price: -100, quantity: 1 }],
        [{ price: 100, quantity: -1 }],
        [{ price: 0, quantity: 0 }],
      ])('should throw error for invalid item: %o', (item) => {
        expect(() => calculateTotalPrice([item])).toThrow(PriceCalculationError);
        expect(() => calculateTotalPrice([item])).toThrow('Item price and quantity must be positive');
      });

      test.each([
        { discountRate: -0.1 },
        { discountRate: 1.5 },
        { taxRate: -0.1 },
      ])('should throw error for invalid options: %o', (options) => {
        const items = [{ price: 1000, quantity: 1 }];
        expect(() => calculateTotalPrice(items, options)).toThrow(PriceCalculationError);
      });

      test.each([
        [null],
        [undefined],
      ])('should handle %s items', (items) => {
        expect(() => calculateTotalPrice(items as any)).toThrow(PriceCalculationError);
      });

      it('should handle null price in items', () => {
        expect(() => calculateTotalPrice([{ price: null as any, quantity: 1 }])).toThrow();
      });
    });
  });

  describe('formatPrice', () => {
    test.each([
      [1234, 'JPY', /[¥￥]/, '1,234'],
      [0, 'JPY', /[¥￥]0/, ''],
      [1234567, 'JPY', /[¥￥]/, '1,234,567'],
      [1234, 'USD', /\$|USD/, '1,234'],
    ])('should format price=%i with currency=%s', (price, currency, currencyPattern, expectedNumber) => {
      const formatted = currency === 'JPY' ? formatPrice(price) : formatPrice(price, currency);
      expect(formatted).toMatch(currencyPattern);
      if (expectedNumber) {
        expect(formatted).toContain(expectedNumber);
      }
    });

    describe('error handling', () => {
      test.each([
        [-1000],
        [-1],
      ])('should throw error for negative price=%i', (price) => {
        expect(() => formatPrice(price)).toThrow(PriceCalculationError);
        expect(() => formatPrice(price)).toThrow('Price cannot be negative');
      });

      test.each([
        [null],
        [undefined],
      ])('should handle %s inputs', (price) => {
        expect(() => formatPrice(price as any)).toThrow();
      });

      it('should handle invalid currency gracefully', () => {
        expect(() => formatPrice(1000, 'INVALID')).toThrow(PriceCalculationError);
        expect(() => formatPrice(1000, 'INVALID')).toThrow('Invalid currency code: INVALID');
      });
    });
  });
});