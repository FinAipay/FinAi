/**
 * EVM Chain Client Implementation
 *
 * Provides a unified interface for interacting with EVM-compatible blockchains
 * using viem library.
 */

import { createPublicClient, createWalletClient, http, PublicClient, WalletClient, Chain, Account, Transport } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import {
  ChainClient,
  ChainInfo,
  TokenInfo,
  TransactionReceipt,
  Transaction,
  ChainProviderConfig,
  ChainType,
  Signer
} from '@finai/core';
import { ChainError, ERROR_CODES } from '@finai/core';

export class EVMClient implements ChainClient, Signer {
  private publicClient: PublicClient;
  private walletClient?: WalletClient<Transport, Chain, Account>;
  private chainInfo: ChainInfo;

  constructor(
    chainInfo: ChainInfo,
    providerConfig: ChainProviderConfig,
    privateKey?: `0x${string}`
  ) {
    this.chainInfo = chainInfo;

    // Create viem chain object
    const viemChain: Chain = {
      id: chainInfo.chainId!,
      name: chainInfo.name,
      nativeCurrency: chainInfo.nativeCurrency,
      rpcUrls: {
        default: { http: [providerConfig.rpcUrl] },
        public: { http: [providerConfig.rpcUrl] },
      },
      blockExplorers: chainInfo.blockExplorerUrl ? {
        default: { name: 'Explorer', url: chainInfo.blockExplorerUrl }
      } : undefined,
      testnet: chainInfo.testnet,
    };

    // Create public client for read operations
    this.publicClient = createPublicClient({
      chain: viemChain,
      transport: http(providerConfig.rpcUrl, {
        timeout: providerConfig.timeout,
      }),
    });

    // Create wallet client for write operations if private key is provided
    if (privateKey) {
      const account = privateKeyToAccount(privateKey);
      this.walletClient = createWalletClient({
        chain: viemChain,
        transport: http(providerConfig.rpcUrl, {
          timeout: providerConfig.timeout,
        }),
        account,
      });
    }
  }

  async getChainInfo(): Promise<ChainInfo> {
    return this.chainInfo;
  }

