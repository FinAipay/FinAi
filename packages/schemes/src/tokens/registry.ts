/**
 * Token Registry Implementation
 *
 * Manages token information across different chains.
 */

import {
  TokenRegistry as ITokenRegistry,
  TokenInfo,
  TokenStandard
} from '@finai/core';

export class TokenRegistry implements ITokenRegistry {
  private tokens = new Map<string, Map<string, TokenInfo>>();
  private popularTokens: TokenInfo[] = [];

  constructor() {
    this.initializePopularTokens();
  }

  /**
   * Register a token
   */
  registerToken(tokenInfo: TokenInfo): void {
    const chainId = tokenInfo.chainId;
    if (!this.tokens.has(chainId)) {
      this.tokens.set(chainId, new Map());
    }

    this.tokens.get(chainId)!.set(tokenInfo.address.toLowerCase(), tokenInfo);
  }

  /**
   * Get token information
   */
  getToken(chainId: string, tokenAddress: string): TokenInfo | undefined {
    const chainTokens = this.tokens.get(chainId);
    return chainTokens?.get(tokenAddress.toLowerCase());
  }

  /**
   * Get all tokens for a chain
   */
  getTokensByChain(chainId: string): TokenInfo[] {
    const chainTokens = this.tokens.get(chainId);
    return chainTokens ? Array.from(chainTokens.values()) : [];
  }

  /**
   * Get native token for a chain
   */
  getNativeToken(chainId: string): TokenInfo | undefined {
    const chainTokens = this.tokens.get(chainId);
    if (!chainTokens) return undefined;

    // Find native token (usually has empty address or specific native address)
    for (const token of chainTokens.values()) {
      if (token.standard === 'native') {
        return token;
      }
    }

    return undefined;
  }

  /**
   * Search tokens by symbol or name
   */
  searchTokens(query: string, chainId?: string): TokenInfo[] {
    const results: TokenInfo[] = [];
    const searchQuery = query.toLowerCase();

    const searchInChain = (chainTokens: Map<string, TokenInfo>) => {
      for (const token of chainTokens.values()) {
        if (
          token.symbol.toLowerCase().includes(searchQuery) ||
          token.name.toLowerCase().includes(searchQuery) ||
          token.address.toLowerCase().includes(searchQuery)
        ) {
          results.push(token);
        }
      }
    };

    if (chainId) {
      const chainTokens = this.tokens.get(chainId);
      if (chainTokens) {
        searchInChain(chainTokens);
      }
    } else {
      for (const chainTokens of this.tokens.values()) {
        searchInChain(chainTokens);
      }
    }

    return results;
  }

  /**
   * Get all registered chains
   */
  getAllChains(): string[] {
    return Array.from(this.tokens.keys());
  }

  /**
   * Remove a token
   */
  removeToken(chainId: string, tokenAddress: string): void {
    const chainTokens = this.tokens.get(chainId);
    if (chainTokens) {
      chainTokens.delete(tokenAddress.toLowerCase());
    }
  }

  /**
   * Clear all tokens for a chain
   */
  clearChain(chainId: string): void {
    this.tokens.delete(chainId);
  }

  /**
   * Get popular tokens (pre-configured common tokens)
   */
  getPopularTokens(chainId?: string): TokenInfo[] {
    if (chainId) {
      return this.popularTokens.filter(token => token.chainId === chainId);
    }
    return [...this.popularTokens];
  }

  /**
   * Check if a token is registered
   */
  hasToken(chainId: string, tokenAddress: string): boolean {
    const chainTokens = this.tokens.get(chainId);
    return chainTokens?.has(tokenAddress.toLowerCase()) ?? false;
  }

  /**
   * Get token count by chain
   */
  getTokenCount(chainId?: string): number {
    if (chainId) {
      return this.tokens.get(chainId)?.size ?? 0;
    }

    let total = 0;
    for (const chainTokens of this.tokens.values()) {
      total += chainTokens.size;
    }
    return total;
  }

  /**
   * Initialize popular tokens
   */
  private initializePopularTokens(): void {
    // Ethereum Mainnet
    this.registerPopularToken({
      address: '0x0000000000000000000000000000000000000000',
      name: 'Ethereum',
      symbol: 'ETH',
      decimals: 18,
      standard: 'native',
      chainId: 'ethereum',
    });

    this.registerPopularToken({
      address: '0xA0b86a33E6441e88C5F2712C3E9b74F5c4d6E3E5',
      name: 'USD Coin',
      symbol: 'USDC',
      decimals: 6,
      standard: 'erc20',
      chainId: 'ethereum',
      extensions: {
        permit: {
          standard: 'EIP2612',
          version: '2',
        },
      },
    });

    this.registerPopularToken({
      address: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
      name: 'Dai Stablecoin',
      symbol: 'DAI',
      decimals: 18,
      standard: 'erc20',
      chainId: 'ethereum',
    });

    // BSC Mainnet
    this.registerPopularToken({
      address: '0x0000000000000000000000000000000000000000',
      name: 'BNB',
      symbol: 'BNB',
      decimals: 18,
      standard: 'native',
      chainId: 'bsc',
    });

    this.registerPopularToken({
      address: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d',
      name: 'USD Coin',
      symbol: 'USDC',
      decimals: 18,
      standard: 'erc20',
      chainId: 'bsc',
      extensions: {
        permit: {
          standard: 'EIP3009',
          routerAddress: '0x64544969ed7EBf5f083679233325356EbE738930',
        },
      },
    });

    // Solana Mainnet
    this.registerPopularToken({
      address: '11111111111111111111111111111112',
      name: 'Solana',
      symbol: 'SOL',
      decimals: 9,
      standard: 'native',
      chainId: 'solana',
    });

    this.registerPopularToken({
      address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      name: 'USD Coin',
      symbol: 'USDC',
      decimals: 6,
      standard: 'spl',
      chainId: 'solana',
    });
  }

  /**
   * Register a popular token
   */
  private registerPopularToken(tokenInfo: TokenInfo): void {
    this.registerToken(tokenInfo);
    this.popularTokens.push(tokenInfo);
  }
}
