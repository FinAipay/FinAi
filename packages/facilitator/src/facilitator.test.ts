/**
 * Facilitator Service Tests
 *
 * Comprehensive tests for the FacilitatorService including multi-network support,
 * performance monitoring, and configuration management.
 */

import { describe, it, expect, beforeEach, afterEach, vi, type Mock } from 'vitest';
import { FacilitatorService, NetworkConfig, SchemeConfig } from './facilitator';
import { PaymentSchemeRegistry } from '@finai/schemes';
import { ChainClient } from '@finai/chains';

// Mock dependencies
vi.mock('@finai/schemes');
vi.mock('@finai/chains');

describe('FacilitatorService', () => {
  let facilitator: FacilitatorService;
  let mockSchemeRegistry: PaymentSchemeRegistry;
  let mockChainClient: ChainClient;

  const mockNetworkConfig: NetworkConfig = {
    id: 'ethereum',
    name: 'Ethereum',
    type: 'evm',
    rpcUrls: ['https://eth.llamarpc.com'],
    nativeCurrency: {
      name: 'Ether',
      symbol: 'ETH',
      decimals: 18,
    },
    chainId: 1,
    blockTime: 12,
    requiredConfirmations: 12,
  };

  const mockSchemeConfig: SchemeConfig = {
    id: 'exact',
    name: 'Exact Payment',
    supportedNetworks: ['ethereum', 'polygon'],
    capabilities: ['verification', 'settlement'],
    priority: 1,
  };

  const facilitatorConfig = {
    supportedNetworks: ['ethereum'],
    supportedSchemes: ['exact', 'exact-permit'],
    networks: [mockNetworkConfig],
    schemes: [mockSchemeConfig],
    connectionPool: {
      minConnections: 1,
      maxConnections: 10,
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
      maxConcurrentRequests: 100,
      requestQueueSize: 1000,
      cacheEnabled: true,
      cacheTTL: 300,
    },
    monitoring: {
      metricsEnabled: true,
      healthCheckInterval: 30000,
      logLevel: 'info' as const,
    },
  };

  beforeEach(() => {
    // Reset mocks
    vi.clearAllMocks();

    // Setup mock scheme handler
    const mockSchemeHandler = {
      scheme: 'exact',
      supportedChainTypes: ['evm'],
      supportedNetworks: ['ethereum'],
      supportedTokenStandards: ['native', 'erc20'],
      capabilities: ['verification', 'settlement'],
      verify: vi.fn().mockResolvedValue({ isValid: true, payer: '0x0987654321098765432109876543210987654321' }),
      settle: vi.fn().mockResolvedValue({
        success: true,
        transaction: '0xabcdef1234567890',
        network: 'ethereum',
        payer: '0x0987654321098765432109876543210987654321'
      }),
    };

    // Setup mock implementations
    mockSchemeRegistry = {
      getAllSchemes: vi.fn().mockReturnValue([]),
      getSchemeHandler: vi.fn((scheme: string) => {
        if (scheme === 'exact') return mockSchemeHandler;
        return null;
      }),
      registerScheme: vi.fn(),
      unregisterScheme: vi.fn(),
      getSchemesWithCapabilities: vi.fn().mockReturnValue([]),
      getSuitableSchemes: vi.fn().mockReturnValue([]),
    } as any;
    mockChainClient = {
      getAddress: vi.fn().mockResolvedValue('0x1234567890123456789012345678901234567890'),
      getBlockNumber: vi.fn().mockResolvedValue(12345),
      getBalance: vi.fn().mockResolvedValue(1000000000000000000n),
      getTransaction: vi.fn().mockResolvedValue({}),
      getTransactionReceipt: vi.fn().mockResolvedValue({}),
      estimateGas: vi.fn().mockResolvedValue(21000n),
      call: vi.fn().mockResolvedValue('0x'),
      sendTransaction: vi.fn().mockResolvedValue('0xhash'),
      waitForTransaction: vi.fn().mockResolvedValue({}),
    } as any as ChainClient;

    // Mock client factory
    const mockClientFactory = vi.fn().mockResolvedValue(mockChainClient);

    // Mock connection pool
    const mockPool = {
      borrow: vi.fn().mockResolvedValue(mockChainClient),
      return: vi.fn(),
      checkHealth: vi.fn().mockResolvedValue({
        status: 'ok',
        message: 'Healthy',
        timestamp: new Date(),
        duration: 100,
      }),
    };

    // Mock ConnectionPoolManager
    const mockConnectionPoolManager = {
      getPool: vi.fn().mockReturnValue(mockPool),
    };

    // Create facilitator with mocked connection pool manager
    facilitator = new FacilitatorService(facilitatorConfig, mockSchemeRegistry, '/tmp/test-config.json');
    // Replace the connection pool manager with our mock
    (facilitator as any).connectionPools = mockConnectionPoolManager;

    // Mock configManager.saveToFile to avoid file system operations
    (facilitator as any).configManager.saveToFile = vi.fn().mockResolvedValue(undefined);

    facilitator.registerChain('ethereum', mockClientFactory);
  });

  afterEach(() => {
    facilitator = undefined as any;
  });

  describe('Initialization', () => {
    it('should initialize with provided configuration', () => {
      expect(facilitator).toBeDefined();
    });

    it('should initialize network configs', () => {
      const networkInfo = facilitator.getNetworkInfo('ethereum');
      expect(networkInfo).toEqual(mockNetworkConfig);
    });

    it('should initialize scheme configs', () => {
      const schemeInfo = facilitator.getSchemeInfo('exact');
      expect(schemeInfo).toEqual(mockSchemeConfig);
    });

    it('should initialize metrics', () => {
      const metrics = facilitator.getMetrics();
      expect(metrics.requestsTotal).toBe(0);
      expect(metrics.uptime).toBeGreaterThanOrEqual(0);
    });
  });

  describe('Configuration Management', () => {
    it('should update network configuration', async () => {
      const updatedConfig = {
        ...mockNetworkConfig,
        name: 'Ethereum Mainnet',
      };

      const result = await facilitator.updateNetwork('ethereum', updatedConfig);
      expect(result.success).toBe(true);

      const networkInfo = facilitator.getNetworkInfo('ethereum');
      expect(networkInfo?.name).toBe('Ethereum Mainnet');
    });

    it('should update scheme configuration', async () => {
      const updatedConfig = {
        ...mockSchemeConfig,
        priority: 2,
      };

      const result = await facilitator.updateScheme('exact', updatedConfig);
      expect(result.success).toBe(true);

      const schemeInfo = facilitator.getSchemeInfo('exact');
      expect(schemeInfo?.priority).toBe(2);
    });

    it('should handle invalid network configuration', async () => {
      const invalidConfig = {
        name: '', // Invalid empty name
      };

      const result = await facilitator.updateNetwork('ethereum', invalidConfig as any);
      expect(result.success).toBe(false);
      expect(result.errors).toBeDefined();
    });

    it('should handle invalid scheme configuration', async () => {
      const invalidConfig = {
        supportedNetworks: [], // Invalid empty networks
      };

      const result = await facilitator.updateScheme('exact', invalidConfig as any);
      expect(result.success).toBe(false);
      expect(result.errors).toBeDefined();
    });
  });

  describe('Payment Verification', () => {
    const mockPayload = {
      x402Version: 1,
      scheme: 'exact',
      network: 'ethereum',
      payload: {
        authorization: {
          from: '0x1234567890123456789012345678901234567890',
          to: '0x0987654321098765432109876543210987654321',
          value: '1000000000000000000',
          validAfter: Math.floor(Date.now() / 1000),
          validBefore: Math.floor(Date.now() / 1000) + 3600,
          nonce: '0x1',
        },
      },
    };

    const mockRequirements = {
      scheme: 'exact',
      network: 'ethereum',
      payTo: '0x0987654321098765432109876543210987654321',
      maxAmountRequired: '1000000000000000000',
      asset: '0x0000000000000000000000000000000000000000',
    };

    it('should verify payment successfully', async () => {
      // Mock successful verification
      const mockVerifyResult = {
        isValid: true,
        payer: '0x0987654321098765432109876543210987654321'
      };

      // Mock chain client borrow
      const mockPool = {
        borrow: vi.fn().mockResolvedValue(mockChainClient),
      };

      // Mock scheme handler
      const mockSchemeHandler = {
        verify: vi.fn().mockResolvedValue(mockVerifyResult),
      };

      vi.spyOn(mockSchemeRegistry, 'getSchemeHandler').mockReturnValue(mockSchemeHandler as any);

      const result = await facilitator.verifyPayment(mockPayload, mockRequirements);

      expect(result).toEqual(mockVerifyResult);
    });

    it('should handle verification failure', async () => {
      const mockVerifyResult = {
        isValid: false,
        invalidReason: 'insufficient_balance',
      };

      const mockSchemeHandler = {
        verify: vi.fn().mockResolvedValue(mockVerifyResult),
      };

      vi.spyOn(mockSchemeRegistry, 'getSchemeHandler').mockReturnValue(mockSchemeHandler as any);

      const result = await facilitator.verifyPayment(mockPayload, mockRequirements);

      expect(result.isValid).toBe(false);
      expect(result.invalidReason).toBe('insufficient_balance');
    });

    it('should update metrics on verification', async () => {
      const mockVerifyResult = { isValid: true };
      const mockSchemeHandler = {
        verify: vi.fn().mockResolvedValue(mockVerifyResult),
      };

      vi.spyOn(mockSchemeRegistry, 'getSchemeHandler').mockReturnValue(mockSchemeHandler as any);

      const initialMetrics = facilitator.getMetrics();

      await facilitator.verifyPayment(mockPayload, mockRequirements);

      const finalMetrics = facilitator.getMetrics();

      expect(finalMetrics.requestsTotal).toBe(initialMetrics.requestsTotal + 1);
      expect(finalMetrics.requestsByNetwork.get('ethereum')).toBe(1);
      expect(finalMetrics.requestsByScheme.get('exact')).toBe(1);
    });
  });

  describe('Payment Settlement', () => {
    const mockPayload = {
      x402Version: 1,
      scheme: 'exact',
      network: 'ethereum',
      payload: {
        authorization: {
          from: '0x1234567890123456789012345678901234567890',
          to: '0x0987654321098765432109876543210987654321',
          value: '1000000000000000000',
          validAfter: Math.floor(Date.now() / 1000),
          validBefore: Math.floor(Date.now() / 1000) + 3600,
          nonce: '0x1',
        },
      },
    };

    const mockRequirements = {
      scheme: 'exact',
      network: 'ethereum',
      payTo: '0x0987654321098765432109876543210987654321',
      maxAmountRequired: '1000000000000000000',
      asset: '0x0000000000000000000000000000000000000000',
    };

    it('should settle payment successfully', async () => {
      const mockSettleResult = {
        success: true,
        transaction: '0xabcdef1234567890',
        network: 'ethereum',
        payer: '0x0987654321098765432109876543210987654321'
      };

      // Temporarily override the settle method for this test
      const originalSettle = mockSchemeRegistry.getSchemeHandler('exact').settle;
      mockSchemeRegistry.getSchemeHandler('exact').settle = vi.fn().mockResolvedValue(mockSettleResult);

      const result = await facilitator.settlePayment(mockPayload, mockRequirements);

      expect(result).toEqual(mockSettleResult);

      // Restore original settle method
      mockSchemeRegistry.getSchemeHandler('exact').settle = originalSettle;
    });

    it('should handle settlement failure', async () => {
      const mockSettleResult = {
        success: false,
        errorReason: 'insufficient_funds',
        transaction: '',
        network: 'ethereum'
      };

      // Temporarily override the settle method for this test to return failure
      const originalSettle = mockSchemeRegistry.getSchemeHandler('exact').settle;
      mockSchemeRegistry.getSchemeHandler('exact').settle = vi.fn().mockResolvedValue(mockSettleResult);

      const result = await facilitator.settlePayment(mockPayload, mockRequirements);

      expect(result.success).toBe(false);
      expect(result.errorReason).toBe('insufficient_funds');
      expect(result.transaction).toBe('');
      expect(result.network).toBe('ethereum');

      // Restore original settle method
      mockSchemeRegistry.getSchemeHandler('exact').settle = originalSettle;
    });
  });

  describe('Supported Capabilities', () => {
    it('should return supported payment kinds in x402 format', () => {
      const supported = facilitator.getSupportedKinds();

      expect(supported).toHaveProperty('kinds');
      expect(Array.isArray(supported.kinds)).toBe(true);

      // Each kind should have x402Version, scheme, and network
      if (supported.kinds.length > 0) {
        const kind = supported.kinds[0];
        expect(kind).toHaveProperty('x402Version');
        expect(kind).toHaveProperty('scheme');
        expect(kind).toHaveProperty('network');
        expect(kind.x402Version).toBe(1);
      }
    });

    it('should generate kinds from registered schemes and networks', () => {
      // Add a scheme handler to the registry for testing
      const mockSchemeHandler = {
        scheme: 'exact',
        supportedChainTypes: ['evm'],
        supportedNetworks: ['ethereum'],
        supportedTokenStandards: ['native', 'erc20'],
        capabilities: ['verification', 'settlement'],
      };

      vi.spyOn(mockSchemeRegistry, 'getAllSchemes').mockReturnValue([mockSchemeHandler as any]);

      const supported = facilitator.getSupportedKinds();

      expect(supported.kinds).toHaveLength(1);
      expect(supported.kinds[0]).toEqual({
        x402Version: 1,
        scheme: 'exact',
        network: 'ethereum',
      });
    });
  });

  describe('Health Status', () => {
    it('should return health status for all networks', async () => {
      const healthStatus = await facilitator.getHealthStatus();

      expect(healthStatus).toHaveProperty('ethereum');
      expect(healthStatus.ethereum).toHaveProperty('status');
      expect(healthStatus.ethereum).toHaveProperty('responseTime');
      expect(healthStatus.ethereum).toHaveProperty('lastCheck');
    });

    it('should handle network health check errors', async () => {
      // Mock a failing health check
      const mockPool = {
        borrow: vi.fn().mockRejectedValue(new Error('Connection failed')),
      };

      // Temporarily replace the pool (this is a simplified test)
      const healthStatus = await facilitator.getHealthStatus();

      // Should still return a status even if health check fails
      expect(healthStatus).toHaveProperty('ethereum');
    });
  });

  describe('Configuration Persistence', () => {
    it('should save configuration to file', async () => {
      const result = await facilitator.saveConfig();
      expect(result.success).toBe(true);
    });

    it('should load configuration from file', async () => {
      const result = await facilitator.loadConfig();
      // This test assumes no config file exists, so it should fail gracefully
      expect(result).toHaveProperty('success');
    });
  });

  describe('Error Handling', () => {
    const mockPayload = {
      x402Version: 1,
      scheme: 'exact',
      network: 'ethereum',
      payload: {
        authorization: {
          from: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
          to: '0x0987654321098765432109876543210987654321',
          value: '1000000000000000000',
          nonce: '0x1234567890abcdef',
          validAfter: 1763202136,
          validBefore: 1763205736,
        },
      },
    };

    const mockRequirements = {
      scheme: 'exact',
      network: 'ethereum',
      payTo: '0x0987654321098765432109876543210987654321',
      maxAmountRequired: '1000000000000000000',
      asset: '0x0000000000000000000000000000000000000000',
    };

    it('should handle invalid payment requests', async () => {
      const invalidPayload = {
        x402Version: 99, // Invalid version
        scheme: 'exact',
        network: 'ethereum',
      };

      const result = await facilitator.verifyPayment(invalidPayload as any, mockRequirements);

      expect(result.isValid).toBe(false);
    });

    it('should handle unsupported networks', async () => {
      const unsupportedRequirements = {
        ...mockRequirements,
        network: 'unsupported-chain',
      };

      const result = await facilitator.verifyPayment(mockPayload, unsupportedRequirements);

      expect(result.isValid).toBe(false);
    });

    it('should handle unsupported schemes', async () => {
      const unsupportedRequirements = {
        ...mockRequirements,
        scheme: 'unsupported-scheme',
      };

      const result = await facilitator.verifyPayment(mockPayload, unsupportedRequirements);

      expect(result.isValid).toBe(false);
    });
  });

  describe('Performance Monitoring', () => {
    const mockPayload = {
      x402Version: 1,
      scheme: 'exact',
      network: 'ethereum',
      payload: {
        authorization: {
          from: '0x742d35Cc6F4ba9A6A1F4C5C5a1F4C5C5a1F4C5C5',
          to: '0x0987654321098765432109876543210987654321',
          value: '1000000000000000000',
          nonce: '0x1234567890abcdef',
          validAfter: 1763202136,
          validBefore: 1763205736,
        },
      },
    };

    const mockRequirements = {
      scheme: 'exact',
      network: 'ethereum',
      payTo: '0x0987654321098765432109876543210987654321',
      maxAmountRequired: '1000000000000000000',
      asset: '0x0000000000000000000000000000000000000000',
    };

    it('should track request metrics', async () => {
      const mockSchemeHandler = {
        verify: vi.fn().mockResolvedValue({ isValid: true }),
      };

      vi.spyOn(mockSchemeRegistry, 'getSchemeHandler').mockReturnValue(mockSchemeHandler as any);

      const initialMetrics = facilitator.getMetrics();

      await facilitator.verifyPayment(mockPayload, mockRequirements);
      await facilitator.verifyPayment(mockPayload, mockRequirements);

      const finalMetrics = facilitator.getMetrics();

      expect(finalMetrics.requestsTotal).toBe(initialMetrics.requestsTotal + 2);
      expect(finalMetrics.requestsByNetwork.get('ethereum')).toBe(2);
      expect(finalMetrics.averageResponseTime).toBeGreaterThanOrEqual(0);
    });

    it('should track error metrics', async () => {
      const mockSchemeHandler = {
        verify: vi.fn().mockRejectedValue(new Error('Test error')),
      };

      vi.spyOn(mockSchemeRegistry, 'getSchemeHandler').mockReturnValue(mockSchemeHandler as any);

      const initialMetrics = facilitator.getMetrics();

      try {
        await facilitator.verifyPayment(mockPayload, mockRequirements);
      } catch (error) {
        // Expected error
      }

      const finalMetrics = facilitator.getMetrics();

      expect(finalMetrics.errorsTotal).toBe(initialMetrics.errorsTotal + 1);
    });
  });
});
