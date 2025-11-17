/**
 * ERC20 Token Handler
 *
 * Provides functionality for interacting with ERC20 tokens on EVM chains.
 */

import {
  EVMClient
} from './client';
import { ChainError, ERROR_CODES } from '@finai/core';

export class ERC20Handler {
  private static readonly ERC20_ABI = [
    // Read functions
    {
      inputs: [],
      name: 'name',
      outputs: [{ name: '', type: 'string' }],
      stateMutability: 'view',
      type: 'function',
    },
    {
      inputs: [],
      name: 'symbol',
      outputs: [{ name: '', type: 'string' }],
      stateMutability: 'view',
      type: 'function',
    },
    {
      inputs: [],
      name: 'decimals',
      outputs: [{ name: '', type: 'uint8' }],
      stateMutability: 'view',
      type: 'function',
    },
    {
      inputs: [],
      name: 'totalSupply',
      outputs: [{ name: '', type: 'uint256' }],
      stateMutability: 'view',
      type: 'function',
    },
    {
      inputs: [{ name: 'account', type: 'address' }],
      name: 'balanceOf',
      outputs: [{ name: '', type: 'uint256' }],
      stateMutability: 'view',
      type: 'function',
    },
    {
      inputs: [
        { name: 'owner', type: 'address' },
        { name: 'spender', type: 'address' },
      ],
      name: 'allowance',
      outputs: [{ name: '', type: 'uint256' }],
      stateMutability: 'view',
      type: 'function',
    },
    // Write functions
    {
      inputs: [
        { name: 'spender', type: 'address' },
        { name: 'amount', type: 'uint256' },
      ],
      name: 'approve',
      outputs: [{ name: '', type: 'bool' }],
      stateMutability: 'nonpayable',
      type: 'function',
    },
    {
      inputs: [
        { name: 'to', type: 'address' },
        { name: 'amount', type: 'uint256' },
      ],
      name: 'transfer',
      outputs: [{ name: '', type: 'bool' }],
      stateMutability: 'nonpayable',
      type: 'function',
    },
    {
      inputs: [
        { name: 'from', type: 'address' },
        { name: 'to', type: 'address' },
        { name: 'amount', type: 'uint256' },
      ],
      name: 'transferFrom',
      outputs: [{ name: '', type: 'bool' }],
      stateMutability: 'nonpayable',
      type: 'function',
    },
  ] as const;

  constructor(private client: EVMClient) {}

