/**
 * Signer creation utilities
 *
 * Provides utilities for creating signer instances for different blockchain networks.
 */

import { Signer } from '@finai/core';
import { EVMClient } from './evm';
import { SVMClient } from './svm';
import { ChainError, ERROR_CODES, ChainInfo, ChainProviderConfig } from '@finai/core';

/**
 * Supported EVM networks
 */
const SUPPORTED_EVM_NETWORKS = [
  'ethereum',
  'bsc',
  'polygon',
  'arbitrum',
  'base',
  'optimism',
  'avalanche',
  'base-sepolia',
  'polygon-mumbai',
  'arbitrum-goerli',
  'optimism-goerli',
];

// Supported SVM networks
const SUPPORTED_SVM_NETWORKS = [
  'solana',
  'solana-devnet',
  'solana-testnet',
  'solana-mainnet-beta',
];

/**
 * Create a signer for the specified network and private key
 *
 * @param network Network identifier (e.g., 'base-sepolia', 'ethereum')
 * @param privateKey Private key as hex string
 * @param rpcUrl Optional RPC URL override
 * @returns Promise resolving to a Signer instance
 */
export async function createSigner(
  network: string,
  privateKey: string,
  rpcUrl?: string
): Promise<Signer> {
  // Check if it's an EVM network
  const isEvmNetwork = SUPPORTED_EVM_NETWORKS.includes(network) || !isNaN(parseInt(network));

  if (isEvmNetwork) {
    return createEVMSigner(network, privateKey, rpcUrl);
  }

  // Check if it's an SVM network
  if (SUPPORTED_SVM_NETWORKS.includes(network)) {
    return createSVMSigner(network, privateKey, rpcUrl);
  }

  throw new ChainError(
    ERROR_CODES.PROTOCOL_NETWORK_NOT_SUPPORTED,
    `Unsupported network: ${network}. Must be a supported EVM network or a numeric chain ID.`,
    { network },
    false,
    undefined,
    undefined
  );
}

/**
 * Create an EVM signer
 */
async function createEVMSigner(
  network: string,
  privateKey: string,
  rpcUrl?: string
): Promise<EVMClient> {
  // Get chain info based on network
  const chainInfo = getChainInfoFromNetwork(network);

  // Create provider config
  const providerConfig: ChainProviderConfig = {
    rpcUrl: rpcUrl || getDefaultRpcUrl(network),
    timeout: 30000,
    retries: 3,
  };

  // Create EVM client with signer
  const client = new EVMClient(
    chainInfo,
    providerConfig,
    privateKey as `0x${string}`
  );

  return client;
}

/**
 * Get chain info from network identifier
 */
function getChainInfoFromNetwork(network: string): ChainInfo {
  // Base Sepolia
  if (network === 'base-sepolia') {
    return {
      id: 'base-sepolia',
      name: 'Base Sepolia',
      type: 'evm',
      chainId: 84532,
      testnet: true,
      nativeCurrency: {
        name: 'Sepolia Ether',
        symbol: 'ETH',
        decimals: 18,
      },
      rpcUrls: ['https://sepolia.base.org'],
      blockExplorerUrl: 'https://sepolia.basescan.org',
    };
  }

  // Ethereum Mainnet
  if (network === 'ethereum' || network === '1') {
    return {
      id: 'ethereum',
      name: 'Ethereum',
      type: 'evm',
      chainId: 1,
      testnet: false,
      nativeCurrency: {
        name: 'Ether',
        symbol: 'ETH',
        decimals: 18,
      },
      rpcUrls: ['https://eth.llamarpc.com'],
      blockExplorerUrl: 'https://etherscan.io',
    };
  }

  // BSC Mainnet
  if (network === 'bsc' || network === '56') {
    return {
      id: 'bsc',
      name: 'BNB Smart Chain',
      type: 'evm',
      chainId: 56,
      testnet: false,
      nativeCurrency: {
        name: 'BNB',
        symbol: 'BNB',
        decimals: 18,
      },
      rpcUrls: ['https://bsc.llamarpc.com'],
      blockExplorerUrl: 'https://bscscan.com',
    };
  }

  // Polygon Mainnet
  if (network === 'polygon' || network === '137') {
    return {
      id: 'polygon',
      name: 'Polygon',
      type: 'evm',
      chainId: 137,
      testnet: false,
      nativeCurrency: {
        name: 'MATIC',
        symbol: 'MATIC',
        decimals: 18,
      },
      rpcUrls: ['https://polygon.llamarpc.com'],
      blockExplorerUrl: 'https://polygonscan.com',
    };
  }

  // Arbitrum One
  if (network === 'arbitrum' || network === '42161') {
    return {
      id: 'arbitrum',
      name: 'Arbitrum One',
      type: 'evm',
      chainId: 42161,
      testnet: false,
      nativeCurrency: {
        name: 'Ether',
        symbol: 'ETH',
        decimals: 18,
      },
      rpcUrls: ['https://arbitrum.llamarpc.com'],
      blockExplorerUrl: 'https://arbiscan.io',
    };
  }

  // Base Mainnet
  if (network === 'base' || network === '8453') {
    return {
      id: 'base',
      name: 'Base',
      type: 'evm',
      chainId: 8453,
      testnet: false,
      nativeCurrency: {
        name: 'Ether',
        symbol: 'ETH',
        decimals: 18,
      },
      rpcUrls: ['https://mainnet.base.org'],
      blockExplorerUrl: 'https://basescan.org',
    };
  }

  // Optimism
  if (network === 'optimism' || network === '10') {
    return {
      id: 'optimism',
      name: 'Optimism',
      type: 'evm',
      chainId: 10,
      testnet: false,
      nativeCurrency: {
        name: 'Ether',
        symbol: 'ETH',
        decimals: 18,
      },
      rpcUrls: ['https://optimism.llamarpc.com'],
      blockExplorerUrl: 'https://optimistic.etherscan.io',
    };
  }

  // Avalanche C-Chain
  if (network === 'avalanche' || network === '43114') {
    return {
      id: 'avalanche',
      name: 'Avalanche C-Chain',
      type: 'evm',
      chainId: 43114,
      testnet: false,
      nativeCurrency: {
        name: 'Avalanche',
        symbol: 'AVAX',
        decimals: 18,
      },
      rpcUrls: ['https://avalanche.llamarpc.com'],
      blockExplorerUrl: 'https://snowtrace.io',
    };
  }

  // Try to parse as numeric chain ID
  const chainId = parseInt(network);
  if (!isNaN(chainId)) {
    return {
      id: `chain-${chainId}`,
      name: `Chain ${chainId}`,
      type: 'evm',
      chainId,
      testnet: false, // Assume mainnet for unknown chains
      nativeCurrency: {
        name: 'Ether',
        symbol: 'ETH',
        decimals: 18,
      },
      rpcUrls: ['https://rpc.ankr.com/eth'], // Fallback RPC
    };
  }

  throw new ChainError(
    ERROR_CODES.PROTOCOL_NETWORK_NOT_SUPPORTED,
    `Unknown network: ${network}`,
    { network },
    false,
    undefined,
    undefined
  );
}

