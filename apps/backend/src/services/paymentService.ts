import { type PaymentRequest, type PaymentResponse, type PaymentMethod } from '../types/order';

interface PaymentGatewayResponse {
  success: boolean;
  transactionId: string;
  status: 'completed' | 'failed' | 'pending';
  errorCode?: string;
  errorMessage?: string;
  gatewayData?: any;
}

let paymentRecords: Array<{
  paymentId: string;
  orderId: string;
  amount: number;
  status: 'completed' | 'failed' | 'pending' | 'refunded';
  transactionId?: string;
  createdAt: Date;
  updatedAt: Date;
}> = [];

let paymentIdCounter = 1;

export class PaymentService {
  async processPayment(request: PaymentRequest): Promise<PaymentResponse> {
    const paymentId = `PAY-${Date.now()}-${paymentIdCounter++}`;

    try {
      // Validate payment request
      this.validatePaymentRequest(request);

      // Process payment based on method
      const gatewayResponse = await this.processWithGateway(request);

      // Store payment record
      const paymentRecord = {
        paymentId,
        orderId: request.orderId,
        amount: request.amount,
        status: gatewayResponse.status,
        transactionId: gatewayResponse.transactionId,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      paymentRecords.push(paymentRecord);

      return {
        success: gatewayResponse.success,
        paymentId,
        transactionId: gatewayResponse.transactionId,
        status: gatewayResponse.status,
        errorMessage: gatewayResponse.errorMessage,
        gatewayResponse: gatewayResponse.gatewayData
      };

    } catch (error: any) {
      // Store failed payment record
      const paymentRecord = {
        paymentId,
        orderId: request.orderId,
        amount: request.amount,
        status: 'failed' as const,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      paymentRecords.push(paymentRecord);

      return {
        success: false,
        paymentId,
        status: 'failed',
        errorMessage: error.message || 'Payment processing failed'
      };
    }
  }

  async refundPayment(paymentId: string, amount?: number): Promise<PaymentResponse> {
    const paymentRecord = paymentRecords.find(p => p.paymentId === paymentId);
    
    if (!paymentRecord) {
      throw new Error('Payment record not found');
    }

    if (paymentRecord.status !== 'completed') {
      throw new Error('Payment cannot be refunded');
    }

    const refundAmount = amount || paymentRecord.amount;
    
    if (refundAmount > paymentRecord.amount) {
      throw new Error('Refund amount cannot exceed original payment amount');
    }

    try {
      // Simulate refund processing
      const refundResponse = await this.processRefundWithGateway(
        paymentRecord.transactionId || '',
        refundAmount
      );

      // Update payment record
      paymentRecord.status = 'refunded';
      paymentRecord.updatedAt = new Date();

      const refundId = `REF-${Date.now()}-${paymentIdCounter++}`;

      return {
        success: refundResponse.success,
        paymentId: refundId,
        transactionId: refundResponse.transactionId,
        status: 'completed',
        gatewayResponse: refundResponse.gatewayData
      };

    } catch (error: any) {
      return {
        success: false,
        paymentId: `REF-FAILED-${Date.now()}`,
        status: 'failed',
        errorMessage: error.message || 'Refund processing failed'
      };
    }
  }

  async getPaymentStatus(paymentId: string): Promise<{
    status: 'completed' | 'failed' | 'pending' | 'refunded';
    amount: number;
    transactionId?: string;
  } | null> {
    const paymentRecord = paymentRecords.find(p => p.paymentId === paymentId);
    
    if (!paymentRecord) {
      return null;
    }

    return {
      status: paymentRecord.status,
      amount: paymentRecord.amount,
      transactionId: paymentRecord.transactionId
    };
  }

  async getPaymentsByOrder(orderId: string): Promise<Array<{
    paymentId: string;
    amount: number;
    status: 'completed' | 'failed' | 'pending' | 'refunded';
    transactionId?: string;
    createdAt: Date;
  }>> {
    return paymentRecords
      .filter(p => p.orderId === orderId)
      .map(p => ({
        paymentId: p.paymentId,
        amount: p.amount,
        status: p.status,
        transactionId: p.transactionId,
        createdAt: p.createdAt
      }));
  }

  private validatePaymentRequest(request: PaymentRequest): void {
    if (!request.orderId) {
      throw new Error('Order ID is required');
    }

    if (!request.amount || request.amount <= 0) {
      throw new Error('Valid payment amount is required');
    }

    if (!request.currency) {
      throw new Error('Currency is required');
    }

    if (!request.paymentMethod.type) {
      throw new Error('Payment method is required');
    }

    this.validatePaymentMethod(request.paymentMethod);
  }

  private validatePaymentMethod(paymentMethod: PaymentMethod): void {
    switch (paymentMethod.type) {
      case 'credit_card':
      case 'debit_card': {
        this.validateCardPayment(paymentMethod);
        break;
      }
      case 'paypal': {
        this.validatePayPalPayment(paymentMethod);
        break;
      }
      case 'bank_transfer': {
        this.validateBankTransferPayment(paymentMethod);
        break;
      }
      default: {
        throw new Error('Unsupported payment method');
      }
    }
  }

  private validateCardPayment(paymentMethod: PaymentMethod): void {
    if (!paymentMethod.cardNumber) {
      throw new Error('Card number is required');
    }

    if (!paymentMethod.expiryMonth || !paymentMethod.expiryYear) {
      throw new Error('Card expiry date is required');
    }

    if (!paymentMethod.cvv) {
      throw new Error('CVV is required');
    }

    if (!paymentMethod.cardHolderName) {
      throw new Error('Card holder name is required');
    }

    // Basic card number validation (simplified)
    const cardNumber = paymentMethod.cardNumber.replaceAll(/\D/g, '');
    if (cardNumber.length < 13 || cardNumber.length > 19) {
      throw new Error('Invalid card number');
    }

    // Basic expiry validation
    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth() + 1;
    
    const expiryYear = Number.parseInt(paymentMethod.expiryYear);
    const expiryMonth = Number.parseInt(paymentMethod.expiryMonth);

    if (expiryYear < currentYear || (expiryYear === currentYear && expiryMonth < currentMonth)) {
      throw new Error('Card has expired');
    }

    // Basic CVV validation
    const cvv = paymentMethod.cvv.replaceAll(/\D/g, '');
    if (cvv.length < 3 || cvv.length > 4) {
      throw new Error('Invalid CVV');
    }
  }

  private validatePayPalPayment(paymentMethod: PaymentMethod): void {
    if (!paymentMethod.paypalEmail) {
      throw new Error('PayPal email is required');
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(paymentMethod.paypalEmail)) {
      throw new Error('Invalid PayPal email format');
    }
  }

  private validateBankTransferPayment(paymentMethod: PaymentMethod): void {
    if (!paymentMethod.bankAccount) {
      throw new Error('Bank account number is required');
    }

    // Basic bank account validation
    const accountNumber = paymentMethod.bankAccount.replaceAll(/\D/g, '');
    if (accountNumber.length < 8 || accountNumber.length > 17) {
      throw new Error('Invalid bank account number');
    }
  }

  private async processWithGateway(request: PaymentRequest): Promise<PaymentGatewayResponse> {
    // Simulate payment gateway processing
    await this.simulateNetworkDelay();

    const {paymentMethod} = request;

    // Simulate different outcomes based on payment method and test data
    return this.simulateGatewayResponse(paymentMethod, request.amount);
  }

  private async processRefundWithGateway(transactionId: string, amount: number): Promise<PaymentGatewayResponse> {
    // Simulate refund processing
    await this.simulateNetworkDelay();

    // Most refunds succeed in simulation
    const success = Math.random() > 0.05; // 95% success rate

    return {
      success,
      transactionId: `REF-${transactionId}`,
      status: success ? 'completed' : 'failed',
      errorMessage: success ? undefined : 'Refund failed at gateway',
      gatewayData: {
        refundAmount: amount,
        originalTransaction: transactionId
      }
    };
  }

  private simulateGatewayResponse(paymentMethod: PaymentMethod, amount: number): PaymentGatewayResponse {
    // Simulate different scenarios based on test conditions
    
    // Test card numbers for different outcomes
    if (paymentMethod.type === 'credit_card' || paymentMethod.type === 'debit_card') {
      const cardNumber = paymentMethod.cardNumber?.replace(/\D/g, '') || '';
      
      // Test cards
      if (cardNumber.endsWith('0000')) {
        return {
          success: false,
          transactionId: '',
          status: 'failed',
          errorCode: 'DECLINED',
          errorMessage: 'Card declined'
        };
      }
      
      if (cardNumber.endsWith('9999')) {
        return {
          success: false,
          transactionId: '',
          status: 'failed',
          errorCode: 'INSUFFICIENT_FUNDS',
          errorMessage: 'Insufficient funds'
        };
      }
    }

    // Test PayPal emails
    if (paymentMethod.type === 'paypal' && paymentMethod.paypalEmail?.includes('invalid')) {
        return {
          success: false,
          transactionId: '',
          status: 'failed',
          errorCode: 'INVALID_ACCOUNT',
          errorMessage: 'Invalid PayPal account'
        };
      }

    // Test bank accounts
    if (paymentMethod.type === 'bank_transfer' && paymentMethod.bankAccount?.includes('0000')) {
        return {
          success: false,
          transactionId: '',
          status: 'failed',
          errorCode: 'INVALID_ACCOUNT',
          errorMessage: 'Invalid bank account'
        };
      }

    // High amount transactions might be flagged for review
    if (amount > 10_000) {
      return {
        success: true,
        transactionId: `TXN-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`,
        status: 'pending',
        gatewayData: {
          requiresReview: true,
          reviewReason: 'High amount transaction'
        }
      };
    }

    // Default success response
    return {
      success: true,
      transactionId: `TXN-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`,
      status: 'completed',
      gatewayData: {
        authCode: Math.random().toString(36).slice(2, 8).toUpperCase(),
        processingTime: Math.floor(Math.random() * 3000) + 500
      }
    };
  }

  private async simulateNetworkDelay(): Promise<void> {
    const delay = Math.floor(Math.random() * 2000) + 500; // 500-2500ms
    await new Promise(resolve => setTimeout(resolve, delay));
  }

  resetDatabase(): void {
    paymentRecords = [];
    paymentIdCounter = 1;
  }
}

export const paymentService = new PaymentService();