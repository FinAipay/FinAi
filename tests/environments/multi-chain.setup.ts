/**
 * Multi-Chain Test Environment Setup
 *
 * Comprehensive test environment for multiple blockchain networks
 * including mock clients, test utilities, and network configurations.
 */

import { vi, beforeAll, afterAll, beforeEach } from 'vitest';

// ============================================================================
// Test Network Configurations
// ============================================================================

export const TEST_NETWORKS = {
  ethereum: {
    id: 'ethereum',
    name: 'Ethereum',
    type: 'evm' as const,
    chainId: 1,
    rpcUrls: ['https://eth.llamarpc.com'],
    nativeCurrency: {
      name: 'Ether',
      symbol: 'ETH',
      decimals: 18,
    },
    blockTime: 12,
    requiredConfirmations: 1, // Reduced for testing
    testAccounts: {
      deployer: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
      user1: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
      user2: '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC',
    },
  },

  polygon: {
    id: 'polygon',
    name: 'Polygon',
    type: 'evm' as const,
    chainId: 137,
    rpcUrls: ['https://polygon.llamarpc.com'],
    nativeCurrency: {
      name: 'MATIC',
      symbol: 'MATIC',
      decimals: 18,
    },
    blockTime: 2,
    requiredConfirmations: 1,
    testAccounts: {
      deployer: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
      user1: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
      user2: '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC',
    },
  },

  bsc: {
    id: 'bsc',
    name: 'BNB Smart Chain',
    type: 'evm' as const,
    chainId: 56,
    rpcUrls: ['https://bsc.llamarpc.com'],
    nativeCurrency: {
      name: 'BNB',
      symbol: 'BNB',
      decimals: 18,
    },
    blockTime: 3,
    requiredConfirmations: 1,
    testAccounts: {
      deployer: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
      user1: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
      user2: '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC',
    },
  },

  arbitrum: {
    id: 'arbitrum',
    name: 'Arbitrum One',
    type: 'evm' as const,
    chainId: 42161,
    rpcUrls: ['https://arb1.arbitrum.io/rpc'],
    nativeCurrency: {
      name: 'Ether',
      symbol: 'ETH',
      decimals: 18,
    },
    blockTime: 1,
    requiredConfirmations: 1,
    testAccounts: {
      deployer: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
      user1: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
      user2: '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC',
    },
  },

  solana: {
    id: 'solana',
    name: 'Solana',
    type: 'svm' as const,
    rpcUrls: ['https://api.mainnet-beta.solana.com'],
    nativeCurrency: {
      name: 'Solana',
      symbol: 'SOL',
      decimals: 9,
    },
    blockTime: 0.4,
    requiredConfirmations: 1,
    genesisHash: '5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc118zJf1Lt',
    testAccounts: {
      deployer: '11111111111111111111111111111112',
      user1: '11111111111111111111111111111113',
      user2: '11111111111111111111111111111114',
    },
  },
};

export const TEST_SCHEMES = {
  exact: {
    id: 'exact',
    name: 'Exact Payment',
    supportedNetworks: ['ethereum', 'polygon', 'bsc', 'arbitrum'],
    capabilities: ['verification', 'settlement'] as const,
    priority: 1,
  },

  'exact-permit': {
    id: 'exact-permit',
    name: 'Exact Payment with Permit',
    supportedNetworks: ['ethereum', 'polygon', 'arbitrum'],
    capabilities: ['verification', 'settlement'] as const,
    priority: 2,
  },

  'solana-exact': {
    id: 'solana-exact',
    name: 'Solana Exact Payment',
    supportedNetworks: ['solana'],
    capabilities: ['verification', 'settlement'] as const,
    priority: 1,
  },
};

export const TEST_TOKENS = {
  ethereum: {
    WETH: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
    USDC: '0xA0b86a33E6441e88C5F2712C3E9b74Ec6b6c8C4F',
    DAI: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
  },
  polygon: {
    WMATIC: '0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270',
    USDC: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174',
    DAI: '0x8f3Cf7ad23Cd3CaDbD9735AFf958023239c6A063D',
  },
  bsc: {
    WBNB: '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c',
    USDC: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d',
    BUSD: '0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56',
  },
};