/**
 * Get default RPC URL for network
 */
function getDefaultRpcUrl(network: string): string {
  const rpcUrls: Record<string, string> = {
    'base-sepolia': 'https://sepolia.base.org',
    'ethereum': 'https://eth.llamarpc.com',
    'bsc': 'https://bsc.llamarpc.com',
    'polygon': 'https://polygon.llamarpc.com',
    'arbitrum': 'https://arbitrum.llamarpc.com',
    'base': 'https://mainnet.base.org',
    'optimism': 'https://optimism.llamarpc.com',
    'avalanche': 'https://avalanche.llamarpc.com',
  };

  return rpcUrls[network] || 'https://rpc.ankr.com/eth';
}

/**
 * Create an SVM signer
 */
async function createSVMSigner(
  network: string,
  privateKey: string,
  rpcUrl?: string
): Promise<SVMClient> {
  // Get chain info based on network
  const chainInfo = getSVMChainInfoFromNetwork(network);

  // Create provider config
  const providerConfig: ChainProviderConfig = {
    rpcUrl: rpcUrl || getSVMDefaultRpcUrl(network),
    timeout: 30000,
    retries: 3,
  };

  // Create SVM client with signer
  const client = new SVMClient(
    chainInfo,
    providerConfig,
    privateKey
  );

  return client;
}

/**
 * Get SVM chain info from network identifier
 */
function getSVMChainInfoFromNetwork(network: string): ChainInfo {
  // Solana Mainnet Beta
  if (network === 'solana' || network === 'solana-mainnet-beta') {
    return {
      id: 'solana-mainnet-beta',
      name: 'Solana Mainnet Beta',
      type: 'svm',
      nativeCurrency: {
        name: 'Solana',
        symbol: 'SOL',
        decimals: 9,
      },
      rpcUrls: ['https://api.mainnet-beta.solana.com'],
    };
  }

  // Solana Devnet
  if (network === 'solana-devnet') {
    return {
      id: 'solana-devnet',
      name: 'Solana Devnet',
      type: 'svm',
      testnet: true,
      nativeCurrency: {
        name: 'Solana',
        symbol: 'SOL',
        decimals: 9,
      },
      rpcUrls: ['https://api.devnet.solana.com'],
    };
  }

  // Solana Testnet
  if (network === 'solana-testnet') {
    return {
      id: 'solana-testnet',
      name: 'Solana Testnet',
      type: 'svm',
      testnet: true,
      nativeCurrency: {
        name: 'Solana',
        symbol: 'SOL',
        decimals: 9,
      },
      rpcUrls: ['https://api.testnet.solana.com'],
    };
  }

  throw new ChainError(
    ERROR_CODES.PROTOCOL_NETWORK_NOT_SUPPORTED,
    `Unknown SVM network: ${network}`,
    { network },
    false,
    undefined,
    undefined
  );
}

/**
 * Get default SVM RPC URL for network
 */
function getSVMDefaultRpcUrl(network: string): string {
  const rpcUrls: Record<string, string> = {
    'solana': 'https://api.mainnet-beta.solana.com',
    'solana-mainnet-beta': 'https://api.mainnet-beta.solana.com',
    'solana-devnet': 'https://api.devnet.solana.com',
    'solana-testnet': 'https://api.testnet.solana.com',
  };

  return rpcUrls[network] || 'https://api.mainnet-beta.solana.com';
}
