/**
 * FinAI Chain Abstraction Interfaces
 *
 * This file defines the abstract interfaces for blockchain network interactions.
 * Supports both EVM-compatible chains and Solana Virtual Machine (SVM) networks.
 */

import { z } from 'zod';

// ============================================================================
// Chain Types and Enums
// ============================================================================

/**
 * Supported chain types
 */
export const CHAIN_TYPES = ['evm', 'svm'] as const;
export type ChainType = typeof CHAIN_TYPES[number];

/**
 * Token standards
 */
export const TOKEN_STANDARDS = [
  'native',     // Native token (ETH, SOL)
  'erc20',      // ERC20 standard
  'erc721',     // ERC721 NFTs
  'erc1155',    // ERC1155 multi-tokens
  'spl',        // Solana SPL Token
  'spl2022',    // Solana Token-2022
] as const;
export type TokenStandard = typeof TOKEN_STANDARDS[number];

// ============================================================================
// Chain Information
// ============================================================================

/**
 * Basic chain information
 */
export const ChainInfoSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: z.enum(CHAIN_TYPES),

  // Native currency information
  nativeCurrency: z.object({
    name: z.string(),
    symbol: z.string(),
    decimals: z.number().int().min(0).max(18),
  }),

  // RPC endpoints
  rpcUrls: z.array(z.string().url()),
  backupRpcUrls: z.array(z.string().url()).optional(),

  // EVM specific fields
  chainId: z.number().int().positive().optional(), // Only for EVM chains

  // Block explorer
  blockExplorerUrl: z.string().url().optional(),

  // Testnet flag
  testnet: z.boolean().optional().default(false),
});

export type ChainInfo = z.infer<typeof ChainInfoSchema>;

// ============================================================================
// Token Information
// ============================================================================

/**
 * Token information
 */
export const TokenInfoSchema = z.object({
  address: z.string().min(1),
  name: z.string().min(1),
  symbol: z.string().min(1),
  decimals: z.number().int().min(0).max(18),
  standard: z.enum(TOKEN_STANDARDS),
  chainId: z.string().min(1),

  // Optional metadata
  logoURI: z.string().url().optional(),
  tags: z.array(z.string()).optional(),
  extensions: z.record(z.any()).optional(),
});

export type TokenInfo = z.infer<typeof TokenInfoSchema>;

// ============================================================================
// Transaction and Block Types
// ============================================================================

/**
 * Generic transaction receipt
 */
export const TransactionReceiptSchema = z.object({
  transactionHash: z.string(),
  blockNumber: z.union([z.string(), z.number()]),
  blockHash: z.string(),
  status: z.union([z.string(), z.number()]), // 'success' | 'failed' | 1 | 0
  gasUsed: z.union([z.string(), z.number()]).optional(),
  effectiveGasPrice: z.union([z.string(), z.number()]).optional(),
  logs: z.array(z.record(z.any())).optional(),
});

export type TransactionReceipt = z.infer<typeof TransactionReceiptSchema>;

/**
 * Generic transaction
 */
export const TransactionSchema = z.object({
  hash: z.string().optional(),
  from: z.string(),
  to: z.string().optional(),
  value: z.union([z.string(), z.number()]),
  data: z.string().optional(),
  gasLimit: z.union([z.string(), z.number()]).optional(),
  gasPrice: z.union([z.string(), z.number()]).optional(),
  maxFeePerGas: z.union([z.string(), z.number()]).optional(),
  maxPriorityFeePerGas: z.union([z.string(), z.number()]).optional(),
  nonce: z.union([z.string(), z.number()]).optional(),
});

export type Transaction = z.infer<typeof TransactionSchema>;

// ============================================================================
// Chain Client Interface
// ============================================================================

/**
 * Unified chain client interface
 *
 * This interface abstracts blockchain interactions across different networks.
 */
export interface ChainClient {
  /**
   * Get chain information
   */
  getChainInfo(): Promise<ChainInfo>;

  /**
   * Get current block number
   */
  getBlockNumber(): Promise<number>;

  /**
   * Get account balance
   * @param address Account address
   * @param token Optional token address (null for native token)
   */
  getBalance(address: string, token?: string): Promise<bigint>;

  /**
   * Estimate gas for a transaction
   * @param tx Transaction object
   */
  estimateGas(tx: any): Promise<bigint>;

  /**
   * Send a transaction
   * @param tx Transaction object
   * @returns Transaction hash
   */
  sendTransaction(tx: any): Promise<string>;

  /**
   * Wait for transaction confirmation
   * @param hash Transaction hash
   * @param confirmations Number of confirmations to wait for
   */
  waitForTransaction(hash: string, confirmations?: number): Promise<TransactionReceipt>;

  /**
   * Get transaction details
   * @param hash Transaction hash
   */
  getTransaction(hash: string): Promise<Transaction | null>;

  /**
   * Check if an address is valid for this chain
   * @param address Address to validate
   */
  isValidAddress(address: string): boolean;
}

// ============================================================================
// Signer Interface
// ============================================================================

/**
 * Unified signer interface for transaction signing
 */
export interface Signer {
  /**
   * Get the signer's address
   */
  getAddress(): Promise<string>;

  /**
   * Sign a message
   * @param message Message to sign
   */
  signMessage(message: string): Promise<string>;

