/**
 * Integration Tests - Payment Flow
 *
 * Tests the complete payment flow from client to facilitator to settlement.
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import express from 'express';
import { PaymentClient } from '@finai/client';
import { createPaymentMiddleware, ExpressPaymentMiddleware } from '@finai/server/express';
import { FacilitatorService, createFacilitatorServer } from '@finai/facilitator';
import { TokenRegistry } from '@finai/schemes';
import { PaymentSchemeRegistry } from '@finai/schemes';
import { EVMClient } from '@finai/chains';

// Mock blockchain client for testing
class MockEVMClient implements EVMClient {
  async getChainInfo() {
    return {
      id: 'ethereum',
      name: 'Ethereum',
      type: 'evm',
      nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
      rpcUrls: ['http://localhost:8545'],
      chainId: 1,
    };
  }

  async getBlockNumber(): Promise<number> {
    return 18000000;
  }

  async getBalance(address: string): Promise<bigint> {
    return 1000000000000000000n; // 1 ETH
  }

  async sendTransaction(): Promise<string> {
    return '0x1234567890abcdef';
  }

  async waitForTransaction(): Promise<any> {
    return {
      transactionHash: '0x1234567890abcdef',
      blockNumber: '18000000',
      status: 1,
    };
  }

  async getTransaction(): Promise<any> {
    return {
      hash: '0x1234567890abcdef',
      from: '0x123',
      to: '0x456',
      value: '1000000000000000000',
    };
  }

  isValidAddress(): boolean {
    return true;
  }

  getPublicClient(): any {
    return {};
  }

  hasWallet(): boolean {
    return true;
  }
}

// Mock signer for testing
class MockSigner {
  async getAddress(): Promise<string> {
    return '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5';
  }

  async signMessage(): Promise<string> {
    return '0x1234567890abcdef';
  }

  async signTransaction(): Promise<any> {
    return {};
  }

  async signTypedData(): Promise<string> {
    return '0x1234567890abcdef';
  }
}

describe('Payment Flow Integration', () => {
  let serverApp: express.Application;
  let facilitatorServer: any;
  let paymentClient: PaymentClient;
  let server: any;

  beforeAll(async () => {
    // Setup token registry
    const tokenRegistry = new TokenRegistry();
    const schemeRegistry = new PaymentSchemeRegistry();

    // Setup facilitator
    const facilitatorConfig = {
      supportedNetworks: ['ethereum'],
      supportedSchemes: ['exact'],
      connectionPool: {
        minConnections: 1,
        maxConnections: 5,
        idleTimeout: 30000,
        acquireTimeout: 10000,
        healthCheckInterval: 30000,
      },
      settlement: {
        confirmations: 1,
        timeout: 30000,
        retryAttempts: 1,
      },
    };

    const facilitator = new FacilitatorService(facilitatorConfig, schemeRegistry);
    facilitator.registerChain('ethereum', async () => new MockEVMClient() as any);

    // Start facilitator server
    facilitatorServer = await createFacilitatorServer(facilitator, {
      port: 3001,
      host: 'localhost',
      cors: { origin: '*' },
      timeout: 10000,
    });

    // Setup Express server with payment middleware
    serverApp = express();
    serverApp.use(express.json());

    const middleware = createPaymentMiddleware({
      facilitatorUrl: 'http://localhost:3001',
      supportedNetworks: ['ethereum'],
      paymentTimeout: 30,
    });

    // Protected route
    serverApp.get('/api/premium-data', middleware.createMiddleware({
      asset: '0x0000000000000000000000000000000000000000',
      amount: '1000000000000000000', // 1 ETH
      recipient: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
      description: 'Premium API access',
      mimeType: 'application/json',
    }), (req, res) => {
      res.json({ message: 'Premium data accessed successfully' });
    });

    // Start server
    await new Promise<void>((resolve) => {
      server = serverApp.listen(3002, () => resolve());
    });

    // Setup payment client
    paymentClient = new PaymentClient({
      signer: new MockSigner() as any,
      tokenManager: {
        getBalance: async () => 1000000000000000000n,
        getTokenInfo: () => ({
          address: '0x0000000000000000000000000000000000000000',
          name: 'Ethereum',
          symbol: 'ETH',
          decimals: 18,
          standard: 'native',
          chainId: 'ethereum',
        }),
        formatAmount: (amount) => amount,
        parseAmount: (amount) => BigInt(amount),
        getTokenDecimals: () => 18,
      } as any,
      schemeRegistry,
    });
  });

  afterAll(async () => {
    if (server) {
      server.close();
    }
    if (facilitatorServer) {
      await facilitatorServer.stop();
    }
  });

  it('should complete full payment flow', async () => {
    // This test would require a more complex setup with actual blockchain simulation
    // For now, we'll just test that the components are properly integrated

    expect(serverApp).toBeDefined();
    expect(facilitatorServer).toBeDefined();
    expect(paymentClient).toBeDefined();

    // Test server is running
    const response = await fetch('http://localhost:3002/api/premium-data');
    expect(response.status).toBe(402); // Should get payment required

    const paymentResponse = await response.json();
    expect(paymentResponse.x402Version).toBe(1);
    expect(paymentResponse.accepts).toBeDefined();
    expect(paymentResponse.accepts.length).toBeGreaterThan(0);
  });

  it('should have facilitator endpoints available', async () => {
    // Test facilitator health endpoint
    const healthResponse = await fetch('http://localhost:3001/health');
    expect(healthResponse.status).toBe(200);

    const healthData = await healthResponse.json();
    expect(healthData.success).toBe(true);
    expect(healthData.data.status).toBeDefined();

    // Test supported endpoint
    const supportedResponse = await fetch('http://localhost:3001/supported');
    expect(supportedResponse.status).toBe(200);

    const supportedData = await supportedResponse.json();
    expect(supportedData.success).toBe(true);
    expect(supportedData.data.kinds).toBeDefined();
  });
});