  async getBlockNumber(): Promise<number> {
    try {
      const blockNumber = await this.publicClient.getBlockNumber();
      return Number(blockNumber);
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        `Failed to get block number for chain ${this.chainInfo.id}`,
        { chainId: this.chainInfo.id },
        this.chainInfo.id,
        error as Error
      );
    }
  }

  async getBalance(address: string, token?: string): Promise<bigint> {
    try {
      if (token && token !== '0x0000000000000000000000000000000000000000') {
        // ERC20 token balance
        const balance = await this.publicClient.readContract({
          address: token as `0x${string}`,
          abi: [
            {
              inputs: [{ name: 'account', type: 'address' }],
              name: 'balanceOf',
              outputs: [{ name: '', type: 'uint256' }],
              stateMutability: 'view',
              type: 'function',
            },
          ],
          functionName: 'balanceOf',
          args: [address as `0x${string}`],
        });
        return balance as bigint;
      } else {
        // Native token balance
        const balance = await this.publicClient.getBalance({
          address: address as `0x${string}`,
        });
        return balance;
      }
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_INVALID_ADDRESS,
        `Failed to get balance for address ${address} on chain ${this.chainInfo.id}`,
        { chainId: this.chainInfo.id, address, token },
        this.chainInfo.id,
        error as Error
      );
    }
  }

  async estimateGas(tx: any): Promise<bigint> {
    try {
      const gasEstimate = await this.publicClient.estimateGas(tx);
      return gasEstimate;
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_GAS_TOO_LOW,
        `Failed to estimate gas for transaction on chain ${this.chainInfo.id}`,
        { chainId: this.chainInfo.id, tx },
        this.chainInfo.id,
        error as Error
      );
    }
  }

  async sendTransaction(tx: any): Promise<string> {
    if (!this.walletClient) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        'Wallet client not configured. Cannot send transactions.',
        { chainId: this.chainInfo.id },
        this.chainInfo.id
      );
    }

    try {
      const hash = await this.walletClient.sendTransaction(tx);
      return hash;
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_TRANSACTION_FAILED,
        `Failed to send transaction on chain ${this.chainInfo.id}`,
        { chainId: this.chainInfo.id, tx },
        this.chainInfo.id,
        error as Error
      );
    }
  }

  async waitForTransaction(hash: string, confirmations: number = 1): Promise<TransactionReceipt> {
    try {
      const receipt = await this.publicClient.waitForTransactionReceipt({
        hash: hash as `0x${string}`,
        confirmations,
      });

      return {
        transactionHash: receipt.transactionHash,
        blockNumber: receipt.blockNumber.toString(),
        blockHash: receipt.blockHash,
        status: receipt.status === 'success' ? 1 : 0,
        gasUsed: receipt.gasUsed.toString(),
        effectiveGasPrice: receipt.effectiveGasPrice?.toString(),
        logs: receipt.logs,
      };
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_TRANSACTION_NOT_FOUND,
        `Failed to wait for transaction ${hash} on chain ${this.chainInfo.id}`,
        { chainId: this.chainInfo.id, transactionHash: hash, confirmations },
        this.chainInfo.id,
        error as Error
      );
    }
  }

  async getTransaction(hash: string): Promise<Transaction | null> {
    try {
      const tx = await this.publicClient.getTransaction({
        hash: hash as `0x${string}`,
      });

      if (!tx) return null;

      return {
        hash: tx.hash,
        from: tx.from,
        to: tx.to || undefined,
        value: tx.value.toString(),
        data: tx.input,
        gasLimit: tx.gas?.toString(),
        gasPrice: tx.gasPrice?.toString(),
        maxFeePerGas: tx.maxFeePerGas?.toString(),
        maxPriorityFeePerGas: tx.maxPriorityFeePerGas?.toString(),
        nonce: tx.nonce,
      };
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_TRANSACTION_NOT_FOUND,
        `Failed to get transaction ${hash} on chain ${this.chainInfo.id}`,
        { chainId: this.chainInfo.id, transactionHash: hash },
        this.chainInfo.id,
        error as Error
      );
    }
  }

  isValidAddress(address: string): boolean {
    // Basic EVM address validation (0x + 40 hex chars)
    return /^0x[a-fA-F0-9]{40}$/.test(address);
  }

  /**
   * Get the underlying viem public client
   */
  getPublicClient(): PublicClient {
    return this.publicClient;
  }

  /**
   * Get the underlying viem wallet client (if available)
   */
  getWalletClient(): WalletClient<Transport, Chain, Account> | undefined {
    return this.walletClient;
  }

  /**
   * Check if the client has write capabilities
   */
  hasWallet(): boolean {
    return !!this.walletClient;
  }

  // Signer interface implementation
  async getAddress(): Promise<string> {
    if (!this.walletClient) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        'No wallet configured for signing operations',
        { chainId: this.chainInfo.id },
        this.chainInfo.id
      );
    }
    return this.walletClient.account.address;
  }

  async signMessage(message: string): Promise<string> {
    if (!this.walletClient) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        'No wallet configured for signing operations',
        { chainId: this.chainInfo.id },
        this.chainInfo.id
      );
    }
    return await this.walletClient.signMessage({ message });
  }

  async signTransaction(tx: any): Promise<any> {
    if (!this.walletClient) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        'No wallet configured for signing operations',
        { chainId: this.chainInfo.id },
        this.chainInfo.id
      );
    }
    return await this.walletClient.signTransaction(tx);
  }

  async signTypedData(domain: any, types: any, value: any): Promise<string> {
    if (!this.walletClient) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        'No wallet configured for signing operations',
        { chainId: this.chainInfo.id },
        this.chainInfo.id
      );
    }
    const primaryType = Object.keys(types).find(key => key !== 'EIP712Domain');
    return await this.walletClient.signTypedData({
      domain,
      types,
      primaryType,
      message: value
    });
  }
}
