/**
 * Payment Scheme Registry
 *
 * Manages and provides access to payment scheme handlers.
 */

import {
  PaymentSchemeRegistry as IPaymentSchemeRegistry,
  PaymentSchemeHandler,
  PaymentRequirements,
  TokenStandard
} from '@finai/core';
import { ExactEVMScheme } from './exact/evm';
import { ExactSVMScheme } from './exact/svm';
import { ExactPermitEVMScheme } from './exact-permit/evm';

export class PaymentSchemeRegistry implements IPaymentSchemeRegistry {
  private handlers = new Map<string, PaymentSchemeHandler>();
  // Store all handlers for the same scheme (to support multi-chain)
  private handlersByScheme = new Map<string, PaymentSchemeHandler[]>();

  constructor() {
    // Don't auto-register schemes - let users register explicitly
    // this.registerDefaultSchemes();
  }

  /**
   * Register a payment scheme handler
   */
  registerScheme(handler: PaymentSchemeHandler): void;
  registerScheme(scheme: string, handler: PaymentSchemeHandler): void;
  registerScheme(handlerOrScheme: PaymentSchemeHandler | string, handler?: PaymentSchemeHandler): void {
    let actualHandler: PaymentSchemeHandler;
    let schemeId: string;

    if (typeof handlerOrScheme === 'string') {
      // Two-parameter version: registerScheme(scheme, handler)
      schemeId = handlerOrScheme;
      actualHandler = handler!;
    } else {
      // One-parameter version: registerScheme(handler)
      actualHandler = handlerOrScheme;
      schemeId = actualHandler.scheme;
    }

    // Create a unique key for this handler: scheme + chainTypes
    const chainTypesKey = actualHandler.supportedChainTypes.sort().join(',');
    const uniqueKey = `${schemeId}:${chainTypesKey}`;
    this.handlers.set(uniqueKey, actualHandler);

    // Also maintain a list of all handlers for this scheme
    if (!this.handlersByScheme.has(schemeId)) {
      this.handlersByScheme.set(schemeId, []);
    }
    this.handlersByScheme.get(schemeId)!.push(actualHandler);
  }

  /**
   * Get payment scheme handler by scheme name
   * Returns the first matching handler (for backward compatibility)
   */
  getSchemeHandler(scheme: string): PaymentSchemeHandler | undefined {
    const handlers = this.handlersByScheme.get(scheme);
    return handlers && handlers.length > 0 ? handlers[0] : undefined;
  }

  /**
   * Get all handlers for a specific scheme
   */
  getSchemeHandlers(scheme: string): PaymentSchemeHandler[] {
    return this.handlersByScheme.get(scheme) || [];
  }

  /**
   * Get all registered scheme handlers
   */
  getAllSchemes(): PaymentSchemeHandler[];

  /**
   * Get all registered scheme names (for testing compatibility)
   */
  getAllSchemes(returnNames?: boolean): string[] | PaymentSchemeHandler[];

  getAllSchemes(returnNames?: boolean): string[] | PaymentSchemeHandler[] {
    if (returnNames) {
      return Array.from(this.handlersByScheme.keys());
    }
    
    // Return all handlers (flattened from handlersByScheme)
    const allHandlers: PaymentSchemeHandler[] = [];
    for (const handlers of this.handlersByScheme.values()) {
      allHandlers.push(...handlers);
    }
    return allHandlers;
  }

  /**
   * Find suitable schemes for given requirements
   */
  findSuitableSchemes(
    requirements: PaymentRequirements,
    chainType: string,
    tokenStandard: TokenStandard
  ): PaymentSchemeHandler[] {
    const suitableSchemes: PaymentSchemeHandler[] = [];

    for (const handler of this.handlers.values()) {
      if (
        handler.supportedChainTypes.includes(chainType) &&
        handler.supportedTokenStandards.includes(tokenStandard) &&
        handler.supportedNetworks.includes(requirements.network)
      ) {
        suitableSchemes.push(handler);
      }
    }

    return suitableSchemes;
  }

  /**
   * Check if a scheme is supported for given parameters
   */
  isSchemeSupported(
    scheme: string,
    network: string,
    tokenStandard: TokenStandard
  ): boolean {
    const handler = this.handlers.get(scheme);
    if (!handler) return false;

    return (
      handler.supportedNetworks.includes(network) &&
      handler.supportedTokenStandards.includes(tokenStandard)
    );
  }

  /**
   * Check if a scheme supports a network (for testing compatibility)
   */
  supportsNetwork(scheme: string, network: string): boolean {
    const handler = this.handlers.get(scheme);
    if (!handler) return false;

    return handler.supportedNetworks.includes(network);
  }

  /**
   * Get supported schemes for a network and token standard
   */
  getSupportedSchemes(
    network: string,
    tokenStandard: TokenStandard
  ): string[] {
    const supportedSchemes: string[] = [];

    for (const [scheme, handler] of this.handlers) {
      if (
        handler.supportedNetworks.includes(network) &&
        handler.supportedTokenStandards.includes(tokenStandard)
      ) {
        supportedSchemes.push(scheme);
      }
    }

    return supportedSchemes;
  }

  /**
   * Get schemes that support specific capabilities
   */
  getSchemesWithCapabilities(capabilities: string[]): PaymentSchemeHandler[] {
    return this.getAllSchemes().filter(handler =>
      capabilities.every(cap => handler.capabilities.includes(cap as any))
    );
  }

  /**
   * Remove a scheme handler
   */
  removeScheme(scheme: string): void {
    this.handlers.delete(scheme);
  }

  /**
   * Clear all registered schemes
   */
  clearSchemes(): void {
    this.handlers.clear();
  }

  /**
   * Get scheme statistics
   */
  getStatistics() {
    const stats = {
      totalSchemes: this.handlers.size,
      schemesByChainType: {} as Record<string, number>,
      schemesByTokenStandard: {} as Record<string, number>,
      capabilities: {} as Record<string, number>,
    };

    for (const handler of this.handlers.values()) {
      // Count by chain type
      for (const chainType of handler.supportedChainTypes) {
        stats.schemesByChainType[chainType] =
          (stats.schemesByChainType[chainType] || 0) + 1;
      }

      // Count by token standard
      for (const tokenStandard of handler.supportedTokenStandards) {
        stats.schemesByTokenStandard[tokenStandard] =
          (stats.schemesByTokenStandard[tokenStandard] || 0) + 1;
      }

      // Count capabilities
      for (const capability of handler.capabilities) {
        stats.capabilities[capability] =
          (stats.capabilities[capability] || 0) + 1;
      }
    }

    return stats;
  }

  /**
   * Register default payment schemes
   */
  private registerDefaultSchemes(): void {
    // Register exact scheme for EVM
    this.registerScheme(new ExactEVMScheme());

    // Register exact scheme for SVM
    this.registerScheme(new ExactSVMScheme());

    // Register exact-permit scheme for EVM
    this.registerScheme(new ExactPermitEVMScheme());

    // TODO: Register SVM permit schemes when implemented
    // this.registerScheme(new ExactPermitSVMScheme());
  }
}
