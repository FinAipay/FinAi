/**
 * Server Utilities
 *
 * Utility functions for server middleware.
 */

import { randomBytes } from 'crypto';

/**
 * Generate a unique request ID
 */
export function generateRequestId(): string {
  return `req_${randomBytes(8).toString('hex')}`;
}

/**
 * Generate a unique payment ID
 */
export function generatePaymentId(): string {
  return `pay_${randomBytes(16).toString('hex')}`;
}

/**
 * Validate payment amount
 */
export function validatePaymentAmount(amount: string): boolean {
  try {
    const num = BigInt(amount);
    return num > 0n;
  } catch {
    return false;
  }
}

/**
 * Format payment amount for display
 */
export function formatPaymentAmount(amount: string, decimals: number = 18): string {
  try {
    const num = BigInt(amount);
    const divisor = BigInt(10 ** decimals);
    const integerPart = num / divisor;
    const fractionalPart = num % divisor;

    if (fractionalPart === 0n) {
      return integerPart.toString();
    }

    const fractionalStr = fractionalPart.toString().padStart(decimals, '0');
    const trimmedFractional = fractionalStr.replace(/0+$/, '');

    return trimmedFractional ? `${integerPart}.${trimmedFractional}` : integerPart.toString();
  } catch {
    return amount;
  }
}

/**
 * Check if a network is supported
 */
export function isNetworkSupported(network: string, supportedNetworks: string[]): boolean {
  return supportedNetworks.length === 0 || supportedNetworks.includes(network);
}

/**
 * Get current timestamp in seconds
 */
export function getCurrentTimestamp(): number {
  return Math.floor(Date.now() / 1000);
}

/**
 * Check if payment has expired
 */
export function isPaymentExpired(validUntil: number): boolean {
  return getCurrentTimestamp() > validUntil;
}

/**
 * Calculate payment timeout
 */
export function calculatePaymentTimeout(maxTimeoutSeconds: number): number {
  return getCurrentTimestamp() + maxTimeoutSeconds;
}

/**
 * Create cache key for payment verification
 */
export function createPaymentCacheKey(payload: any, requirements: any): string {
  // Create a deterministic cache key based on payment data
  const data = JSON.stringify({
    x402Version: payload.x402Version,
    scheme: payload.scheme,
    network: payload.network,
    amount: requirements.maxAmountRequired,
    asset: requirements.asset,
    payTo: requirements.payTo,
  });

  // Simple hash for cache key (in production, use proper hashing)
  let hash = 0;
  for (let i = 0; i < data.length; i++) {
    const char = data.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }

  return `payment:${Math.abs(hash)}`;
}

/**
 * Safe JSON parse with error handling
 */
export function safeJsonParse<T = any>(json: string, defaultValue: T): T {
  try {
    return JSON.parse(json);
  } catch {
    return defaultValue;
  }
}

/**
 * Safe base64 decode
 */
export function safeBase64Decode(base64: string): string | null {
  try {
    return Buffer.from(base64, 'base64').toString('utf-8');
  } catch {
    return null;
  }
}

/**
 * Safe base64 encode
 */
export function safeBase64Encode(data: string): string {
  try {
    return Buffer.from(data, 'utf-8').toString('base64');
  } catch {
    return '';
  }
}
