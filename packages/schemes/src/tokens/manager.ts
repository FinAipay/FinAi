/**
 * Token Manager
 *
 * Provides high-level token management functionality including balance queries,
 * token information retrieval, and cross-chain operations.
 */

import {
  ChainClient,
  TokenInfo,
  TokenStandard
} from '@finai/core';
import { TokenRegistry } from './registry';
import { EVMClient, ERC20Handler } from '@finai/chains';
import { SVMClient, SPLHandler } from '@finai/chains';
import { ChainError, ERROR_CODES } from '@finai/core';

export class TokenManager {
  constructor(private registry?: TokenRegistry) {
    // If no registry provided, create a default one
    if (!this.registry) {
      this.registry = new TokenRegistry();
    }
  }

  /**
   * Get token balance
   */
  async getBalance(
    chainId: string,
    tokenAddress: string,
    address: string,
    client: ChainClient
  ): Promise<bigint> {
    try {
      return await client.getBalance(address, tokenAddress);
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        `Failed to get balance for token ${tokenAddress} on chain ${chainId}`,
        { chainId, tokenAddress, address },
        false,
        undefined,
        error as Error
      );
    }
  }

  /**
   * Get multiple token balances
   */
  async getBalances(
    chainId: string,
    tokenAddresses: string[],
    address: string,
    client: ChainClient
  ): Promise<Record<string, bigint>> {
    const balances: Record<string, bigint> = {};

    // Use Promise.allSettled to handle partial failures
    const results = await Promise.allSettled(
      tokenAddresses.map(tokenAddress =>
        this.getBalance(chainId, tokenAddress, address, client)
      )
    );

    tokenAddresses.forEach((tokenAddress, index) => {
      const result = results[index];
      if (result.status === 'fulfilled') {
        balances[tokenAddress] = result.value;
      } else {
        console.warn(`Failed to get balance for token ${tokenAddress}:`, result.reason);
        balances[tokenAddress] = 0n;
      }
    });

    return balances;
  }

  /**
   * Get token information
   */
  getTokenInfo(chainId: string, tokenAddress: string): TokenInfo | undefined {
    return this.registry.getToken(chainId, tokenAddress);
  }

  /**
   * Get all tokens for a chain
   */
  getTokensByChain(chainId: string): TokenInfo[] {
    return this.registry.getTokensByChain(chainId);
  }

  /**
   * Get native token for a chain
   */
  getNativeToken(chainId: string): TokenInfo | undefined {
    return this.registry.getNativeToken(chainId);
  }

  /**
   * Search tokens
   */
  searchTokens(query: string, chainId?: string): TokenInfo[] {
    return this.registry.searchTokens(query, chainId);
  }

  /**
   * Validate token address format
   */
  validateTokenAddress(chainId: string, tokenAddress: string): boolean {
    // Basic validation - check if token is registered
    const token = this.registry.getToken(chainId, tokenAddress);
    if (token) return true;

    // Additional format validation based on chain type
    // This is a simplified implementation
    if (chainId.includes('evm') || chainId === 'ethereum' || chainId === 'bsc') {
      // EVM address validation
      return /^0x[a-fA-F0-9]{40}$/.test(tokenAddress);
    } else if (chainId.includes('svm') || chainId === 'solana') {
      // Solana address validation (base58)
      return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(tokenAddress);
    }

    return false;
  }

  /**
   * Format token amount with proper decimals
   */
  formatAmount(tokenAddress: string, chainId: string, amount: bigint): string {
    const token = this.registry.getToken(chainId, tokenAddress);
    if (!token) {
      // Default formatting for unknown tokens
      return amount.toString();
    }

    const divisor = BigInt(10 ** token.decimals);
    const integerPart = amount / divisor;
    const fractionalPart = amount % divisor;

    if (fractionalPart === 0n) {
      return integerPart.toString();
    }

    // Format fractional part with leading zeros
    const fractionalStr = fractionalPart.toString().padStart(token.decimals, '0');
    // Remove trailing zeros
    const trimmedFractional = fractionalStr.replace(/0+$/, '');

    if (trimmedFractional) {
      return `${integerPart}.${trimmedFractional}`;
    }

    return integerPart.toString();
  }

  /**
   * Parse formatted amount to bigint
   */
  parseAmount(tokenAddress: string, chainId: string, amount: string): bigint {
    const token = this.registry.getToken(chainId, tokenAddress);
    if (!token) {
      // Default parsing for unknown tokens
      return BigInt(amount);
    }

    // Handle decimal point
    const parts = amount.split('.');
    if (parts.length > 2) {
      throw new Error('Invalid amount format: multiple decimal points');
    }

    let integerPart = parts[0];
    let fractionalPart = parts[1] || '';

    // Remove leading zeros from integer part
    integerPart = integerPart.replace(/^0+/, '') || '0';

    // Pad or truncate fractional part
    if (fractionalPart.length > token.decimals) {
      fractionalPart = fractionalPart.substring(0, token.decimals);
    } else {
      fractionalPart = fractionalPart.padEnd(token.decimals, '0');
    }

    const fullAmount = integerPart + fractionalPart;
    return BigInt(fullAmount);
  }

  /**
   * Get token decimals
   */
  getTokenDecimals(chainId: string, tokenAddress: string): number {
    const token = this.registry.getToken(chainId, tokenAddress);
    return token?.decimals ?? 18; // Default to 18 for unknown tokens
  }

  /**
   * Get token standard
   */
  getTokenStandard(chainId: string, tokenAddress: string): TokenStandard | undefined {
    const token = this.registry.getToken(chainId, tokenAddress);
    return token?.standard;
  }

  /**
   * Check if token supports permit
   */
  supportsPermit(chainId: string, tokenAddress: string): boolean {
    const token = this.registry.getToken(chainId, tokenAddress);
    return !!token?.extensions?.permit;
  }

  /**
   * Get permit information
   */
  getPermitInfo(chainId: string, tokenAddress: string): any {
    const token = this.registry.getToken(chainId, tokenAddress);
    return token?.extensions?.permit;
  }

  /**
   * Transfer tokens (high-level API)
   */
  async transfer(
    chainId: string,
    tokenAddress: string,
    to: string,
    amount: bigint,
    client: ChainClient
  ): Promise<string> {
    // This is a high-level convenience method
    // In practice, you'd want more sophisticated transfer logic
    // including permit handling, etc.

    if (client instanceof EVMClient) {
      const erc20 = new ERC20Handler(client);
      return erc20.transfer(tokenAddress, to, amount);
    } else if (client instanceof SVMClient) {
      const spl = new SPLHandler(client);
      return spl.transfer(tokenAddress, to, amount);
    } else {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        `Unsupported client type for chain ${chainId}`,
        { chainId },
        false
      );
    }
  }

  /**
   * Get token registry instance
   */
  getRegistry(): TokenRegistry {
    return this.registry;
  }

  /**
   * Register a custom token
   */
  registerToken(tokenInfo: TokenInfo): void {
    this.registry.registerToken(tokenInfo);
  }

  /**
   * Remove a token
   */
  removeToken(chainId: string, tokenAddress: string): void {
    this.registry.removeToken(chainId, tokenAddress);
  }

  /**
   * Initialize with popular tokens for a chain
   */
  initializePopularTokens(chainId: string): void {
    // Popular tokens are already registered in the registry
    // This method could be extended to fetch from external APIs
  }
}
