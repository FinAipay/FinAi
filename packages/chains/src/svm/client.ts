/**
 * SVM (Solana Virtual Machine) Chain Client Implementation
 *
 * Provides a unified interface for interacting with Solana blockchain
 * using @solana/kit library.
 */

import {
  Connection,
  Keypair,
  PublicKey,
  Transaction as SolanaTransaction,
  sendAndConfirmTransaction,
  SystemProgram,
  TransactionInstruction,
  ComputeBudgetProgram,
  LAMPORTS_PER_SOL,
} from '@solana/web3.js';
import { getAssociatedTokenAddress, createAssociatedTokenAccountInstruction } from '@solana/spl-token';
import {
  ChainClient,
  ChainInfo,
  TransactionReceipt,
  Transaction,
  ChainProviderConfig,
  Signer,
} from '@finai/core';
import { ChainError, ERROR_CODES } from '@finai/core';

export class SVMClient implements ChainClient, Signer {
  private connection: Connection;
  private wallet?: Keypair;
  private chainInfo: ChainInfo;

  constructor(
    chainInfo: ChainInfo,
    providerConfig: ChainProviderConfig,
    privateKey?: string
  ) {
    this.chainInfo = chainInfo;

    // Create Solana connection
    this.connection = new Connection(providerConfig.rpcUrl, {
      commitment: 'confirmed',
      confirmTransactionInitialTimeout: providerConfig.timeout,
    });

    // Create wallet if private key is provided
    if (privateKey) {
      try {
        // Try to decode as base58 first (most common format)
        const { decode } = require('bs58');
        const secretKey = decode(privateKey);
        this.wallet = Keypair.fromSecretKey(secretKey);
      } catch {
        // Fall back to hex format
        this.wallet = Keypair.fromSecretKey(Buffer.from(privateKey, 'hex'));
      }
    }
  }

  async getChainInfo(): Promise<ChainInfo> {
    return this.chainInfo;
  }

