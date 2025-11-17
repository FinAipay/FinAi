/**
 * SPL Token Handler
 *
 * Provides functionality for interacting with SPL tokens on Solana.
 */

import {
  Connection,
  PublicKey,
  TransactionInstruction,
  SystemProgram,
  sendAndConfirmTransaction,
} from '@solana/web3.js';
import {
  getAssociatedTokenAddress,
  createAssociatedTokenAccountInstruction,
  createTransferInstruction,
  TOKEN_PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID,
  AccountLayout,
  AccountLayout as TokenAccountLayout,
} from '@solana/spl-token';
import { SVMClient } from './client';
import { ChainError, ERROR_CODES } from '@finai/core';

export class SPLHandler {
  constructor(private client: SVMClient) {}

  /**
   * Get token balance for an address
   */
  async getBalance(
    tokenAddress: string,
    address: string,
    tokenProgram: PublicKey = TOKEN_PROGRAM_ID
  ): Promise<bigint> {
    try {
      const connection = this.client.getConnection();
      const tokenPublicKey = new PublicKey(tokenAddress);
      const ownerPublicKey = new PublicKey(address);

      const associatedTokenAccount = await getAssociatedTokenAddress(
        tokenPublicKey,
        ownerPublicKey,
        false,
        tokenProgram
      );

      const accountInfo = await connection.getAccountInfo(associatedTokenAccount);
      if (!accountInfo) {
        return 0n; // Account doesn't exist
      }

      // Parse token account data
      const accountData = AccountLayout.decode(accountInfo.data);
      return accountData.amount;
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        `Failed to get SPL token balance for ${address}`,
        { tokenAddress, address },
        false,
        undefined,
        error as Error
      );
    }
  }

  /**
   * Create transfer instruction for SPL tokens
   */
  async createTransferInstruction(
    tokenAddress: string,
    from: string,
    to: string,
    amount: bigint,
    tokenProgram: PublicKey = TOKEN_PROGRAM_ID
  ): Promise<TransactionInstruction[]> {
    const connection = this.client.getConnection();
    const tokenPublicKey = new PublicKey(tokenAddress);
    const fromPublicKey = new PublicKey(from);
    const toPublicKey = new PublicKey(to);

    const instructions: TransactionInstruction[] = [];

    // Get source associated token account
    const sourceATA = await getAssociatedTokenAddress(
      tokenPublicKey,
      fromPublicKey,
      false,
      tokenProgram
    );

    // Get destination associated token account
    const destinationATA = await getAssociatedTokenAddress(
      tokenPublicKey,
      toPublicKey,
      false,
      tokenProgram
    );

    // Check if destination ATA exists
    const destinationAccountInfo = await connection.getAccountInfo(destinationATA);
    if (!destinationAccountInfo) {
      // Create destination ATA if it doesn't exist
      instructions.push(
        createAssociatedTokenAccountInstruction(
          fromPublicKey, // payer
          destinationATA,
          toPublicKey, // owner
          tokenPublicKey,
          tokenProgram
        )
      );
    }

    // Create transfer instruction
    instructions.push(
      createTransferInstruction(
        sourceATA,
        destinationATA,
        fromPublicKey,
        amount,
        [],
        tokenProgram
      )
    );

    return instructions;
  }

  /**
   * Transfer SPL tokens
   */
  async transfer(
    tokenAddress: string,
    to: string,
    amount: bigint,
    tokenProgram: PublicKey = TOKEN_PROGRAM_ID
  ): Promise<string> {
    if (!this.client.hasWallet()) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        'Wallet not configured for write operations',
        { tokenAddress, to, amount: amount.toString() },
        false
      );
    }

    try {
      const connection = this.client.getConnection();
      const wallet = this.client.getWallet()!;
      const from = wallet.publicKey.toBase58();

      // Create transfer instructions
      const instructions = await this.createTransferInstruction(
        tokenAddress,
        from,
        to,
        amount,
        tokenProgram
      );

      // Create transaction
      const { Transaction } = await import('@solana/web3.js');
      const transaction = new Transaction();

      // Add compute budget instructions
      const computeBudgetInstructions = this.client.createComputeBudgetInstruction();
      transaction.add(...computeBudgetInstructions);

      // Add transfer instructions
      transaction.add(...instructions);

      // Send transaction
      const signature = await sendAndConfirmTransaction(
        connection,
        transaction,
        [wallet],
        { commitment: 'confirmed' }
      );

      return signature;
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_TRANSACTION_FAILED,
        `Failed to transfer ${amount} SPL tokens to ${to}`,
        { tokenAddress, to, amount: amount.toString() },
        false,
        undefined,
        error as Error
      );
    }
  }

  /**
   * Get token account info
   */
  async getTokenAccountInfo(tokenAddress: string, address: string): Promise<any> {
    try {
      const connection = this.client.getConnection();
      const tokenPublicKey = new PublicKey(tokenAddress);
      const ownerPublicKey = new PublicKey(address);

      const associatedTokenAccount = await getAssociatedTokenAddress(
        tokenPublicKey,
        ownerPublicKey
      );

      const accountInfo = await connection.getAccountInfo(associatedTokenAccount);
      if (!accountInfo) {
        return null;
      }

      const tokenAccountInfo = TokenAccountLayout.decode(accountInfo.data);

      return {
        address: associatedTokenAccount.toBase58(),
        mint: new PublicKey(tokenAccountInfo.mint).toBase58(),
        owner: new PublicKey(tokenAccountInfo.owner).toBase58(),
        amount: tokenAccountInfo.amount.toString(),
        delegate: tokenAccountInfo.delegateOption ? new PublicKey(tokenAccountInfo.delegate).toBase58() : null,
        delegatedAmount: tokenAccountInfo.delegatedAmount.toString(),
        isInitialized: tokenAccountInfo.state === 1,
        isFrozen: tokenAccountInfo.state === 3,
        isNative: tokenAccountInfo.isNativeOption ? true : false,
        rentExemptReserve: tokenAccountInfo.isNative ? tokenAccountInfo.rentExemptReserve?.toString() : null,
        closeAuthority: tokenAccountInfo.closeAuthorityOption ? new PublicKey(tokenAccountInfo.closeAuthority).toBase58() : null,
      };
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        `Failed to get token account info for ${address}`,
        { tokenAddress, address },
        false,
        undefined,
        error as Error
      );
    }
  }

  /**
   * Create associated token account
   */
  async createAssociatedTokenAccount(
    tokenAddress: string,
    owner: string,
    tokenProgram: PublicKey = TOKEN_PROGRAM_ID
  ): Promise<string> {
    if (!this.client.hasWallet()) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        'Wallet not configured for write operations',
        { tokenAddress, owner },
        false
      );
    }

    try {
      const connection = this.client.getConnection();
      const wallet = this.client.getWallet()!;
      const tokenPublicKey = new PublicKey(tokenAddress);
      const ownerPublicKey = new PublicKey(owner);

      const associatedTokenAccount = await getAssociatedTokenAddress(
        tokenPublicKey,
        ownerPublicKey,
        false,
        tokenProgram
      );

      const instruction = createAssociatedTokenAccountInstruction(
        wallet.publicKey, // payer
        associatedTokenAccount,
        ownerPublicKey, // owner
        tokenPublicKey,
        tokenProgram
      );

      const { Transaction } = await import('@solana/web3.js');
      const transaction = new Transaction().add(instruction);

      const signature = await sendAndConfirmTransaction(
        connection,
        transaction,
        [wallet],
        { commitment: 'confirmed' }
      );

      return signature;
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_TRANSACTION_FAILED,
        `Failed to create associated token account for ${owner}`,
        { tokenAddress, owner },
        false,
        undefined,
        error as Error
      );
    }
  }
}