// ============================================================================
// Mock Blockchain Clients
// ============================================================================

class MockEVMClient {
  private blockNumber = 18000000;
  private transactions: Map<string, any> = new Map();
  private balances: Map<string, bigint> = new Map();
  private allowances: Map<string, bigint> = new Map();

  constructor(private networkId: string) {
    // Initialize some test balances
    const testAccounts = TEST_NETWORKS[this.networkId as keyof typeof TEST_NETWORKS]?.testAccounts;
    if (testAccounts) {
      Object.values(testAccounts).forEach(address => {
        this.balances.set(address, 10000000000000000000000n); // 10000 ETH
      });
    }
  }

  async getBlockNumber(): Promise<number> {
    return this.blockNumber++;
  }

  async getBalance(address: string): Promise<bigint> {
    return this.balances.get(address) || 0n;
  }

  async sendTransaction(tx: any): Promise<string> {
    const txHash = `0x${Math.random().toString(16).substr(2, 64)}`;
    this.transactions.set(txHash, {
      ...tx,
      hash: txHash,
      blockNumber: await this.getBlockNumber(),
    });
    return txHash;
  }

  async estimateGas(tx: any): Promise<bigint> {
    return 21000n; // Standard transfer gas
  }

  async call(contractAddress: string, data: string): Promise<string> {
    // Mock contract calls for ERC20 functions
    if (data.startsWith('0x70a08231')) { // balanceOf
      return '0x0000000000000000000000000000000000000000000000000000000000000000'; // Mock balance
    }
    if (data.startsWith('0xdd62ed3e')) { // allowance
      return '0x0000000000000000000000000000000000000000000000000000000000000000'; // Mock allowance
    }
    return '0x';
  }

  hasWallet(): boolean {
    return true;
  }

  getNetwork(): { chainId: number } {
    const network = TEST_NETWORKS[this.networkId as keyof typeof TEST_NETWORKS];
    return { chainId: network?.chainId || 1 };
  }
}

class MockSVMClient {
  private slot = 200000000;
  private transactions: Map<string, any> = new Map();
  private balances: Map<string, bigint> = new Map();

  constructor(private networkId: string) {
    // Initialize test balances
    const testAccounts = TEST_NETWORKS[this.networkId as keyof typeof TEST_NETWORKS]?.testAccounts;
    if (testAccounts) {
      Object.values(testAccounts).forEach(address => {
        this.balances.set(address, 1000000000000000n); // 1M SOL
      });
    }
  }

  async getSlot(): Promise<number> {
    return this.slot++;
  }

  async getBalance(address: string): Promise<bigint> {
    return this.balances.get(address) || 0n;
  }

  async sendTransaction(tx: any): Promise<string> {
    const txHash = Math.random().toString(16).substr(2, 64);
    this.transactions.set(txHash, {
      ...tx,
      signature: txHash,
      slot: await this.getSlot(),
    });
    return txHash;
  }

  hasWallet(): boolean {
    return true;
  }
}

// ============================================================================
// Test Environment Setup
// ============================================================================

export interface TestEnvironment {
  networks: typeof TEST_NETWORKS;
  schemes: typeof TEST_SCHEMES;
  tokens: typeof TEST_TOKENS;
  clients: Map<string, any>;
  createClient: (networkId: string) => Promise<any>;
  resetBalances: () => void;
  mockTransactions: () => void;
}

/**
 * Setup multi-chain test environment
 */
