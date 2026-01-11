import type { APIError } from './types';

/**
 * Base error class for FluxTokens API errors
 */
export class FluxTokensError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly code?: string | null,
    public readonly type?: string,
    public readonly param?: string | null
  ) {
    super(message);
    this.name = 'FluxTokensError';
    Object.setPrototypeOf(this, FluxTokensError.prototype);
  }

  static fromAPIError(error: APIError, status?: number): FluxTokensError {
    return new FluxTokensError(
      error.message,
      status,
      error.code,
      error.type,
      error.param
    );
  }
}

/**
 * Error thrown when authentication fails (401)
 */
export class AuthenticationError extends FluxTokensError {
  constructor(message: string = 'Invalid API key') {
    super(message, 401, 'invalid_api_key', 'authentication_error');
    this.name = 'AuthenticationError';
    Object.setPrototypeOf(this, AuthenticationError.prototype);
  }
}

/**
 * Error thrown when rate limit is exceeded (429)
 */
export class RateLimitError extends FluxTokensError {
  constructor(
    message: string = 'Rate limit exceeded',
    public readonly retryAfter?: number
  ) {
    super(message, 429, 'rate_limit_exceeded', 'rate_limit_error');
    this.name = 'RateLimitError';
    Object.setPrototypeOf(this, RateLimitError.prototype);
  }
}

/**
 * Error thrown when balance is insufficient (402)
 */
export class InsufficientBalanceError extends FluxTokensError {
  constructor(message: string = 'Insufficient balance') {
    super(message, 402, 'insufficient_balance', 'payment_required');
    this.name = 'InsufficientBalanceError';
    Object.setPrototypeOf(this, InsufficientBalanceError.prototype);
  }
}

/**
 * Error thrown when request is invalid (400)
 */
export class BadRequestError extends FluxTokensError {
  constructor(message: string, code?: string | null, param?: string | null) {
    super(message, 400, code, 'invalid_request_error', param);
    this.name = 'BadRequestError';
    Object.setPrototypeOf(this, BadRequestError.prototype);
  }
}

/**
 * Error thrown when server error occurs (500+)
 */
export class InternalServerError extends FluxTokensError {
  constructor(message: string = 'Internal server error') {
    super(message, 500, 'internal_error', 'server_error');
    this.name = 'InternalServerError';
    Object.setPrototypeOf(this, InternalServerError.prototype);
  }
}

/**
 * Error thrown when request times out
 */
export class TimeoutError extends FluxTokensError {
  constructor(message: string = 'Request timed out') {
    super(message, undefined, 'timeout', 'timeout_error');
    this.name = 'TimeoutError';
    Object.setPrototypeOf(this, TimeoutError.prototype);
  }
}

/**
 * Error thrown when connection fails
 */
export class ConnectionError extends FluxTokensError {
  constructor(message: string = 'Connection failed') {
    super(message, undefined, 'connection_error', 'connection_error');
    this.name = 'ConnectionError';
    Object.setPrototypeOf(this, ConnectionError.prototype);
  }
}