  /**
   * Sign a transaction
   * @param tx Transaction object
   */
  signTransaction(tx: any): Promise<any>;

  /**
   * Sign typed data (EIP-712)
   * @param domain Domain separator
   * @param types Type definitions
   * @param value Data to sign
   */
  signTypedData?(domain: any, types: any, value: any): Promise<string>;
}

// ============================================================================
// Chain Provider Interface
// ============================================================================

/**
 * Chain provider configuration
 */
export const ChainProviderConfigSchema = z.object({
  rpcUrl: z.string().url(),
  backupRpcUrls: z.array(z.string().url()).optional(),
  timeout: z.number().int().positive().optional().default(30000),
  retries: z.number().int().min(0).optional().default(3),
});

export type ChainProviderConfig = z.infer<typeof ChainProviderConfigSchema>;

/**
 * Chain provider interface
 */
export interface ChainProvider {
  /**
   * Get chain client instance
   */
  getClient(): ChainClient;

  /**
   * Get signer instance (if available)
   */
  getSigner?(): Signer;

  /**
   * Check if provider is healthy
   */
  isHealthy(): Promise<boolean>;

  /**
   * Close provider connections
   */
  close(): Promise<void>;
}

// ============================================================================
// Chain Registry Interface
// ============================================================================

/**
 * Chain registry for managing multiple chains
 */
export interface ChainRegistry {
  /**
   * Register a chain
   * @param chainInfo Chain information
   * @param provider Optional provider instance
   */
  registerChain(chainInfo: ChainInfo, provider?: ChainProvider): void;

  /**
   * Get chain information
   * @param chainId Chain ID
   */
  getChainInfo(chainId: string): ChainInfo | undefined;

  /**
   * Get chain client
   * @param chainId Chain ID
   */
  getClient(chainId: string): ChainClient;

  /**
   * Get all registered chains
   */
  getAllChains(): ChainInfo[];

  /**
   * Check if chain is registered
   * @param chainId Chain ID
   */
  hasChain(chainId: string): boolean;

  /**
   * Unregister a chain
   * @param chainId Chain ID
   */
  unregisterChain(chainId: string): void;
}

// ============================================================================
// Token Registry Interface
// ============================================================================

/**
 * Token registry for managing tokens across chains
 */
export interface TokenRegistry {
  /**
   * Register a token
   * @param tokenInfo Token information
   */
  registerToken(tokenInfo: TokenInfo): void;

  /**
   * Get token information
   * @param chainId Chain ID
   * @param tokenAddress Token address
   */
  getToken(chainId: string, tokenAddress: string): TokenInfo | undefined;

  /**
   * Get all tokens for a chain
   * @param chainId Chain ID
   */
  getTokensByChain(chainId: string): TokenInfo[];

  /**
   * Get native token for a chain
   * @param chainId Chain ID
   */
  getNativeToken(chainId: string): TokenInfo | undefined;

  /**
   * Search tokens by symbol or name
   * @param query Search query
   * @param chainId Optional chain filter
   */
  searchTokens(query: string, chainId?: string): TokenInfo[];
}

// ============================================================================
// Connection Pool Types
// ============================================================================

/**
 * Connection pool configuration
 */
export const ConnectionPoolConfigSchema = z.object({
  minConnections: z.number().int().min(0).optional().default(1),
  maxConnections: z.number().int().min(1).optional().default(10),
  idleTimeout: z.number().int().min(0).optional().default(30000),
  acquireTimeout: z.number().int().min(0).optional().default(60000),
  healthCheckInterval: z.number().int().min(0).optional().default(30000),
});

export type ConnectionPoolConfig = z.infer<typeof ConnectionPoolConfigSchema>;

/**
 * Connection pool interface
 */
export interface ConnectionPool {
  /**
   * Get a client from the pool
   */
  borrow(): Promise<ChainClient>;

  /**
   * Return a client to the pool
   */
  return(client: ChainClient): void;

  /**
   * Get pool statistics
   */
  getStats(): {
    total: number;
    idle: number;
    borrowed: number;
    pending: number;
  };

  /**
   * Close all connections
   */
  close(): Promise<void>;
}

// ============================================================================
// Health Monitoring Types
// ============================================================================

/**
 * Health check result
 */
export const HealthCheckResultSchema = z.object({
  status: z.enum(['pass', 'fail', 'warn']),
  message: z.string().optional(),
  timestamp: z.date().optional(),
  duration: z.number().optional(), // milliseconds
  details: z.record(z.any()).optional(),
});

export type HealthCheckResult = z.infer<typeof HealthCheckResultSchema>;

/**
 * Health checker interface
 */
export interface HealthChecker {
  /**
   * Perform health check
   */
  check(): Promise<HealthCheckResult>;

  /**
   * Get check history
   */
  getHistory(): HealthCheckResult[];
}

// ============================================================================
// Export all schemas for validation
// ============================================================================

export const ChainSchemas = {
  ChainInfo: ChainInfoSchema,
  TokenInfo: TokenInfoSchema,
  TransactionReceipt: TransactionReceiptSchema,
  Transaction: TransactionSchema,
  ChainProviderConfig: ChainProviderConfigSchema,
  ConnectionPoolConfig: ConnectionPoolConfigSchema,
  HealthCheckResult: HealthCheckResultSchema,
} as const;