export function setupMultiChainTestEnvironment(): TestEnvironment {
  const clients = new Map<string, any>();

  const createClient = async (networkId: string) => {
    if (clients.has(networkId)) {
      return clients.get(networkId);
    }

    const network = TEST_NETWORKS[networkId as keyof typeof TEST_NETWORKS];
    if (!network) {
      throw new Error(`Unknown network: ${networkId}`);
    }

    let client;
    if (network.type === 'evm') {
      client = new MockEVMClient(networkId);
    } else if (network.type === 'svm') {
      client = new MockSVMClient(networkId);
    } else {
      throw new Error(`Unsupported network type: ${network.type}`);
    }

    clients.set(networkId, client);
    return client;
  };

  const resetBalances = () => {
    clients.forEach(client => {
      if (client instanceof MockEVMClient || client instanceof MockSVMClient) {
        // Reset balances to initial state
        const network = TEST_NETWORKS[client.networkId as keyof typeof TEST_NETWORKS];
        if (network?.testAccounts) {
          Object.values(network.testAccounts).forEach(address => {
            if (client instanceof MockEVMClient) {
              client.balances.set(address, 10000000000000000000000n);
            } else {
              client.balances.set(address, 1000000000000000n);
            }
          });
        }
      }
    });
  };

  const mockTransactions = () => {
    // Setup transaction mocking for all clients
    clients.forEach(client => {
      if (client instanceof MockEVMClient) {
        vi.spyOn(client, 'sendTransaction').mockImplementation(async (tx) => {
          const txHash = `0x${Math.random().toString(16).substr(2, 64)}`;
          client.transactions.set(txHash, {
            ...tx,
            hash: txHash,
            blockNumber: await client.getBlockNumber(),
          });
          return txHash;
        });
      }
    });
  };

  return {
    networks: TEST_NETWORKS,
    schemes: TEST_SCHEMES,
    tokens: TEST_TOKENS,
    clients,
    createClient,
    resetBalances,
    mockTransactions,
  };
}

// ============================================================================
// Test Utilities
// ============================================================================

/**
 * Create a test payment payload
 */
export function createTestPaymentPayload(overrides: Partial<any> = {}) {
  const defaultPayload = {
    x402Version: 1,
    scheme: 'exact',
    network: 'ethereum',
    payload: {
      authorization: {
        from: TEST_NETWORKS.ethereum.testAccounts.user1,
        to: TEST_NETWORKS.ethereum.testAccounts.user2,
        value: '1000000000000000000', // 1 ETH
        validAfter: Math.floor(Date.now() / 1000),
        validBefore: Math.floor(Date.now() / 1000) + 3600,
        nonce: `0x${Math.random().toString(16).substr(2, 8)}`,
      },
    },
  };

  return { ...defaultPayload, ...overrides };
}

/**
 * Create test payment requirements
 */
export function createTestPaymentRequirements(overrides: Partial<any> = {}) {
  const defaultRequirements = {
    scheme: 'exact',
    network: 'ethereum',
    payTo: TEST_NETWORKS.ethereum.testAccounts.user2,
    maxAmountRequired: '1000000000000000000',
    asset: '0x0000000000000000000000000000000000000000', // Native
  };

  return { ...defaultRequirements, ...overrides };
}

/**
 * Create test facilitator configuration
 */
