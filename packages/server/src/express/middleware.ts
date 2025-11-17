/**
 * Express Payment Middleware
 *
 * Express.js middleware for FinAI x402 payment protocol.
 */

import { Request, Response, NextFunction } from 'express';
import { PaymentMiddleware } from '../middleware';
import { PaymentMiddlewareConfig, PaymentContext, RoutePaymentConfig, PaymentRequiredResponse, PaymentErrorResponse, PaymentCache, RateLimitStore } from '../types';
import { FacilitatorClient } from '@finai/facilitator';
import { generateRequestId } from '../utils';
import { FinAIError } from '@finai/core';

export class ExpressPaymentMiddleware extends PaymentMiddleware {
  private eventListeners: { [event: string]: Function[] } = {};
  private defaultRouteConfig?: RoutePaymentConfig;

  constructor(
    config: PaymentMiddlewareConfig,
    facilitatorClient?: FacilitatorClient,
    cache?: PaymentCache,
    rateLimitStore?: RateLimitStore,
    defaultRouteConfig?: RoutePaymentConfig
  ) {
    super(config, facilitatorClient, cache, rateLimitStore);
    this.defaultRouteConfig = defaultRouteConfig;
  }

  // Event listener support
  on(event: string, listener: Function): void {
    if (!this.eventListeners[event]) {
      this.eventListeners[event] = [];
    }
    this.eventListeners[event].push(listener);
  }

  private emit(event: string, data: any): void {
    if (this.eventListeners[event]) {
      this.eventListeners[event].forEach(listener => {
        try {
          listener(data);
        } catch (error) {
          console.error(`Event listener error for ${event}:`, error);
        }
      });
    }
  }

  /**
   * Create Express middleware function
   */
  createMiddleware(routeConfig?: RoutePaymentConfig) {
    return async (req: Request, res: Response, next: NextFunction) => {
      try {
        // Create payment context
        const context: PaymentContext = {
          requestId: generateRequestId(),
          clientIp: this.getClientIp(req),
          userAgent: req.headers['user-agent'],
          timestamp: new Date(),
          method: req.method,
          path: req.path,
          headers: {
            ...this.normalizeHeaders(req.headers),
            'x-forwarded-proto': req.protocol || 'http',
            'x-forwarded-host': req.headers.host,
            'x-original-url': req.originalUrl || req.path, // Add original URL for resource construction
          },
          metadata: {
            query: req.query,
            params: req.params,
          },
        };

        // Create payment handler
        const handler = this.createPaymentHandler(routeConfig);

        // Execute payment logic
        const result = await handler(context, async () => {
          // Payment succeeded, now let the route handler execute
        });

        // If payment middleware returned settlement headers, set them before calling route handler
        if (result && result.headers) {
          Object.entries(result.headers).forEach(([key, value]) => {
            res.setHeader(key, value as string);
          });
          console.log('🔍 [ExpressMiddleware] Payment successful, x-payment-response header set');
        }

        // Continue to route handler
        next();
      } catch (error) {
        this.handleExpressError(error, res);
      }
    };
  }

  /**
   * Create payment route wrapper
   */
  paymentRoute(routeConfig: RoutePaymentConfig) {
    return (handler: (req: Request, res: Response, next?: NextFunction) => any) => {
      return async (req: Request, res: Response, next: NextFunction) => {
        try {
          // Create payment context
          const context: PaymentContext = {
            requestId: generateRequestId(),
            clientIp: this.getClientIp(req),
            userAgent: req.headers['user-agent'],
            timestamp: new Date(),
            method: req.method,
            path: req.path,
            headers: {
              ...this.normalizeHeaders(req.headers),
              'x-original-url': req.originalUrl || req.path, // Add original URL for resource construction
            },
            metadata: {
              query: req.query,
              params: req.params,
            },
          };

          // Create payment handler
          const paymentHandler = this.createPaymentHandler(routeConfig);

          // Execute payment logic and then the actual handler
          await paymentHandler(context, async () => {
            return handler(req, res, next);
          });
        } catch (error) {
          this.handleExpressError(error, res);
        }
      };
    };
  }

  /**
   * Get client IP address
   */
  private getClientIp(req: Request): string {
    return (
      req.headers['x-forwarded-for'] as string ||
      req.headers['x-real-ip'] as string ||
      req.connection.remoteAddress ||
      req.socket.remoteAddress ||
      'unknown'
    ).split(',')[0].trim();
  }

