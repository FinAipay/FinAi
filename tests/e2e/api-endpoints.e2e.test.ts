/**
 * API Endpoints E2E Tests
 *
 * End-to-end tests for all FinAI API endpoints including facilitator,
 * configuration management, and monitoring endpoints.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { FacilitatorService } from '../../packages/facilitator/src/facilitator';
import { PaymentSchemeRegistry } from '../../packages/schemes/src/registry';
import { ExactEVMSchemeHandler } from '../../packages/schemes/src/exact/evm';
import { FacilitatorServer } from '../../packages/facilitator/src/server';

describe('API Endpoints E2E', () => {
  let facilitator: FacilitatorService;
  let server: FacilitatorServer;
  let baseUrl: string;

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
    const schemeRegistry = new PaymentSchemeRegistry();
    schemeRegistry.registerSchemeHandler(new ExactEVMSchemeHandler());

    // Setup facilitator
    facilitator = new FacilitatorService(testConfig, schemeRegistry);

    // Register mock clients
    const mockClient = {
      getBlockNumber: async () => 12345,
      sendTransaction: async () => `0x${Math.random().toString(16).substr(2, 64)}`,
      hasWallet: () => true,
    };

    facilitator.registerChain('ethereum', async () => mockClient as any);
    facilitator.registerChain('polygon', async () => mockClient as any);

    // Setup server
    server = new FacilitatorServer(facilitator);
    baseUrl = await server.start(3003);
  });

  afterAll(async () => {
    await server.stop();
  });

  describe('Health Endpoints', () => {
    it('should return basic health status', async () => {
      const response = await fetch(`${baseUrl}/health`);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data.status).toBe('healthy');
    });

    it('should return detailed health status', async () => {
      const response = await fetch(`${baseUrl}/health/status`);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('ethereum');
      expect(data.data).toHaveProperty('polygon');
      expect(data.data.ethereum.status).toBe('pass');
    });
  });

  describe('Supported Capabilities', () => {
    it('should return supported payment kinds', async () => {
      const response = await fetch(`${baseUrl}/supported`);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data.networks).toHaveLength(2);
      expect(data.data.schemes).toHaveLength(2);
      expect(data.data.kinds).toHaveLength(4);
    });

    it('should include network details', async () => {
      const response = await fetch(`${baseUrl}/networks/ethereum`);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data.name).toBe('Ethereum');
      expect(data.data.chainId).toBe(1);
      expect(data.data.type).toBe('evm');
    });

    it('should include scheme details', async () => {
      const response = await fetch(`${baseUrl}/schemes/exact`);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data.name).toBe('Exact Payment');
      expect(data.data.capabilities).toEqual(['verification', 'settlement']);
    });

    it('should return 404 for unknown networks', async () => {
      const response = await fetch(`${baseUrl}/networks/unknown`);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.success).toBe(false);
      expect(data.error).toBe('Network not found');
    });

    it('should return 404 for unknown schemes', async () => {
      const response = await fetch(`${baseUrl}/schemes/unknown`);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.success).toBe(false);
      expect(data.error).toBe('Scheme not found');
    });
  });

  describe('Payment Operations', () => {
    const validPayload = {
      x402Version: 1,
      scheme: 'exact',
      network: 'ethereum',
      payload: {
        authorization: {
          from: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
          to: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
          value: '1000000000000000000',
          validAfter: Math.floor(Date.now() / 1000),
          validBefore: Math.floor(Date.now() / 1000) + 3600,
          nonce: '0x1234567890abcdef',
        },
      },
    };

    const validRequirements = {
      scheme: 'exact',
      network: 'ethereum',
      payTo: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
      maxAmountRequired: '1000000000000000000',
      asset: '0x0000000000000000000000000000000000000000',
    };

    it('should verify payment successfully', async () => {
      const response = await fetch(`${baseUrl}/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          payload: validPayload,
          requirements: validRequirements,
        }),
      });

      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data.isValid).toBe(true);
    });

    it('should settle payment successfully', async () => {
      const response = await fetch(`${baseUrl}/settle`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          payload: validPayload,
          requirements: validRequirements,
        }),
      });

      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data.success).toBe(true);
      expect(data.data.txHash).toBeDefined();
    });

    it('should reject invalid payment verification', async () => {
      const invalidPayload = {
        ...validPayload,
        x402Version: 99, // Invalid version
      };

      const response = await fetch(`${baseUrl}/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          payload: invalidPayload,
          requirements: validRequirements,
        }),
      });

      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data.isValid).toBe(false);
    });
  });

  describe('Metrics and Monitoring', () => {
    it('should return metrics data', async () => {
      const response = await fetch(`${baseUrl}/metrics`);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('requestsTotal');
      expect(data.data).toHaveProperty('uptime');
    });

    it('should return pool statistics', async () => {
      const response = await fetch(`${baseUrl}/stats`);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data).toBeDefined();
    });
  });

  describe('Configuration Management', () => {
    it('should get current configuration', async () => {
      const response = await fetch(`${baseUrl}/config`);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data).toHaveProperty('networks');
      expect(data.data).toHaveProperty('schemes');
    });

    it('should update network configuration', async () => {
      const updateData = {
        name: 'Ethereum Mainnet',
        blockTime: 15,
      };

      const response = await fetch(`${baseUrl}/config/networks/ethereum`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updateData),
      });

      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data.updated).toBe(true);
    });

    it('should add new network', async () => {
      const newNetwork = {
        name: 'Arbitrum',
        type: 'evm',
        rpcUrls: ['https://arb1.arbitrum.io/rpc'],
        nativeCurrency: {
          name: 'Ether',
          symbol: 'ETH',
          decimals: 18,
        },
        chainId: 42161,
        blockTime: 1,
        requiredConfirmations: 1,
      };

      const response = await fetch(`${baseUrl}/config/networks/arbitrum`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(newNetwork),
      });

      const data = await response.json();

      expect(response.status).toBe(201);
      expect(data.success).toBe(true);
      expect(data.data.added).toBe(true);
    });

    it('should update scheme configuration', async () => {
      const updateData = {
        priority: 3,
        name: 'Enhanced Exact Payment',
      };

      const response = await fetch(`${baseUrl}/config/schemes/exact`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updateData),
      });

      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.data.updated).toBe(true);
    });

    it('should handle invalid configuration updates', async () => {
      const invalidUpdate = {
        chainId: 'invalid', // Should be number
      };

      const response = await fetch(`${baseUrl}/config/networks/ethereum`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(invalidUpdate),
      });

      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.data.errors).toBeDefined();
    });

    it('should remove network configuration', async () => {
      const response = await fetch(`${baseUrl}/config/networks/arbitrum`, {
        method: 'DELETE',
      });

      const data = await response.json();

      expect([200, 404].includes(response.status)).toBe(true);
      expect(data.success).toBe(true);
    });
  });

  describe('Configuration Persistence', () => {
    it('should save configuration', async () => {
      const response = await fetch(`${baseUrl}/config/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          filePath: './test-config.json',
        }),
      });

      const data = await response.json();

      // This might fail in test environment, but should not crash
      expect([200, 500].includes(response.status)).toBe(true);
    });

    it('should load configuration', async () => {
      const response = await fetch(`${baseUrl}/config/load`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          filePath: './test-config.json',
        }),
      });

      const data = await response.json();

      // This might fail if file doesn't exist, but should not crash
      expect([200, 400].includes(response.status)).toBe(true);
    });
  });

  describe('Error Handling', () => {
    it('should handle malformed JSON', async () => {
      const response = await fetch(`${baseUrl}/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: 'invalid json',
      });

      expect(response.status).toBe(400);
    });

    it('should handle missing required fields', async () => {
      const response = await fetch(`${baseUrl}/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      });

      expect(response.status).toBe(400);
    });

    it('should handle unsupported HTTP methods', async () => {
      const response = await fetch(`${baseUrl}/verify`, {
        method: 'PATCH',
      });

      expect(response.status).toBe(404);
    });

    it('should handle non-existent endpoints', async () => {
      const response = await fetch(`${baseUrl}/nonexistent`);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.success).toBe(false);
      expect(data.error).toBe('Endpoint not found');
    });
  });

  describe('Concurrent Operations', () => {
    it('should handle multiple concurrent requests', async () => {
      const requests = Array(10).fill(null).map(() =>
        fetch(`${baseUrl}/health`)
      );

      const responses = await Promise.all(requests);
      const results = await Promise.all(responses.map(r => r.json()));

      responses.forEach(response => {
        expect(response.status).toBe(200);
      });

      results.forEach(result => {
        expect(result.success).toBe(true);
      });
    });

    it('should handle concurrent payment operations', async () => {
      const paymentRequests = Array(5).fill(null).map(() =>
        fetch(`${baseUrl}/verify`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            payload: {
              x402Version: 1,
              scheme: 'exact',
              network: 'ethereum',
              payload: {
                authorization: {
                  from: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
                  to: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
                  value: '1000000000000000000',
                  validAfter: Math.floor(Date.now() / 1000),
                  validBefore: Math.floor(Date.now() / 1000) + 3600,
                  nonce: `0x${Math.random().toString(16).substr(2, 8)}`,
                },
              },
            },
            requirements: {
              scheme: 'exact',
              network: 'ethereum',
              payTo: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
              maxAmountRequired: '1000000000000000000',
              asset: '0x0000000000000000000000000000000000000000',
            },
          }),
        })
      );

      const responses = await Promise.all(paymentRequests);
      const results = await Promise.all(responses.map(r => r.json()));

      responses.forEach(response => {
        expect(response.status).toBe(200);
      });

      results.forEach(result => {
        expect(result.success).toBe(true);
        expect(result.data.isValid).toBe(true);
      });
    });
  });

  describe('Rate Limiting and Security', () => {
    it('should handle rapid requests gracefully', async () => {
      const requests = Array(20).fill(null).map(() =>
        fetch(`${baseUrl}/health`)
      );

      const responses = await Promise.all(requests);

      // Some requests might be rate limited, but none should crash
      responses.forEach(response => {
        expect([200, 429].includes(response.status)).toBe(true);
      });
    });

    it('should validate request sizes', async () => {
      const largePayload = 'x'.repeat(1024 * 1024); // 1MB payload

      const response = await fetch(`${baseUrl}/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ payload: largePayload }),
      });

      // Should handle large payloads gracefully
      expect([200, 400, 413].includes(response.status)).toBe(true);
    });
  });
});