  /**
   * Get token name
   */
  async getName(tokenAddress: string): Promise<string> {
    try {
      const name = await this.client.getPublicClient().readContract({
        address: tokenAddress as `0x${string}`,
        abi: ERC20Handler.ERC20_ABI,
        functionName: 'name',
      });
      return name as string;
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        `Failed to get token name for ${tokenAddress}`,
        { tokenAddress },
        undefined,
        error as Error
      );
    }
  }

  /**
   * Get token symbol
   */
  async getSymbol(tokenAddress: string): Promise<string> {
    try {
      const symbol = await this.client.getPublicClient().readContract({
        address: tokenAddress as `0x${string}`,
        abi: ERC20Handler.ERC20_ABI,
        functionName: 'symbol',
      });
      return symbol as string;
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        `Failed to get token symbol for ${tokenAddress}`,
        { tokenAddress },
        undefined,
        error as Error
      );
    }
  }

  /**
   * Get token decimals
   */
  async getDecimals(tokenAddress: string): Promise<number> {
    try {
      const decimals = await this.client.getPublicClient().readContract({
        address: tokenAddress as `0x${string}`,
        abi: ERC20Handler.ERC20_ABI,
        functionName: 'decimals',
      });
      return Number(decimals);
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        `Failed to get token decimals for ${tokenAddress}`,
        { tokenAddress },
        undefined,
        error as Error
      );
    }
  }

  /**
   * Get token total supply
   */
  async getTotalSupply(tokenAddress: string): Promise<bigint> {
    try {
      const totalSupply = await this.client.getPublicClient().readContract({
        address: tokenAddress as `0x${string}`,
        abi: ERC20Handler.ERC20_ABI,
        functionName: 'totalSupply',
      });
      return totalSupply as bigint;
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        `Failed to get token total supply for ${tokenAddress}`,
        { tokenAddress },
        undefined,
        error as Error
      );
    }
  }

  /**
   * Get token balance for an address
   */
  async getBalance(tokenAddress: string, address: string): Promise<bigint> {
    return this.client.getBalance(address, tokenAddress);
  }

  /**
   * Get allowance for spender
   */
  async getAllowance(tokenAddress: string, owner: string, spender: string): Promise<bigint> {
    try {
      const allowance = await this.client.getPublicClient().readContract({
        address: tokenAddress as `0x${string}`,
        abi: ERC20Handler.ERC20_ABI,
        functionName: 'allowance',
        args: [owner as `0x${string}`, spender as `0x${string}`],
      });
      return allowance as bigint;
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        `Failed to get allowance for ${tokenAddress}`,
        { tokenAddress, owner, spender },
        undefined,
        error as Error
      );
    }
  }

  /**
   * Approve spender to spend tokens
   */
  async approve(tokenAddress: string, spender: string, amount: bigint): Promise<string> {
    if (!this.client.hasWallet()) {
        throw new ChainError(
          ERROR_CODES.CHAIN_CONNECTION_FAILED,
          'Wallet not configured for write operations',
          { tokenAddress, spender, amount: amount.toString() },
          undefined
        );
    }

    try {
      const walletClient = this.client.getWalletClient();
      if (!walletClient) {
        throw new ChainError(
          ERROR_CODES.CHAIN_CONNECTION_FAILED,
          'Wallet client not configured. Cannot perform write operations.',
          { tokenAddress },
          undefined
        );
      }

      const hash = await walletClient.writeContract({
        address: tokenAddress as `0x${string}`,
        abi: ERC20Handler.ERC20_ABI,
        functionName: 'approve',
        args: [spender as `0x${string}`, amount],
      });
      return hash;
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_TRANSACTION_FAILED,
        `Failed to approve ${amount} tokens for ${spender}`,
        { tokenAddress, spender, amount: amount.toString() },
        undefined,
        error as Error
      );
    }
  }

  /**
   * Transfer tokens
   */
  async transfer(tokenAddress: string, to: string, amount: bigint): Promise<string> {
    if (!this.client.hasWallet()) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        'Wallet not configured for write operations',
        { tokenAddress, to, amount: amount.toString() },
        undefined
      );
    }

    try {
      const walletClient = this.client.getWalletClient();
      if (!walletClient) {
        throw new ChainError(
          ERROR_CODES.CHAIN_CONNECTION_FAILED,
          'Wallet client not configured. Cannot perform write operations.',
          { tokenAddress },
          undefined
        );
      }

      const hash = await walletClient.writeContract({
        address: tokenAddress as `0x${string}`,
        abi: ERC20Handler.ERC20_ABI,
        functionName: 'transfer',
        args: [to as `0x${string}`, amount],
      });
      return hash;
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_TRANSACTION_FAILED,
        `Failed to transfer ${amount} tokens to ${to}`,
        { tokenAddress, to, amount: amount.toString() },
        undefined,
        error as Error
      );
    }
  }

  /**
   * Transfer tokens from an address (requires allowance)
   */
  async transferFrom(tokenAddress: string, from: string, to: string, amount: bigint): Promise<string> {
    if (!this.client.hasWallet()) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        'Wallet not configured for write operations',
        { tokenAddress, from, to, amount: amount.toString() },
        undefined
      );
    }

    try {
      const walletClient = this.client.getWalletClient();
      if (!walletClient) {
        throw new ChainError(
          ERROR_CODES.CHAIN_CONNECTION_FAILED,
          'Wallet client not configured. Cannot perform write operations.',
          { tokenAddress },
          undefined
        );
      }

      const hash = await walletClient.writeContract({
        address: tokenAddress as `0x${string}`,
        abi: ERC20Handler.ERC20_ABI,
        functionName: 'transferFrom',
        args: [from as `0x${string}`, to as `0x${string}`, amount],
      });
      return hash;
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_TRANSACTION_FAILED,
        `Failed to transfer ${amount} tokens from ${from} to ${to}`,
        { tokenAddress, from, to, amount: amount.toString() },
        undefined,
        error as Error
      );
    }
  }
}