  /**
   * Normalize headers to lowercase string values
   */
  private normalizeHeaders(headers: Request['headers']): Record<string, string> {
    const normalized: Record<string, string> = {};

    for (const [key, value] of Object.entries(headers)) {
      if (Array.isArray(value)) {
        normalized[key.toLowerCase()] = value.join(', ');
      } else if (value !== undefined) {
        normalized[key.toLowerCase()] = String(value);
      }
    }

    return normalized;
  }

  /**
   * Handle Express error responses
   */
  private handleExpressError(error: unknown, res: Response): void {
    if (error instanceof FinAIError) {
      // Payment required error
      if (error.code === 'PAYMENT_INSUFFICIENT_FUNDS' && (error as any).responseData) {
        const responseData = (error as any).responseData as PaymentRequiredResponse;
        res.status(402).json(responseData);
        return;
      }

      // Other payment errors
      const errorResponse: PaymentErrorResponse = {
        error: error.message,
        code: error.code,
        details: this.getConfig().errorHandling?.includeStackTrace ? error.stack : undefined,
        timestamp: new Date().toISOString(),
      };

      res.status(error.httpStatusCode || 500).json(errorResponse);
      return;
    }

    // Generic error
    const errorResponse: PaymentErrorResponse = {
      error: error instanceof Error ? error.message : 'Internal server error',
      code: 'INTERNAL_ERROR',
      details: this.getConfig().errorHandling?.includeStackTrace && error instanceof Error
        ? error.stack
        : undefined,
      timestamp: new Date().toISOString(),
    };

    res.status(500).json(errorResponse);
  }

  /**
   * Create route-based middleware (compatible with original x402 format)
   */
  createRouteMiddleware(config: {
    routes: Record<string, {
      price: string | { amount: string; asset: { address: string; decimals: number; eip712?: { name: string; version: string } } };
      network: string;
      config?: {
        description?: string;
        mimeType?: string;
        maxTimeoutSeconds?: number;
      };
    }>;
    payTo: string;
  }) {
    // Pre-compile route patterns
    const routePatterns = this.compileRoutePatterns(config.routes);

    return (req: Request, res: Response, next: NextFunction) => {
      const matchingRoute = this.findMatchingRoute(routePatterns, req.path, req.method);

      if (!matchingRoute) {
        return next();
      }

      const { price, network, routeConfig } = matchingRoute;
      const processedPrice = this.processPrice(price, network);

      if ("error" in processedPrice) {
        throw createFinAIError(
          new Error(processedPrice.error),
          ERROR_CODES.CONFIG_MISSING
        );
      }

      const { maxAmountRequired, asset, eip712 } = processedPrice;

      // Create route config compatible with our middleware
      const middlewareConfig: RoutePaymentConfig = {
        networks: [network],
        asset: asset.address,
        amount: maxAmountRequired,
        recipient: config.payTo,
        description: routeConfig?.description || 'Access to protected resource',
        mimeType: routeConfig?.mimeType || 'application/json',
        maxTimeoutSeconds: routeConfig?.maxTimeoutSeconds || 60,
        customRequirements: eip712,
      };

      // Use existing middleware
      const middleware = this.createMiddleware(middlewareConfig);
      return middleware(req, res, next);
    };
  }

  /**
   * Compile route patterns for matching
   */
  private compileRoutePatterns(routes: Record<string, any>) {
    const patterns: Array<{
      pattern: RegExp;
      methods: string[];
      config: any;
    }> = [];

    for (const [routeKey, routeConfig] of Object.entries(routes)) {
      const [method, path] = routeKey.split(' ');
      const pattern = new RegExp(
        '^' + path.replace(/\*/g, '.*') + '$'
      );

      patterns.push({
        pattern,
        methods: method === '*' ? ['GET', 'POST', 'PUT', 'DELETE'] : [method],
        config: routeConfig,
      });
    }

    return patterns;
  }

  /**
   * Find matching route for request
   */
  private findMatchingRoute(routePatterns: any[], path: string, method: string) {
    for (const route of routePatterns) {
      if (route.methods.includes(method) && route.pattern.test(path)) {
        return route.config;
      }
    }
    return null;
  }