export function createTestFacilitatorConfig(overrides: Partial<any> = {}) {
  const defaultConfig = {
    networks: Object.values(TEST_NETWORKS),
    schemes: Object.values(TEST_SCHEMES),
    connectionPool: {
      minConnections: 1,
      maxConnections: 5,
      idleTimeout: 30000,
      acquireTimeout: 10000,
      healthCheckInterval: 30000,
    },
    settlement: {
      defaultConfirmations: 1, // Reduced for testing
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

  return { ...defaultConfig, ...overrides };
}

/**
 * Setup test environment before all tests
 */
export const setupTestEnvironment = () => {
  const env = setupMultiChainTestEnvironment();

  beforeAll(async () => {
    // Initialize all network clients
    for (const networkId of Object.keys(TEST_NETWORKS)) {
      await env.createClient(networkId);
    }
    env.mockTransactions();
  });

  beforeEach(() => {
    env.resetBalances();
  });

  return env;
};

// ============================================================================
// Network-Specific Test Utilities
// ============================================================================

/**
 * Test utilities for EVM networks
 */
export const evmTestUtils = {
  /**
   * Create ERC20 transfer data
   */
  createERC20TransferData(to: string, amount: string): string {
    const methodSignature = 'transfer(address,uint256)';
    const methodId = '0xa9059cbb'; // keccak256(transfer(address,uint256))[:4]

    // Encode parameters
    const toParam = to.substring(2).padStart(64, '0'); // Remove 0x and pad
    const amountParam = BigInt(amount).toString(16).padStart(64, '0');

    return methodId + toParam + amountParam;
  },

  /**
   * Create ERC20 approve data
   */
  createERC20ApproveData(spender: string, amount: string): string {
    const methodId = '0x095ea7b3'; // keccak256(approve(address,uint256))[:4]

    const spenderParam = spender.substring(2).padStart(64, '0');
    const amountParam = BigInt(amount).toString(16).padStart(64, '0');

    return methodId + spenderParam + amountParam;
  },

  /**
   * Mock ERC20 contract call
   */
  mockERC20Call(client: MockEVMClient, contractAddress: string, responses: Map<string, string>) {
    const originalCall = client.call.bind(client);
    client.call = vi.fn(async (address: string, data: string) => {
      if (address === contractAddress) {
        return responses.get(data) || '0x';
      }
      return originalCall(address, data);
    });
  },
};

/**
 * Test utilities for SVM networks
 */
export const svmTestUtils = {
  /**
   * Create SPL token transfer instruction
   */
  createSPLTransferInstruction(from: string, to: string, amount: string): any {
    return {
      keys: [
        { pubkey: from, isSigner: true, isWritable: true },
        { pubkey: to, isSigner: false, isWritable: true },
      ],
      programId: 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', // SPL Token program
      data: Buffer.from('transfer' + amount),
    };
  },

  /**
   * Mock Solana transaction confirmation
   */
  mockTransactionConfirmation(client: MockSVMClient, signature: string, confirmed = true) {
    // Mock confirmation logic
    return { confirmed, signature };
  },
};

// ============================================================================
// Performance Testing Utilities
// ============================================================================

/**
 * Performance testing utilities
 */
export const performanceTestUtils = {
  /**
   * Measure operation performance
   */
  async measurePerformance<T>(
    operation: () => Promise<T>,
    iterations = 10
  ): Promise<{
    averageTime: number;
    minTime: number;
    maxTime: number;
    results: T[];
  }> {
    const times: number[] = [];
    const results: T[] = [];

    for (let i = 0; i < iterations; i++) {
      const startTime = Date.now();
      const result = await operation();
      const endTime = Date.now();

      times.push(endTime - startTime);
      results.push(result);
    }

    return {
      averageTime: times.reduce((a, b) => a + b, 0) / times.length,
      minTime: Math.min(...times),
      maxTime: Math.max(...times),
      results,
    };
  },

  /**
   * Load testing utility
   */
  async loadTest(
    operation: () => Promise<any>,
    concurrentUsers = 10,
    totalRequests = 100
  ): Promise<{
    totalTime: number;
    requestsPerSecond: number;
    errors: number;
    averageResponseTime: number;
  }> {
    const startTime = Date.now();
    let errors = 0;

    const executeOperation = async () => {
      try {
        await operation();
      } catch (error) {
        errors++;
      }
    };

    // Execute operations in batches
    const batches = [];
    for (let i = 0; i < totalRequests; i += concurrentUsers) {
      const batch = Array(Math.min(concurrentUsers, totalRequests - i))
        .fill(null)
        .map(() => executeOperation());
      batches.push(Promise.all(batch));
    }

    await Promise.all(batches);
    const totalTime = Date.now() - startTime;

    return {
      totalTime,
      requestsPerSecond: totalRequests / (totalTime / 1000),
      errors,
      averageResponseTime: totalTime / totalRequests,
    };
  },
};

// ============================================================================
// Export Test Environment
// ============================================================================

export const testEnvironment = setupMultiChainTestEnvironment();
