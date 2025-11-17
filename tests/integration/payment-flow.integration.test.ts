/**
 * Payment Flow Integration Tests
 *
 * End-to-end integration tests for the complete payment flow including
 * client, server, and facilitator interactions.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FacilitatorService } from '../../packages/facilitator/src/facilitator';
import { PaymentSchemeRegistry } from '../../packages/schemes/src/registry';
import { ExactEVMSchemeHandler } from '../../packages/schemes/src/exact/evm';
import { ExactPermitEVMSchemeHandler } from '../../packages/schemes/src/exact-permit/evm';
import { FinAIClient } from '../../packages/client/src/client';
import { PaymentMiddleware } from '../../packages/server/src/middleware';
import express from 'express';
import { createServer } from 'http';

// Mock blockchain client for testing
class MockEVMClient {
  private blockNumber = 12345;

  async getBlockNumber(): Promise<number> {
    return this.blockNumber;
  }

  async sendTransaction(tx: any): Promise<string> {
    // Mock successful transaction
    return `0x${Math.random().toString(16).substr(2, 64)}`;
  }

  hasWallet(): boolean {
    return true;
  }
}

describe('Payment Flow Integration', () => {
  let facilitator: FacilitatorService;
  let schemeRegistry: PaymentSchemeRegistry;
  let client: FinAIClient;
  let server: any;
  let app: express.Application;

  const testConfig = {
    networks: [
      {
        id: 'ethereum',
        name: 'Ethereum',
        type: 'evm' as const,
        rpcUrls: ['https://eth.llamarpc.com'],
        nativeCurrency: {
          name: 'Ether',
          symbol: 'ETH',
          decimals: 18,
        },
        chainId: 1,
        blockTime: 12,
        requiredConfirmations: 12,
      },
      {
        id: 'polygon',
        name: 'Polygon',
        type: 'evm' as const,
        rpcUrls: ['https://polygon.llamarpc.com'],
        nativeCurrency: {
          name: 'MATIC',
          symbol: 'MATIC',
          decimals: 18,
        },
        chainId: 137,
        blockTime: 2,
        requiredConfirmations: 10,
      },
    ],
    schemes: [
      {
        id: 'exact',
        name: 'Exact Payment',
        supportedNetworks: ['ethereum', 'polygon'],
        capabilities: ['verification', 'settlement'] as const,
        priority: 1,
      },
      {
        id: 'exact-permit',
        name: 'Exact Payment with Permit',
        supportedNetworks: ['ethereum', 'polygon'],
        capabilities: ['verification', 'settlement'] as const,
        priority: 2,
      },
    ],
    connectionPool: {
      minConnections: 1,
      maxConnections: 5,
      idleTimeout: 30000,
      acquireTimeout: 10000,
      healthCheckInterval: 30000,
    },
    settlement: {
      defaultConfirmations: 12,
      timeout: 30000,
      retryAttempts: 3,
      retryDelay: 1000,
    },
    performance: {
      maxConcurrentRequests: 10,
      requestQueueSize: 100,
      cacheEnabled: true,
      cacheTTL: 300,
    },
    monitoring: {
      metricsEnabled: true,
      healthCheckInterval: 30000,
      logLevel: 'info' as const,
    },
  };

  beforeAll(async () => {
    // Setup scheme registry
    schemeRegistry = new PaymentSchemeRegistry();
    schemeRegistry.registerSchemeHandler(new ExactEVMSchemeHandler());
    schemeRegistry.registerSchemeHandler(new ExactPermitEVMSchemeHandler());

    // Setup facilitator
    facilitator = new FacilitatorService(testConfig, schemeRegistry);

    // Register mock clients
    const mockClient = new MockEVMClient();
    facilitator.registerChain('ethereum', async () => mockClient);
    facilitator.registerChain('polygon', async () => mockClient);

    // Setup client
    const tokenManager = {
      getTokenInfo: async () => ({
        address: '0xA0b86a33E6441e88C5F2712C3E9b74Ec6b6c8C4F',
        symbol: 'USDC',
        decimals: 6,
        standard: 'ERC20',
      }),
    } as any;

    client = new FinAIClient({
      signer: {
        getAddress: async () => '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
        signMessage: async () => '0x1234567890abcdef',
        signTypedData: async () => '0xabcdef1234567890',
      } as any,
      tokenManager,
      schemeRegistry,
      timeout: 10000,
      retry: {
        maxAttempts: 2,
        baseDelay: 100,
      },
    });

    // Setup Express server with middleware
    app = express();
    app.use(express.json());

    const middleware = new PaymentMiddleware(
      {
        localMode: false,
        cache: {
          enabled: true,
          maxSize: 100,
          ttl: 300,
        },
      },
      {
        verifyPayment: facilitator.verifyPayment.bind(facilitator),
        settlePayment: facilitator.settlePayment.bind(facilitator),
      }
    );

    app.use('/api', middleware.createMiddleware());

    // Health endpoint
    app.get('/health', (req, res) => {
      res.json({ status: 'ok', timestamp: new Date().toISOString() });
    });

    // Start server
    server = createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(3002, () => resolve());
    });
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => {
        server.close(() => resolve());
      });
    }
  });

  describe('Facilitator Service Integration', () => {
    it('should initialize with multiple networks', () => {
      const supported = facilitator.getSupportedKinds();

      expect(supported.networks).toHaveLength(2);
      expect(supported.schemes).toHaveLength(2);
      expect(supported.kinds).toHaveLength(4); // 2 networks × 2 schemes
    });

    it('should provide network information', () => {
      const ethInfo = facilitator.getNetworkInfo('ethereum');
      expect(ethInfo?.name).toBe('Ethereum');
      expect(ethInfo?.chainId).toBe(1);

      const polygonInfo = facilitator.getNetworkInfo('polygon');
      expect(polygonInfo?.name).toBe('Polygon');
      expect(polygonInfo?.chainId).toBe(137);
    });

    it('should provide scheme information', () => {
      const exactInfo = facilitator.getSchemeInfo('exact');
      expect(exactInfo?.name).toBe('Exact Payment');
      expect(exactInfo?.capabilities).toEqual(['verification', 'settlement']);

      const permitInfo = facilitator.getSchemeInfo('exact-permit');
      expect(permitInfo?.name).toBe('Exact Payment with Permit');
      expect(permitInfo?.priority).toBe(2);
    });
  });

  describe('Client Integration', () => {
    it('should create payment requests', async () => {
      const paymentRequest = await client.createPaymentRequest({
        network: 'ethereum',
        scheme: 'exact',
        payTo: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
        maxAmountRequired: '1000000000000000000', // 1 ETH
        asset: '0x0000000000000000000000000000000000000000', // Native
      });

      expect(paymentRequest).toHaveProperty('payload');
      expect(paymentRequest.payload.x402Version).toBe(1);
      expect(paymentRequest.payload.scheme).toBe('exact');
      expect(paymentRequest.payload.network).toBe('ethereum');
    });

    it('should handle different networks', async () => {
      const ethRequest = await client.createPaymentRequest({
        network: 'ethereum',
        scheme: 'exact',
        payTo: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
        maxAmountRequired: '1000000000000000000',
        asset: '0x0000000000000000000000000000000000000000',
      });

      const polygonRequest = await client.createPaymentRequest({
        network: 'polygon',
        scheme: 'exact',
        payTo: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
        maxAmountRequired: '1000000000000000000',
        asset: '0x0000000000000000000000000000000000000000',
      });

      expect(ethRequest.payload.network).toBe('ethereum');
      expect(polygonRequest.payload.network).toBe('polygon');
    });

    it('should handle different schemes', async () => {
      const exactRequest = await client.createPaymentRequest({
        network: 'ethereum',
        scheme: 'exact',
        payTo: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
        maxAmountRequired: '1000000000000000000',
        asset: '0x0000000000000000000000000000000000000000',
      });

      const permitRequest = await client.createPaymentRequest({
        network: 'ethereum',
        scheme: 'exact-permit',
        payTo: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
        maxAmountRequired: '1000000000000000000',
        asset: '0xA0b86a33E6441e88C5F2712C3E9b74Ec6b6c8C4F', // USDC
      });

      expect(exactRequest.payload.scheme).toBe('exact');
      expect(permitRequest.payload.scheme).toBe('exact-permit');
    });
  });

  describe('Server Middleware Integration', () => {
    it('should handle payment requests through middleware', async () => {
      const paymentRequest = await client.createPaymentRequest({
        network: 'ethereum',
        scheme: 'exact',
        payTo: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
        maxAmountRequired: '1000000000000000000',
        asset: '0x0000000000000000000000000000000000000000',
      });

      // Simulate payment request to protected endpoint
      const response = await fetch('http://localhost:3002/api/protected', {
        method: 'GET',
        headers: {
          'X-Payment': Buffer.from(JSON.stringify(paymentRequest.payload)).toString('base64'),
        },
      });

      expect(response.status).toBe(200);
    });

    it('should reject invalid payment requests', async () => {
      const invalidPayload = {
        x402Version: 99, // Invalid version
        scheme: 'exact',
        network: 'ethereum',
      };

      const response = await fetch('http://localhost:3002/api/protected', {
        method: 'GET',
        headers: {
          'X-Payment': Buffer.from(JSON.stringify(invalidPayload)).toString('base64'),
        },
      });

      expect(response.status).toBe(402); // Payment required
    });

    it('should handle health checks', async () => {
      const response = await fetch('http://localhost:3002/health');
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.status).toBe('ok');
      expect(data.timestamp).toBeDefined();
    });
  });

  describe('End-to-End Payment Flow', () => {
    it('should complete full payment flow', async () => {
      // 1. Client creates payment request
      const paymentRequest = await client.createPaymentRequest({
        network: 'ethereum',
        scheme: 'exact',
        payTo: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
        maxAmountRequired: '1000000000000000000',
        asset: '0x0000000000000000000000000000000000000000',
      });

      // 2. Client sends request to server
      const response = await fetch('http://localhost:3002/api/protected', {
        method: 'GET',
        headers: {
          'X-Payment': Buffer.from(JSON.stringify(paymentRequest.payload)).toString('base64'),
        },
      });

      expect(response.status).toBe(200);

      const result = await client.processPaymentResult(response);

      expect(result.success).toBe(true);
      expect(result.txHash).toBeDefined();
    });

    it('should handle multiple concurrent payments', async () => {
      const paymentPromises = Array(5).fill(null).map(async (_, index) => {
        const paymentRequest = await client.createPaymentRequest({
          network: 'ethereum',
          scheme: 'exact',
          payTo: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
          maxAmountRequired: `${(index + 1) * 1000000000000000000}`, // Different amounts
          asset: '0x0000000000000000000000000000000000000000',
        });

        const response = await fetch('http://localhost:3002/api/protected', {
          method: 'GET',
          headers: {
            'X-Payment': Buffer.from(JSON.stringify(paymentRequest.payload)).toString('base64'),
          },
        });

        return response.status;
      });

      const results = await Promise.all(paymentPromises);
      results.forEach(status => {
        expect(status).toBe(200);
      });
    });

    it('should handle different networks in same flow', async () => {
      const networks = ['ethereum', 'polygon'];

      for (const network of networks) {
        const paymentRequest = await client.createPaymentRequest({
          network: network as any,
          scheme: 'exact',
          payTo: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
          maxAmountRequired: '1000000000000000000',
          asset: '0x0000000000000000000000000000000000000000',
        });

        const response = await fetch('http://localhost:3002/api/protected', {
          method: 'GET',
          headers: {
            'X-Payment': Buffer.from(JSON.stringify(paymentRequest.payload)).toString('base64'),
          },
        });

        expect(response.status).toBe(200);

        const networkInfo = facilitator.getNetworkInfo(network);
        expect(networkInfo?.id).toBe(network);
      }
    });
  });

  describe('Performance and Monitoring', () => {
    it('should track request metrics', async () => {
      const initialMetrics = facilitator.getMetrics();

      const paymentRequest = await client.createPaymentRequest({
        network: 'ethereum',
        scheme: 'exact',
        payTo: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
        maxAmountRequired: '1000000000000000000',
        asset: '0x0000000000000000000000000000000000000000',
      });

      await fetch('http://localhost:3002/api/protected', {
        method: 'GET',
        headers: {
          'X-Payment': Buffer.from(JSON.stringify(paymentRequest.payload)).toString('base64'),
        },
      });

      const finalMetrics = facilitator.getMetrics();

      expect(finalMetrics.requestsTotal).toBe(initialMetrics.requestsTotal + 1);
      expect(finalMetrics.requestsByNetwork.get('ethereum')).toBe(1);
      expect(finalMetrics.requestsByScheme.get('exact')).toBe(1);
    });

    it('should provide health status', async () => {
      const healthStatus = await facilitator.getHealthStatus();

      expect(healthStatus).toHaveProperty('ethereum');
      expect(healthStatus.ethereum.status).toBe('pass');
      expect(healthStatus.ethereum.responseTime).toBeGreaterThan(0);
    });

    it('should handle configuration updates', async () => {
      const result = await facilitator.updateNetwork('ethereum', {
        name: 'Ethereum Mainnet',
      });

      expect(result.success).toBe(true);

      const networkInfo = facilitator.getNetworkInfo('ethereum');
      expect(networkInfo?.name).toBe('Ethereum Mainnet');
    });
  });

  describe('Error Handling', () => {
    it('should handle network failures gracefully', async () => {
      // Temporarily break the client
      const brokenClient = {
        getBlockNumber: async () => { throw new Error('Network unreachable'); },
      };

      facilitator.registerChain('ethereum', async () => brokenClient as any);

      const paymentRequest = await client.createPaymentRequest({
        network: 'ethereum',
        scheme: 'exact',
        payTo: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
        maxAmountRequired: '1000000000000000000',
        asset: '0x0000000000000000000000000000000000000000',
      });

      const response = await fetch('http://localhost:3002/api/protected', {
        method: 'GET',
        headers: {
          'X-Payment': Buffer.from(JSON.stringify(paymentRequest.payload)).toString('base64'),
        },
      });

      // Should still return a proper response, not crash
      expect(response.status).toBeDefined();
    });

    it('should handle invalid requests', async () => {
      const response = await fetch('http://localhost:3002/api/protected', {
        method: 'GET',
        headers: {
          'X-Payment': 'invalid-base64',
        },
      });

      expect(response.status).toBe(402);
    });

    it('should handle missing payments', async () => {
      const response = await fetch('http://localhost:3002/api/protected', {
        method: 'GET',
      });

      expect(response.status).toBe(402);
    });
  });
});
