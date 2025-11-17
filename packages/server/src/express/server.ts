/**
 * Express Payment Server
 *
 * High-level API for creating x402 payment servers from environment variables.
 */

import express, { Express, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { FacilitatorClient } from '@finai/facilitator';
import { createPaymentMiddleware, ExpressPaymentMiddleware } from './middleware';
import { RoutePaymentConfig } from '../types';

/**
 * Server configuration from environment variables
 */
export interface PaymentServerConfig {
  /** Server port */
  port?: number;

  /** Facilitator configuration */
  facilitator: {
    url: string;
    apiKey?: string;
    timeout?: number;
  };

  /** Network configuration */
  network: {
    id: string;
    scheme: string;
  };

  /** Token configuration */
  token: {
    address: string;
    recipient: string;
  };

  /** Payment configuration */
  payment: {
    amount: string;
    description: string;
  };

  /** Routes to protect */
  protectedRoutes: string[];

  /** Middleware settings */
  middleware?: {
    cors?: boolean;
    helmet?: boolean;
    paymentTimeout?: number;
    cache?: {
      enabled?: boolean;
      ttl?: number;
    };
    rateLimit?: {
      enabled?: boolean;
      windowMs?: number;
      maxRequests?: number;
    };
  };

  /** Custom route handlers */
  handlers?: {
    [route: string]: {
      method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
      handler: (req: Request, res: Response) => void;
    };
  };
}

/**
 * Load configuration from environment variables
 */
export function loadServerConfig(): PaymentServerConfig {
  return {
    port: parseInt(process.env.PORT || '3001'),

    facilitator: {
      url: process.env.FACILITATOR_URL || 'http://localhost:3000',
      apiKey: process.env.FACILITATOR_API_KEY,
      timeout: parseInt(process.env.FACILITATOR_TIMEOUT || '30000'),
    },

    network: {
      id: process.env.NETWORK || 'base-sepolia',
      scheme: process.env.SCHEME || 'exact',
    },

    token: {
      address: process.env.USDC_ADDRESS || '0x036CbD53842c5426634e7929541eC2318f3dCF7e',
      recipient: process.env.RECIPIENT_ADDRESS || '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
    },

    payment: {
      amount: process.env.PREMIUM_AMOUNT || '1000000',
      description: process.env.PAYMENT_DESCRIPTION || 'Premium API Access',
    },

    protectedRoutes: (process.env.PROTECTED_ROUTES || '/api/premium/*').split(',').map(r => r.trim()),

    middleware: {
      cors: process.env.CORS_ENABLED !== 'false',
      helmet: process.env.HELMET_ENABLED !== 'false',
      paymentTimeout: parseInt(process.env.PAYMENT_TIMEOUT || '300'),
      cache: {
        enabled: process.env.CACHE_ENABLED !== 'false',
        ttl: parseInt(process.env.CACHE_TTL || '300'),
      },
      rateLimit: {
        enabled: process.env.RATE_LIMIT_ENABLED !== 'false',
        windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'),
        maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'),
      },
    },
  };
}

/**
 * Create payment route configuration
 */
export function createRouteConfig(config: PaymentServerConfig): RoutePaymentConfig {
  return {
    networks: [config.network.id],
    schemes: [config.network.scheme],
    asset: config.token.address,
    amount: config.payment.amount,
    recipient: config.token.recipient,
    description: config.payment.description,
    mimeType: 'application/json',
    maxTimeoutSeconds: config.middleware?.paymentTimeout || 300,
    extra: {
      name: 'USD Coin',
      version: '2',
      symbol: 'USDC',
    },
  };
}

/**
 * Create Express payment server
 */
export function createPaymentServer(config?: Partial<PaymentServerConfig>): {
  app: Express;
  middleware: ExpressPaymentMiddleware;
  start: (callback?: () => void) => void;
} {
  // Load configuration
  const fullConfig = { ...loadServerConfig(), ...config };

  // Create Express app
  const app = express();

  // Basic middleware
  if (fullConfig.middleware?.helmet !== false) {
    app.use(helmet());
  }

  if (fullConfig.middleware?.cors !== false) {
    app.use(cors());
  }

  app.use(express.json());

  // Create facilitator client
  const facilitatorClient = new FacilitatorClient({
    baseUrl: fullConfig.facilitator.url,
    apiKey: fullConfig.facilitator.apiKey,
    timeout: fullConfig.facilitator.timeout,
  });

  // Create payment middleware
  const middleware = createPaymentMiddleware({
    facilitatorUrl: fullConfig.facilitator.url,
    supportedNetworks: [fullConfig.network.id],
    paymentTimeout: fullConfig.middleware?.paymentTimeout,
    cache: fullConfig.middleware?.cache,
    rateLimit: fullConfig.middleware?.rateLimit,
  }, facilitatorClient);

  // Create route configuration
  const routeConfig = createRouteConfig(fullConfig);

  // Apply payment protection to routes
  fullConfig.protectedRoutes.forEach(route => {
    app.use(route, middleware.createMiddleware(routeConfig));
  });

  // Add custom handlers
  if (fullConfig.handlers) {
    Object.entries(fullConfig.handlers).forEach(([path, { method, handler }]) => {
      app[method.toLowerCase() as keyof Express](path, handler);
    });
  }

  // Default health check
  app.get('/health', (req: Request, res: Response) => {
    res.json({
      success: true,
      data: {
        status: 'healthy',
        service: 'x402 Payment Server',
        version: '1.0.0',
        network: fullConfig.network.id,
        scheme: fullConfig.network.scheme,
        timestamp: new Date().toISOString(),
      },
    });
  });

  // Start server function
  const start = (callback?: () => void) => {
    app.listen(fullConfig.port, () => {
      console.log(`🚀 FinAI x402 Payment Server running on http://localhost:${fullConfig.port}`);
      console.log(`🌐 Network: ${fullConfig.network.id}`);
      console.log(`💰 Scheme: ${fullConfig.network.scheme}`);
      console.log(`🔗 Facilitator: ${fullConfig.facilitator.url}`);
      console.log(`🪙 Token: ${fullConfig.token.address}`);
      console.log(`💳 Recipient: ${fullConfig.token.recipient}`);
      console.log(`💵 Amount: $${parseInt(fullConfig.payment.amount) / 1000000} USDC`);
      console.log(`🛡️ Protected routes: ${fullConfig.protectedRoutes.join(', ')}`);

      if (callback) callback();
    });
  };

  return { app, middleware, start };
}

/**
 * Quick start function - creates and starts server immediately
 */
export function startPaymentServer(config?: Partial<PaymentServerConfig>): void {
  const { start } = createPaymentServer(config);
  start();
}
