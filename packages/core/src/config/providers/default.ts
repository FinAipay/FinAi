/**
 * Default Configuration Provider
 *
 * Provides built-in default configuration values.
 */

import { ConfigProvider } from '../types';
import { FinAIConfig } from '../types';

export class DefaultConfigProvider implements ConfigProvider {
  async load(): Promise<Partial<FinAIConfig>> {
    return {
      application: {
        name: 'FinAI',
        version: '1.0.0',
        environment: 'development',
        logLevel: 'info',
        port: 3000,
        host: 'localhost',
      },
      chains: {},
      security: {
        encryption: {
          algorithm: 'aes-256-cbc',
          keySize: 256,
        },
        jwt: {
          expiresIn: '24h',
          issuer: 'finai',
        },
        cors: {
          origins: ['*'],
          methods: ['GET', 'POST', 'PUT', 'DELETE'],
          headers: ['*'],
          credentials: false,
        },
        rateLimit: {
          windowMs: 900000, // 15 minutes
          maxRequests: 100,
          skipSuccessfulRequests: false,
          skipFailedRequests: false,
        },
        helmet: {
          contentSecurityPolicy: true,
          hsts: true,
        },
      },
      facilitator: {
        enabled: true,
        supportedSchemes: ['exact', 'exact-permit'],
        supportedNetworks: [],
        settlement: {
          confirmations: 12,
          timeout: 300000, // 5 minutes
          retryAttempts: 3,
          retryDelay: 5000,
        },
        pools: {
          minConnections: 1,
          maxConnections: 10,
          idleTimeout: 30000,
          acquireTimeout: 60000,
        },
      },
    };
  }

  getName(): string {
    return 'default';
  }

  isAvailable(): boolean {
    return true; // Default config is always available
  }
}