  async getBlockNumber(): Promise<number> {
    try {
      const slot = await this.connection.getSlot();
      return slot;
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        `Failed to get slot number for chain ${this.chainInfo.id}`,
        { chainId: this.chainInfo.id },
        false,
        undefined,
        error as Error
      );
    }
  }

  async getBalance(address: string, token?: string): Promise<bigint> {
    try {
      const publicKey = new PublicKey(address);

      if (token && token !== '11111111111111111111111111111112') {
        // SPL token balance
        const tokenPublicKey = new PublicKey(token);
        const associatedTokenAccount = await getAssociatedTokenAddress(
          tokenPublicKey,
          publicKey
        );

        try {
          const accountInfo = await this.connection.getAccountInfo(associatedTokenAccount);
          if (!accountInfo) {
            return 0n; // Account doesn't exist
          }

          // Parse token account data (simplified)
          // In production, you'd want to use @solana/spl-token's AccountLayout
          const data = accountInfo.data;
          const amount = data.readBigUInt64LE(64); // Simplified parsing
          return amount;
        } catch {
          return 0n; // Account doesn't exist or error
        }
      } else {
        // SOL balance
        const balance = await this.connection.getBalance(publicKey);
        return BigInt(balance);
      }
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_INVALID_ADDRESS,
        `Failed to get balance for address ${address} on chain ${this.chainInfo.id}`,
        { chainId: this.chainInfo.id, address, token },
        false,
        undefined,
        error as Error
      );
    }
  }

  async estimateGas(tx: any): Promise<bigint> {
    // Solana has fixed transaction fees, but we can estimate compute units
    try {
      const transaction = tx as SolanaTransaction;
      const simulation = await this.connection.simulateTransaction(transaction);

      if (simulation.value.err) {
        throw new Error(`Transaction simulation failed: ${simulation.value.err}`);
      }

      // Return estimated compute units as "gas"
      // In Solana, 200_000 compute units is typical
      return BigInt(200_000);
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_GAS_TOO_LOW,
        `Failed to estimate compute units for transaction on chain ${this.chainInfo.id}`,
        { chainId: this.chainInfo.id },
        false,
        undefined,
        error as Error
      );
    }
  }

  async sendTransaction(tx: any): Promise<string> {
    if (!this.wallet) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        'Wallet not configured. Cannot send transactions.',
        { chainId: this.chainInfo.id },
        false
      );
    }

    try {
      const transaction = tx as SolanaTransaction;
      const signature = await sendAndConfirmTransaction(
        this.connection,
        transaction,
        [this.wallet],
        {
          commitment: 'confirmed',
          skipPreflight: false,
        }
      );
      return signature;
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_TRANSACTION_FAILED,
        `Failed to send transaction on chain ${this.chainInfo.id}`,
        { chainId: this.chainInfo.id },
        false,
        undefined,
        error as Error
      );
    }
  }

  async waitForTransaction(hash: string, confirmations: number = 1): Promise<TransactionReceipt> {
    try {
      // Wait for confirmation
      const confirmation = await this.connection.confirmTransaction({
        signature: hash,
        commitment: 'confirmed',
      });

      if (confirmation.value.err) {
        throw new Error(`Transaction failed: ${confirmation.value.err}`);
      }

      // Get transaction details
      const txInfo = await this.connection.getTransaction(hash, {
        commitment: 'confirmed',
      });

      if (!txInfo) {
        throw new Error('Transaction not found');
      }

      return {
        transactionHash: hash,
        blockNumber: txInfo.slot.toString(),
        blockHash: txInfo.transaction.message.recentBlockhash,
        status: confirmation.value.err ? 0 : 1,
        gasUsed: txInfo.meta?.computeUnitsConsumed?.toString() || '0',
        logs: txInfo.meta?.logMessages || [],
      };
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_TRANSACTION_NOT_FOUND,
        `Failed to wait for transaction ${hash} on chain ${this.chainInfo.id}`,
        { chainId: this.chainInfo.id, transactionHash: hash },
        false,
        undefined,
        error as Error
      );
    }
  }

  async getTransaction(hash: string): Promise<Transaction | null> {
    try {
      const txInfo = await this.connection.getTransaction(hash, {
        commitment: 'confirmed',
      });

      if (!txInfo) return null;

      // Extract basic transaction info
      const message = txInfo.transaction.message;
      const instructions = message.instructions;

      // Simplified transaction parsing
      // In production, you'd want more sophisticated parsing
      let to: string | undefined;
      let value = '0';

      // Check if it's a system transfer
      if (instructions.length === 1) {
        const ix = instructions[0];
        if (ix.programId.equals(SystemProgram.programId)) {
          // System program instruction
          const data = ix.data;
          if (data.length >= 12) {
            // Transfer instruction
            const lamports = data.readBigUInt64LE(4);
            value = lamports.toString();
            if (ix.keys.length > 1) {
              to = ix.keys[1].pubkey.toBase58();
            }
          }
        }
      }

      return {
        hash,
        from: message.accountKeys[0].toBase58(),
        to,
        value,
        data: instructions[0]?.data?.toString('hex'),
      };
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_TRANSACTION_NOT_FOUND,
        `Failed to get transaction ${hash} on chain ${this.chainInfo.id}`,
        { chainId: this.chainInfo.id, transactionHash: hash },
        false,
        undefined,
        error as Error
      );
    }
  }

  isValidAddress(address: string): boolean {
    try {
      new PublicKey(address);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Get the underlying Solana connection
   */
  getConnection(): Connection {
    return this.connection;
  }

  /**
   * Get the wallet keypair (if available)
   */
  getWallet(): Keypair | undefined {
    return this.wallet;
  }

  /**
   * Check if the client has write capabilities
   */
  hasWallet(): boolean {
    return !!this.wallet;
  }

  // Signer interface implementation
  async getAddress(): Promise<string> {
    if (!this.wallet) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        'No wallet configured for signing operations',
        { chainId: this.chainInfo.id },
        false,
        undefined,
        undefined
      );
    }
    return this.wallet.publicKey.toBase58();
  }

  async signMessage(message: string): Promise<string> {
    if (!this.wallet) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        'No wallet configured for signing operations',
        { chainId: this.chainInfo.id },
        false,
        undefined,
        undefined
      );
    }

    const { signMessage } = await import('@solana/web3.js');
    const messageBytes = new TextEncoder().encode(message);
    const signature = signMessage(messageBytes, this.wallet);
    return Buffer.from(signature).toString('base64');
  }

  async signTransaction(tx: any): Promise<any> {
    if (!this.wallet) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        'No wallet configured for signing operations',
        { chainId: this.chainInfo.id },
        false,
        undefined,
        undefined
      );
    }

    if (!(tx instanceof SolanaTransaction)) {
      throw new ChainError(
        ERROR_CODES.CHAIN_INVALID_TRANSACTION,
        'Invalid transaction format for SVM',
        { chainId: this.chainInfo.id },
        false,
        undefined,
        undefined
      );
    }

    tx.sign(this.wallet);
    return tx;
  }

  async signTypedData(domain: any, types: any, value: any): Promise<string> {
    if (!this.wallet) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        'No wallet configured for signing operations',
        { chainId: this.chainInfo.id },
        false,
        undefined,
        undefined
      );
    }

    // For Solana, we don't have EIP-712 style typed data signing
    // We'll sign the JSON string representation instead
    const dataString = JSON.stringify({ domain, types, message: value });
    return this.signMessage(dataString);
  }

  /**
   * Create a SOL transfer instruction
   */
  createSOLTransferInstruction(from: string, to: string, amount: bigint): TransactionInstruction {
    return SystemProgram.transfer({
      fromPubkey: new PublicKey(from),
      toPubkey: new PublicKey(to),
      lamports: amount,
    });
  }

  /**
   * Create an associated token account instruction
   */
  async createAssociatedTokenAccountInstruction(
    tokenAddress: string,
    owner: string,
    payer: string
  ): Promise<TransactionInstruction> {
    const tokenPublicKey = new PublicKey(tokenAddress);
    const ownerPublicKey = new PublicKey(owner);
    const payerPublicKey = new PublicKey(payer);

    const associatedTokenAccount = await getAssociatedTokenAddress(
      tokenPublicKey,
      ownerPublicKey
    );

    return createAssociatedTokenAccountInstruction(
      payerPublicKey,
      associatedTokenAccount,
      ownerPublicKey,
      tokenPublicKey
    );
  }

  /**
   * Create a compute budget instruction
   */
  createComputeBudgetInstruction(
    computeUnits: number = 200_000,
    priorityFee?: number
  ): TransactionInstruction[] {
    const instructions: TransactionInstruction[] = [];

    // Set compute unit limit
    instructions.push(
      ComputeBudgetProgram.setComputeUnitLimit({
        units: computeUnits,
      })
    );

    // Set priority fee if specified
    if (priorityFee) {
      instructions.push(
        ComputeBudgetProgram.setComputeUnitPrice({
          microLamports: priorityFee,
        })
      );
    }

    return instructions;
  }
}