  /**
   * Process price configuration (support both dollar and atomic amounts)
   */
  private processPrice(
    price: string | { amount: string; asset: any },
    network: string
  ): { maxAmountRequired: string; asset: any; eip712?: any } | { error: string } {
    if (typeof price === 'string') {
      // Handle dollar format like "$0.01"
      if (price.startsWith('$')) {
        const dollarAmount = parseFloat(price.substring(1));
        if (isNaN(dollarAmount)) {
          return { error: `Invalid dollar amount: ${price}` };
        }

        // Convert to atomic units (assuming USDC with 6 decimals)
        const atomicAmount = Math.floor(dollarAmount * 1000000); // 1 USDC = 1,000,000 micro USDC

        return {
          maxAmountRequired: atomicAmount.toString(),
          asset: {
            address: this.getDefaultTokenAddress(network),
            decimals: 6,
            eip712: this.getDefaultEIP712(network),
          },
          eip712: this.getDefaultEIP712(network),
        };
      } else {
        return { error: `Unsupported price format: ${price}` };
      }
    } else {
      // Handle atomic amount format
      return {
        maxAmountRequired: price.amount,
        asset: price.asset,
        eip712: price.asset.eip712,
      };
    }
  }

  /**
   * Get default token address for network
   */
  private getDefaultTokenAddress(network: string): string {
    // Default USDC addresses
    const defaults: Record<string, string> = {
      'base-sepolia': '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
      'ethereum': '0xA0b86a33E6441e88C5F2712C3E9b74F5c4d6E3E5',
      'bsc-testnet': '0xB59a5A42c957633f72E1d83ea966097Ac85f5672',
    };
    return defaults[network] || defaults['base-sepolia'];
  }

  /**
   * Get default EIP712 configuration for network
   */
  private getDefaultEIP712(network: string) {
    const defaults: Record<string, { name: string; version: string }> = {
      'base-sepolia': { name: 'USDC', version: '2' },
      'ethereum': { name: 'USD Coin', version: '2' },
      'bsc-testnet': { name: 'Test USDC', version: '1' },
    };
    return defaults[network] || defaults['base-sepolia'];
  }

  /**
   * Convenience method for protecting routes
   */
  protectRoute(routeConfig?: RoutePaymentConfig) {
    return this.createMiddleware(routeConfig || this.defaultRouteConfig);
  }
}

/**
 * Convenience function to create Express payment middleware
 */
export function createPaymentMiddleware(
  config: PaymentMiddlewareConfig,
  facilitatorClient?: FacilitatorClient,
  cache?: PaymentCache,
  rateLimitStore?: RateLimitStore
): ExpressPaymentMiddleware {
  return new ExpressPaymentMiddleware(config, facilitatorClient, cache, rateLimitStore);
}

/**
 * Convenience function for payment-protected routes
 */
export function paymentRoute(
  middleware: ExpressPaymentMiddleware,
  config: RoutePaymentConfig
) {
  return middleware.paymentRoute(config);
}

/**
 * Create simple payment middleware that auto-loads config from environment
 * Perfect for existing Express projects that just want to add payment protection
 */
export function createSimplePaymentMiddleware(
  defaultRouteConfig?: RoutePaymentConfig
): ExpressPaymentMiddleware {
  // Auto-load configuration from environment
  const config: PaymentMiddlewareConfig = {
    facilitatorUrl: process.env.FACILITATOR_URL || 'http://localhost:3000',
    supportedNetworks: [process.env.NETWORK || 'base-sepolia'],
    paymentTimeout: parseInt(process.env.PAYMENT_TIMEOUT || '300'),
    cache: process.env.CACHE_ENABLED !== 'false' ? { enabled: true, ttl: 300 } : { enabled: false },
    rateLimit: process.env.RATE_LIMIT_ENABLED !== 'false' ? { enabled: true, windowMs: 900000, maxRequests: 100 } : { enabled: false },
  };

  // Create facilitator client
  const facilitatorClient = new FacilitatorClient({
    baseUrl: config.facilitatorUrl,
    apiKey: process.env.FACILITATOR_API_KEY,
  });

  return new ExpressPaymentMiddleware(config, facilitatorClient, undefined, undefined, defaultRouteConfig);
}
