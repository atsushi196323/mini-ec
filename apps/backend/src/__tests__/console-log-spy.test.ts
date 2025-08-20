import { Request, Response, NextFunction } from 'express';

import { errorHandler, AppError } from '../middlewares/error.middleware';

describe('Console Log Spy Tests', () => {
  let mockRequest: Partial<Request>;
  let mockResponse: Partial<Response>;
  let mockNext: NextFunction;
  let consoleErrorSpy: jest.SpyInstance;

  beforeEach(() => {
    mockRequest = {};
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    mockNext = jest.fn();
    
    consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  describe('errorHandler middleware', () => {
    it('should not call console.error for AppError instances', () => {
      const appError = new AppError(400, 'Bad Request');

      errorHandler(appError, mockRequest as Request, mockResponse as Response, mockNext);

      expect(consoleErrorSpy).not.toHaveBeenCalled();
      expect(mockResponse.status).toHaveBeenCalledWith(400);
      expect(mockResponse.json).toHaveBeenCalledWith({
        status: 'error',
        message: 'Bad Request',
      });
    });

    it('should call console.error once for unexpected errors in non-test environment', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';
      
      const unexpectedError = new Error('Database connection failed');

      errorHandler(unexpectedError, mockRequest as Request, mockResponse as Response, mockNext);

      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
      expect(consoleErrorSpy).toHaveBeenCalledWith('Unexpected error:', unexpectedError);
      expect(mockResponse.status).toHaveBeenCalledWith(500);
      expect(mockResponse.json).toHaveBeenCalledWith({
        status: 'error',
        message: 'Internal server error',
      });
      
      process.env.NODE_ENV = originalEnv;
    });

    it('should call console.error with correct arguments for TypeError in non-test environment', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';
      
      const typeError = new TypeError('Cannot read property of undefined');

      errorHandler(typeError, mockRequest as Request, mockResponse as Response, mockNext);

      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
      expect(consoleErrorSpy).toHaveBeenCalledWith('Unexpected error:', typeError);
      expect(consoleErrorSpy.mock.calls[0]).toEqual(['Unexpected error:', typeError]);
      
      process.env.NODE_ENV = originalEnv;
    });

    it('should call console.error with specific error message in non-test environment', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';
      
      const customError = new Error('Network timeout occurred');

      errorHandler(customError, mockRequest as Request, mockResponse as Response, mockNext);

      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
      expect(consoleErrorSpy).toHaveBeenCalledWith('Unexpected error:', customError);
      expect(consoleErrorSpy.mock.calls[0][1].message).toBe('Network timeout occurred');
      
      process.env.NODE_ENV = originalEnv;
    });

    it('should handle multiple consecutive errors and log each one in non-test environment', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';
      
      const error1 = new Error('First error');
      const error2 = new Error('Second error');

      errorHandler(error1, mockRequest as Request, mockResponse as Response, mockNext);
      errorHandler(error2, mockRequest as Request, mockResponse as Response, mockNext);

      expect(consoleErrorSpy).toHaveBeenCalledTimes(2);
      expect(consoleErrorSpy).toHaveBeenNthCalledWith(1, 'Unexpected error:', error1);
      expect(consoleErrorSpy).toHaveBeenNthCalledWith(2, 'Unexpected error:', error2);
      
      process.env.NODE_ENV = originalEnv;
    });

    it('should verify console.error call arguments using toHaveBeenCalledWith in non-test environment', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';
      
      const syntaxError = new SyntaxError('Unexpected token in JSON');

      errorHandler(syntaxError, mockRequest as Request, mockResponse as Response, mockNext);

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        expect.stringMatching(/^Unexpected error:$/),
        expect.objectContaining({
          name: 'SyntaxError',
          message: 'Unexpected token in JSON'
        })
      );
      
      process.env.NODE_ENV = originalEnv;
    });

    it('should verify console.error was called with exact string and error object in non-test environment', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';
      
      const rangeError = new RangeError('Array length must be positive');

      errorHandler(rangeError, mockRequest as Request, mockResponse as Response, mockNext);

      expect(consoleErrorSpy).toHaveBeenCalledWith(
        'Unexpected error:',
        expect.any(RangeError)
      );
      
      const [logMessage, errorObj] = consoleErrorSpy.mock.calls[0];
      expect(logMessage).toBe('Unexpected error:');
      expect(errorObj).toBeInstanceOf(RangeError);
      expect(errorObj.message).toBe('Array length must be positive');
      
      process.env.NODE_ENV = originalEnv;
    });
  });

  describe('Custom Logger Function Tests', () => {
    let logSpy: jest.SpyInstance;
    let warnSpy: jest.SpyInstance;

    const logger = {
      info: (message: string, ...args: unknown[]) => {
        console.log(`[INFO] ${message}`, ...args);
      },
      warn: (message: string, ...args: unknown[]) => {
        console.warn(`[WARN] ${message}`, ...args);
      },
      error: (message: string, ...args: unknown[]) => {
        console.error(`[ERROR] ${message}`, ...args);
      }
    };

    beforeEach(() => {
      logSpy = jest.spyOn(console, 'log').mockImplementation();
      warnSpy = jest.spyOn(console, 'warn').mockImplementation();
    });

    afterEach(() => {
      logSpy.mockRestore();
      warnSpy.mockRestore();
    });

    it('should verify logger.info calls console.log with correct format', () => {
      logger.info('User logged in', { userId: 123, username: 'john_doe' });

      expect(logSpy).toHaveBeenCalledTimes(1);
      expect(logSpy).toHaveBeenCalledWith(
        '[INFO] User logged in',
        { userId: 123, username: 'john_doe' }
      );
    });

    it('should verify logger.warn calls console.warn with multiple arguments', () => {
      const userData = { id: 456, name: 'Jane' };
      logger.warn('Rate limit approaching', userData, 'Additional context');

      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy).toHaveBeenCalledWith(
        '[WARN] Rate limit approaching',
        userData,
        'Additional context'
      );
    });

    it('should verify logger.error calls console.error with proper formatting', () => {
      const errorData = { code: 'DB_CONNECTION_FAILED', timestamp: '2024-01-01T10:00:00Z' };
      logger.error('Database connection failed', errorData);

      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);
      expect(consoleErrorSpy).toHaveBeenCalledWith(
        '[ERROR] Database connection failed',
        errorData
      );
    });

    it('should track multiple logger calls and verify call order', () => {
      logger.info('Starting operation');
      logger.warn('Operation may take longer than expected');
      logger.error('Operation failed');

      expect(logSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(consoleErrorSpy).toHaveBeenCalledTimes(1);

      expect(logSpy).toHaveBeenCalledWith('[INFO] Starting operation');
      expect(warnSpy).toHaveBeenCalledWith('[WARN] Operation may take longer than expected');
      expect(consoleErrorSpy).toHaveBeenCalledWith('[ERROR] Operation failed');
    });

    it('should verify logger methods handle empty arguments correctly', () => {
      logger.info('Simple message');
      logger.warn('Warning without extra data');
      logger.error('Error occurred');

      expect(logSpy).toHaveBeenCalledWith('[INFO] Simple message');
      expect(warnSpy).toHaveBeenCalledWith('[WARN] Warning without extra data');
      expect(consoleErrorSpy).toHaveBeenCalledWith('[ERROR] Error occurred');
    });
  });

  describe('Retry Mechanism Logger Tests', () => {
    let logSpy: jest.SpyInstance;

    const retryLogger = {
      logRetryAttempt: (attempt: number, maxRetries: number, delay: number) => {
        console.log(`Retry attempt ${attempt + 1}/${maxRetries} after ${delay}ms`);
      }
    };

    beforeEach(() => {
      logSpy = jest.spyOn(console, 'log').mockImplementation();
    });

    afterEach(() => {
      logSpy.mockRestore();
    });

    it('should verify retry log calls with specific parameters', () => {
      retryLogger.logRetryAttempt(0, 3, 1000);
      retryLogger.logRetryAttempt(1, 3, 2000);
      retryLogger.logRetryAttempt(2, 3, 4000);

      expect(logSpy).toHaveBeenCalledTimes(3);
      expect(logSpy).toHaveBeenNthCalledWith(1, 'Retry attempt 1/3 after 1000ms');
      expect(logSpy).toHaveBeenNthCalledWith(2, 'Retry attempt 2/3 after 2000ms');
      expect(logSpy).toHaveBeenNthCalledWith(3, 'Retry attempt 3/3 after 4000ms');
    });

    it('should verify retry log message format using pattern matching', () => {
      retryLogger.logRetryAttempt(1, 5, 1500);

      expect(logSpy).toHaveBeenCalledWith(
        expect.stringMatching(/^Retry attempt \d+\/\d+ after \d+ms$/)
      );
    });

    it('should verify retry log arguments using mock.calls', () => {
      retryLogger.logRetryAttempt(2, 4, 3000);

      const [logMessage] = logSpy.mock.calls[0];
      expect(logMessage).toBe('Retry attempt 3/4 after 3000ms');
      expect(logSpy.mock.calls).toHaveLength(1);
    });
  });

  describe('Conditional Logging Tests', () => {
    let logSpy: jest.SpyInstance;
    let debugSpy: jest.SpyInstance;

    const conditionalLogger = {
      debug: (message: string, isDebugMode: boolean = false) => {
        if (isDebugMode) {
          console.log(`[DEBUG] ${message}`);
        }
      },
      logIfError: (error: Error | null, context: string) => {
        if (error) {
          console.error(`Error in ${context}:`, error.message);
        }
      }
    };

    beforeEach(() => {
      logSpy = jest.spyOn(console, 'log').mockImplementation();
      debugSpy = jest.spyOn(console, 'error').mockImplementation();
    });

    afterEach(() => {
      logSpy.mockRestore();
      debugSpy.mockRestore();
    });

    it('should not call console.log when debug mode is false', () => {
      conditionalLogger.debug('Debug message', false);

      expect(logSpy).not.toHaveBeenCalled();
    });

    it('should call console.log when debug mode is true', () => {
      conditionalLogger.debug('Debug message', true);

      expect(logSpy).toHaveBeenCalledTimes(1);
      expect(logSpy).toHaveBeenCalledWith('[DEBUG] Debug message');
    });

    it('should not call console.error when no error is provided', () => {
      conditionalLogger.logIfError(null, 'user authentication');

      expect(debugSpy).not.toHaveBeenCalled();
    });

    it('should call console.error when error is provided', () => {
      const error = new Error('Authentication failed');
      conditionalLogger.logIfError(error, 'user authentication');

      expect(debugSpy).toHaveBeenCalledTimes(1);
      expect(debugSpy).toHaveBeenCalledWith(
        'Error in user authentication:',
        'Authentication failed'
      );
    });

    it('should verify conditional logging behavior across multiple calls', () => {
      conditionalLogger.debug('First debug', false);
      conditionalLogger.debug('Second debug', true);
      conditionalLogger.debug('Third debug', false);
      conditionalLogger.debug('Fourth debug', true);

      expect(logSpy).toHaveBeenCalledTimes(2);
      expect(logSpy).toHaveBeenNthCalledWith(1, '[DEBUG] Second debug');
      expect(logSpy).toHaveBeenNthCalledWith(2, '[DEBUG] Fourth debug');
    });
  });
});