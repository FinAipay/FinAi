/**
 * ERC Permit Handler
 *
 * Supports EIP-2612 (Permit) and EIP-3009 (TransferWithAuthorization) standards.
 */

import { EVMClient } from './client';
import { ChainError, ERROR_CODES } from '@finai/core';

export interface PermitData {
  owner: string;
  spender: string;
  value: bigint;
  deadline: number;
  v: number;
  r: string;
  s: string;
}

export interface TransferWithAuthorizationData {
  from: string;
  to: string;
  value: bigint;
  validAfter: number;
  validBefore: number;
  nonce: string;
}

export interface PermitDomain {
  name: string;
  version: string;
  chainId: number;
  verifyingContract: string;
}

export class ERCPermitHandler {
  constructor(private client: EVMClient) {}

  /**
   * Check if token supports EIP-2612 Permit
   */
  async supportsEIP2612(tokenAddress: string): Promise<boolean> {
    try {
      // Check for DOMAIN_SEPARATOR function
      await this.client.getPublicClient().readContract({
        address: tokenAddress as `0x${string}`,
        abi: [{
          inputs: [],
          name: 'DOMAIN_SEPARATOR',
          outputs: [{ name: '', type: 'bytes32' }],
          stateMutability: 'view',
          type: 'function',
        }],
        functionName: 'DOMAIN_SEPARATOR',
      });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Check if token supports EIP-3009 TransferWithAuthorization
   */
  async supportsEIP3009(tokenAddress: string, routerAddress: string): Promise<boolean> {
    try {
      // Check for transferWithAuthorization function on router
      await this.client.getPublicClient().readContract({
        address: routerAddress as `0x${string}`,
        abi: [{
          inputs: [
            { name: 'token', type: 'address' },
            { name: 'from', type: 'address' },
            { name: 'to', type: 'address' },
            { name: 'value', type: 'uint256' },
            { name: 'validAfter', type: 'uint256' },
            { name: 'validBefore', type: 'uint256' },
            { name: 'nonce', type: 'bytes32' },
            { name: 'v', type: 'uint8' },
            { name: 'r', type: 'bytes32' },
            { name: 's', type: 'bytes32' },
          ],
          name: 'transferWithAuthorization',
          outputs: [],
          stateMutability: 'nonpayable',
          type: 'function',
        }],
        functionName: 'transferWithAuthorization',
        args: [
          tokenAddress,
          '0x0000000000000000000000000000000000000000',
          '0x0000000000000000000000000000000000000000',
          0n,
          0,
          0,
          '0x0000000000000000000000000000000000000000000000000000000000000000',
          0,
          '0x0000000000000000000000000000000000000000000000000000000000000000',
          '0x0000000000000000000000000000000000000000000000000000000000000000',
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get EIP-2612 domain separator
   */
  async getDomainSeparator(tokenAddress: string): Promise<string> {
    try {
      const domainSeparator = await this.client.getPublicClient().readContract({
        address: tokenAddress as `0x${string}`,
        abi: [{
          inputs: [],
          name: 'DOMAIN_SEPARATOR',
          outputs: [{ name: '', type: 'bytes32' }],
          stateMutability: 'view',
          type: 'function',
        }],
        functionName: 'DOMAIN_SEPARATOR',
      });
      return domainSeparator as string;
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        `Failed to get domain separator for token ${tokenAddress}`,
        { tokenAddress },
        undefined,
        error as Error
      );
    }
  }

  /**
   * Get EIP-2612 nonce for owner
   */
  async getNonce(tokenAddress: string, owner: string): Promise<bigint> {
    try {
      const nonce = await this.client.getPublicClient().readContract({
        address: tokenAddress as `0x${string}`,
        abi: [{
          inputs: [{ name: 'owner', type: 'address' }],
          name: 'nonces',
          outputs: [{ name: '', type: 'uint256' }],
          stateMutability: 'view',
          type: 'function',
        }],
        functionName: 'nonces',
        args: [owner as `0x${string}`],
      });
      return nonce as bigint;
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        `Failed to get nonce for owner ${owner} on token ${tokenAddress}`,
        { tokenAddress, owner },
        undefined,
        error as Error
      );
    }
  }

  /**
   * Get token name for permit domain
   */
  async getTokenName(tokenAddress: string): Promise<string> {
    try {
      const name = await this.client.getPublicClient().readContract({
        address: tokenAddress as `0x${string}`,
        abi: [{
          inputs: [],
          name: 'name',
          outputs: [{ name: '', type: 'string' }],
          stateMutability: 'view',
          type: 'function',
        }],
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
   * Get token version for permit domain
   */
  async getTokenVersion(tokenAddress: string): Promise<string> {
    try {
      // Try to get version, fallback to '1' if not available
      const version = await this.client.getPublicClient().readContract({
        address: tokenAddress as `0x${string}`,
        abi: [{
          inputs: [],
          name: 'version',
          outputs: [{ name: '', type: 'string' }],
          stateMutability: 'view',
          type: 'function',
        }],
        functionName: 'version',
      });
      return version as string;
    } catch {
      // Version function might not exist, use default
      return '1';
    }
  }

  /**
   * Create EIP-2612 permit data for signing
   */
  async createPermitData(
    tokenAddress: string,
    owner: string,
    spender: string,
    value: bigint,
    deadline: number
  ): Promise<{
    domain: PermitDomain;
    types: any;
    message: any;
  }> {
    const [name, version, nonce, chainId] = await Promise.all([
      this.getTokenName(tokenAddress),
      this.getTokenVersion(tokenAddress),
      this.getNonce(tokenAddress, owner),
      this.client.getChainInfo().then(info => info.chainId!),
    ]);

    const domain: PermitDomain = {
      name,
      version,
      chainId,
      verifyingContract: tokenAddress,
    };

    const types = {
      Permit: [
        { name: 'owner', type: 'address' },
        { name: 'spender', type: 'address' },
        { name: 'value', type: 'uint256' },
        { name: 'nonce', type: 'uint256' },
        { name: 'deadline', type: 'uint256' },
      ],
    };

    const message = {
      owner,
      spender,
      value: value.toString(),
      nonce: nonce.toString(),
      deadline,
    };

    return { domain, types, message };
  }

  /**
   * Execute EIP-2612 permit
   */
  async executePermit(
    tokenAddress: string,
    owner: string,
    spender: string,
    value: bigint,
    deadline: number,
    v: number,
    r: string,
    s: string
  ): Promise<string> {
    if (!this.client.hasWallet()) {
        throw new ChainError(
          ERROR_CODES.CHAIN_CONNECTION_FAILED,
          'Wallet not configured for write operations',
          { tokenAddress, owner, spender },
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
        abi: [{
          inputs: [
            { name: 'owner', type: 'address' },
            { name: 'spender', type: 'address' },
            { name: 'value', type: 'uint256' },
            { name: 'deadline', type: 'uint256' },
            { name: 'v', type: 'uint8' },
            { name: 'r', type: 'bytes32' },
            { name: 's', type: 'bytes32' },
          ],
          name: 'permit',
          outputs: [],
          stateMutability: 'nonpayable',
          type: 'function',
        }],
        functionName: 'permit',
        args: [
          owner as `0x${string}`,
          spender as `0x${string}`,
          value,
          BigInt(deadline),
          v,
          r as `0x${string}`,
          s as `0x${string}`,
        ],
      });
      return hash;
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_TRANSACTION_FAILED,
        `Failed to execute permit for ${tokenAddress}`,
        { tokenAddress, owner, spender, value: value.toString(), deadline },
        undefined,
        error as Error
      );
    }
  }

  /**
   * Execute EIP-3009 transferWithAuthorization
   */
  async executeTransferWithAuthorization(
    routerAddress: string,
    tokenAddress: string,
    from: string,
    to: string,
    value: bigint,
    validAfter: number,
    validBefore: number,
    nonce: string,
    v: number,
    r: string,
    s: string
  ): Promise<string> {
    if (!this.client.hasWallet()) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        'Wallet not configured for write operations',
        { routerAddress, tokenAddress, from, to },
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
        address: routerAddress as `0x${string}`,
        abi: [{
          inputs: [
            { name: 'token', type: 'address' },
            { name: 'from', type: 'address' },
            { name: 'to', type: 'address' },
            { name: 'value', type: 'uint256' },
            { name: 'validAfter', type: 'uint256' },
            { name: 'validBefore', type: 'uint256' },
            { name: 'nonce', type: 'bytes32' },
            { name: 'v', type: 'uint8' },
            { name: 'r', type: 'bytes32' },
            { name: 's', type: 'bytes32' },
          ],
          name: 'transferWithAuthorization',
          outputs: [],
          stateMutability: 'nonpayable',
          type: 'function',
        }],
        functionName: 'transferWithAuthorization',
        args: [
          tokenAddress as `0x${string}`,
          from as `0x${string}`,
          to as `0x${string}`,
          value,
          BigInt(validAfter),
          BigInt(validBefore),
          nonce as `0x${string}`,
          v,
          r as `0x${string}`,
          s as `0x${string}`,
        ],
      });
      return hash;
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_TRANSACTION_FAILED,
        `Failed to execute transferWithAuthorization for ${tokenAddress}`,
        { routerAddress, tokenAddress, from, to, value: value.toString() },
        undefined,
        error as Error
      );
    }
  }
}
