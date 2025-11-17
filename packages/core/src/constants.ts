/**
 * FinAI Payment Protocol Core Constants
 *
 * This file defines the core constants for the x402 payment protocol implementation.
 */

// x402 Protocol Version
export const X402_VERSION = 1;

// Supported x402 versions (frozen to ensure immutability)
export const SUPPORTED_X402_VERSIONS = Object.freeze([1] as const);

// Payment schemes supported by the protocol (frozen to ensure immutability)
export const PAYMENT_SCHEMES = Object.freeze(['exact', 'exact-permit'] as const);

// Export types
export type X402Version = typeof SUPPORTED_X402_VERSIONS[number];
export type PaymentScheme = typeof PAYMENT_SCHEMES[number];
