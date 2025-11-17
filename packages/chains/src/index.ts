/**
 * FinAI Chain Abstraction Layer
 */

// Re-export core types
export type {
  ChainInfo,
  TokenInfo,
  ChainClient,
  Signer,
  ChainProvider,
  ChainRegistry,
  TokenRegistry,
  TransactionReceipt,
  Transaction,
  ChainProviderConfig,
  ConnectionPoolConfig,
  HealthCheckResult,
  ChainType,
  TokenStandard,
} from '@finai/core';

// EVM support
export { EVMClient } from './evm';
export { ERC20Handler } from './evm';
export { ERCPermitHandler } from './evm';
export type { PermitData, TransferWithAuthorizationData, PermitDomain } from './evm';

// SVM support
export { SVMClient } from './svm';
export { SPLHandler } from './svm';

// Connection pooling
export { OptimizedPool, ChainConnectionPool, ConnectionPoolManager } from './pool';

// Signer utilities
export { createSigner } from './signer';

// Utility functions
export { getExplorerUrl } from './utils';