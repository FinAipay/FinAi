/**
 * Exact Payment Scheme for SVM (Solana Virtual Machine)
 *
 * Implements the exact payment scheme for Solana-compatible blockchains.
 */

import {
  PaymentSchemeHandler,
  VerifyResult,
  SettleResult,
  CostEstimate,
  PaymentRequirements,
  ExactEVMPayload, // Reusing for now, TODO: create SVM-specific payload type
  PaymentSchemeCapability,
  PaymentPayload
} from '@finai/core';
import { ChainClient, Signer } from '@finai/core';
import { SVMClient, SPLHandler } from '@finai/chains';
import { ChainError, ERROR_CODES } from '@finai/core';

export interface ExactSVMPayload {
  transaction: string; // Base64 encoded partially signed transaction
}

export interface SVMCreatePaymentOptions {
  feePayer?: string; // Facilitator address that will pay gas
}

export class ExactSVMScheme implements PaymentSchemeHandler {
  readonly scheme = 'exact';
  readonly supportedChainTypes = ['svm'];
  readonly supportedNetworks = ['solana', 'solana-devnet', 'solana-testnet', 'solana-mainnet-beta'];
  readonly supportedTokenStandards = ['native', 'spl'];
  readonly capabilities: PaymentSchemeCapability[] = ['verification', 'settlement'];

  /**
   * Create a payment payload for SVM chains (client-side)
   */
  async createPayload(
    requirements: PaymentRequirements,
    signer: Signer,
    options?: SVMCreatePaymentOptions
  ): Promise<PaymentPayload> {
    try {
      // Create SVM client for the required network
      const { createSigner } = await import('@finai/chains');
      const signerInstance = await createSigner(requirements.network, await signer.getAddress());
      const { SVMClient } = await import('@finai/chains');

      if (!(signerInstance instanceof SVMClient)) {
        throw new Error('Invalid signer type for SVM scheme');
      }

      const client = signerInstance;
      const amount = BigInt(requirements.maxAmountRequired);
      const feePayer = options?.feePayer || (await signer.getAddress());

      if (requirements.asset === '11111111111111111111111111111112') { // SOL
        // Create SOL transfer transaction
        const { SystemProgram, Transaction, PublicKey } = await import('@solana/web3.js');
        const svmClient = client;
        const connection = svmClient.getConnection();
        const wallet = svmClient.getWallet()!;

        const transaction = new Transaction();
        transaction.add(
          SystemProgram.transfer({
            fromPubkey: wallet.publicKey,
            toPubkey: new PublicKey(requirements.payTo),
            lamports: amount,
          })
        );

        // Add compute budget instructions
        transaction.add(...svmClient.createComputeBudgetInstruction());

        // Set fee payer
        transaction.feePayer = new PublicKey(feePayer);

        // Get recent blockhash
        const { blockhash } = await connection.getLatestBlockhash('confirmed');
        transaction.recentBlockhash = blockhash;

        // Client signs the transfer instruction only (partial signature)
        transaction.sign(wallet);

        // Encode transaction
        const serialized = transaction.serialize({ requireAllSignatures: false });
        const base64Transaction = Buffer.from(serialized).toString('base64');

        return {
          x402Version: 1,
          scheme: 'exact',
          network: requirements.network,
          payload: {
            transaction: base64Transaction,
          },
        };
      } else {
        // SPL token transfer
        const { PublicKey, Transaction } = await import('@solana/web3.js');
        const svmClient = client;
        const connection = svmClient.getConnection();
        const wallet = svmClient.getWallet()!;

        // For SPL tokens, we need to create the transfer instruction
        // This is a simplified version - in production, you'd want more robust ATA handling
        const mint = new PublicKey(requirements.asset);
        const fromAta = await this.findAssociatedTokenAddress(wallet.publicKey, mint);
        const toAta = await this.findAssociatedTokenAddress(new PublicKey(requirements.payTo), mint);

        const { getTransferInstruction } = await import('@solana/spl-token');
        const transferIx = getTransferInstruction(
          fromAta,
          toAta,
          wallet.publicKey,
          amount
        );

        const transaction = new Transaction();
        transaction.add(transferIx);
        transaction.add(...svmClient.createComputeBudgetInstruction());
        transaction.feePayer = new PublicKey(feePayer);

        // Get recent blockhash
        const { blockhash } = await connection.getLatestBlockhash('confirmed');
        transaction.recentBlockhash = blockhash;

        // Client signs the transfer instruction only
        transaction.sign(wallet);

        // Encode transaction
        const serialized = transaction.serialize({ requireAllSignatures: false });
        const base64Transaction = Buffer.from(serialized).toString('base64');

        return {
          x402Version: 1,
          scheme: 'exact',
          network: requirements.network,
          payload: {
            transaction: base64Transaction,
          },
        };
      }
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_TRANSACTION_FAILED,
        'Failed to create SVM payment',
        { requirements, options },
        false,
        error as Error
      );
    }
  }

  private async findAssociatedTokenAddress(owner: any, mint: any): Promise<any> {
    const { getAssociatedTokenAddress } = await import('@solana/spl-token');
    return await getAssociatedTokenAddress(mint, owner);
  }

  /**
   * Verify an exact payment for SVM chains
   */
  async verify(
    payload: any,
    requirements: PaymentRequirements,
    client: ChainClient,
    _signer?: Signer
  ): Promise<VerifyResult> {
    try {
      if (!(client instanceof SVMClient)) {
        return {
          isValid: false,
          invalidReason: 'invalid_client_type'
        };
      }

      // Parse the SVM payload
      const svmPayload = payload as ExactSVMPayload;

      // Decode the transaction
      const { Transaction, PublicKey, SystemProgram } = await import('@solana/web3.js');
      const transactionBuffer = Buffer.from(svmPayload.transaction, 'base64');
      const transaction = Transaction.from(transactionBuffer);

      // Basic validation
      if (!transaction.instructions.length) {
        return {
          isValid: false,
          invalidReason: 'invalid_exact_svm_payload_transaction_instructions'
        };
      }

      // Check fee payer if specified
      const expectedFeePayer = requirements.extra?.feePayer;
      if (expectedFeePayer && transaction.feePayer?.toBase58() !== expectedFeePayer) {
        return {
          isValid: false,
          invalidReason: 'invalid_fee_payer'
        };
      }

      // Check that transaction has partial signature (client signed)
      const hasPartialSignature = transaction.signatures.some(sig => sig.signature !== null);
      if (!hasPartialSignature) {
        return {
          isValid: false,
          invalidReason: 'invalid_exact_svm_payload_transaction'
        };
      }

      // For SOL transfers
      if (requirements.asset === '11111111111111111111111111111112') {
        // Validate SOL transfer instruction
        const transferIx = transaction.instructions[0];
        if (!transferIx) {
          return {
            isValid: false,
            invalidReason: 'invalid_exact_svm_payload_transaction_instructions'
          };
        }

        // Validate it's a SystemProgram transfer
        if (!transferIx.programId.equals(SystemProgram.programId)) {
          return {
            isValid: false,
            invalidReason: 'invalid_exact_svm_payload_transaction_not_a_transfer_instruction'
          };
        }

        // Extract transfer details from instruction data
        try {
          const lamports = this.extractLamportsFromSOLTransfer(transferIx);
          if (lamports !== BigInt(requirements.maxAmountRequired)) {
            return {
              isValid: false,
              invalidReason: 'invalid_exact_svm_payload_transaction_amount_mismatch'
            };
          }

          // Validate recipient
          const recipient = this.extractRecipientFromSOLTransfer(transferIx, transaction);
          if (recipient !== requirements.payTo) {
            return {
              isValid: false,
              invalidReason: 'invalid_exact_svm_payload_transaction_transfer_to_incorrect_ata'
            };
          }
        } catch (error) {
          return {
            isValid: false,
            invalidReason: 'invalid_exact_svm_payload_transaction'
          };
        }
      } else {
        // For SPL tokens
        const { TOKEN_PROGRAM_ID } = await import('@solana/spl-token');

        // Find the SPL token transfer instruction
        const transferIx = transaction.instructions.find(ix =>
          ix.programId.equals(TOKEN_PROGRAM_ID) &&
          ix.data.length >= 9 &&
          ix.data[0] === 12 // Transfer instruction discriminator
        );

        if (!transferIx) {
          return {
            isValid: false,
            invalidReason: 'invalid_exact_svm_payload_transaction_instruction_not_spl_token_transfer_checked'
          };
        }

        // Validate transfer amount
        try {
          const amount = transferIx.data.readBigUInt64LE(1);
          if (amount !== BigInt(requirements.maxAmountRequired)) {
            return {
              isValid: false,
              invalidReason: 'invalid_exact_svm_payload_transaction_amount_mismatch'
            };
          }

          // Validate recipient ATA
          if (transferIx.accounts.length >= 3) {
            const recipientAta = transaction.accountKeys[transferIx.accounts[2]];
            const expectedAta = await this.findAssociatedTokenAddress(
              new PublicKey(requirements.payTo),
              new PublicKey(requirements.asset)
            );

            if (!recipientAta.equals(expectedAta)) {
              return {
                isValid: false,
                invalidReason: 'invalid_exact_svm_payload_transaction_transfer_to_incorrect_ata'
              };
            }
          }
        } catch (error) {
          return {
            isValid: false,
            invalidReason: 'invalid_exact_svm_payload_transaction'
          };
        }
      }

      // Check compute budget instructions
      let hasComputeLimit = false;
      let hasComputePrice = false;

      for (const ix of transaction.instructions) {
        if (ix.programId.equals(new PublicKey('ComputeBudget111111111111111111111111111111'))) {
          const discriminator = ix.data[0];
          if (discriminator === 2) hasComputeLimit = true;
          if (discriminator === 3) hasComputePrice = true;
        }
      }

      if (!hasComputeLimit) {
        return {
          isValid: false,
          invalidReason: 'invalid_exact_svm_payload_transaction_instructions_compute_limit_instruction'
        };
      }

      if (!hasComputePrice) {
        return {
          isValid: false,
          invalidReason: 'invalid_exact_svm_payload_transaction_instructions_compute_price_instruction'
        };
      }

      // Validate compute price is reasonable (not too high)
      const maxComputePrice = 1000000n; // Max 0.001 SOL per compute unit
      for (const ix of transaction.instructions) {
        if (ix.programId.equals(new PublicKey('ComputeBudget111111111111111111111111111111')) &&
            ix.data[0] === 3) {
          const computePrice = ix.data.readBigUInt64LE(1);
          if (computePrice > maxComputePrice) {
            return {
              isValid: false,
              invalidReason: 'invalid_exact_svm_payload_transaction_instructions_compute_price_instruction_too_high'
            };
          }
        }
      }

      // Check that facilitator (fee payer) is not transferring funds
      const feePayer = transaction.feePayer;
      if (feePayer) {
        for (const ix of transaction.instructions) {
          if (ix.programId.equals(SystemProgram.programId)) {
            // Check SOL transfer
            if (ix.accounts.length >= 1) {
              const senderIndex = ix.accounts[0];
              const sender = transaction.accountKeys[senderIndex];
              if (sender.equals(feePayer)) {
                return {
                  isValid: false,
                  invalidReason: 'invalid_exact_svm_payload_transaction_fee_payer_transferring_funds'
                };
              }
            }
          }
        }
      }

      // Simulate transaction to check validity
      try {
        const svmClient = client as SVMClient;
        const connection = svmClient.getConnection();
        await connection.simulateTransaction(transaction, {
          commitment: 'confirmed',
          sigVerify: false, // We already checked signatures
        });
      } catch (error) {
        return {
          isValid: false,
          invalidReason: 'invalid_exact_svm_payload_transaction_simulation_failed'
        };
      }

      return {
        isValid: true
      };
    } catch (error) {
      console.error('SVM exact verification error:', error);
      return {
        isValid: false,
        invalidReason: 'unexpected_verify_error',
      };
    }
  }

  private extractLamportsFromSOLTransfer(instruction: any): bigint {
    // Simplified extraction - in production use proper instruction decoding
    try {
      const data = instruction.data;
      // SOL transfer instruction data format: [2, lamports (8 bytes)]
      if (data.length >= 10) {
        return data.readBigUInt64LE(2);
      }
    } catch {
      // Fallback
    }
    return 0n;
  }

  private extractRecipientFromSOLTransfer(instruction: any, transaction: any): string {
    // Simplified extraction - in production use proper account decoding
    try {
      if (instruction.accounts && instruction.accounts.length >= 2) {
        const recipientIndex = instruction.accounts[1];
        return transaction.accountKeys[recipientIndex].toBase58();
      }
    } catch {
      // Fallback
    }
    return '';
  }

  /**
   * Settle an exact payment for SVM chains (Facilitator side)
   */
  async settle(
    payload: any,
    requirements: PaymentRequirements,
    client: ChainClient,
    facilitatorSigner?: Signer
  ): Promise<SettleResult> {
    try {
      if (!(client instanceof SVMClient)) {
        return {
          success: false,
          errorReason: 'invalid_client_type',
          transaction: '',
          network: requirements.network
        };
      }

      if (!client.hasWallet()) {
        return {
          success: false,
          errorReason: 'wallet_not_configured',
          transaction: '',
          network: requirements.network
        };
      }

      // Parse the SVM payload (partially signed transaction from client)
      const svmPayload = payload as ExactSVMPayload;

      // Decode the partially signed transaction
      const { Transaction, PublicKey } = await import('@solana/web3.js');
      const transactionBuffer = Buffer.from(svmPayload.transaction, 'base64');
      const transaction = Transaction.from(transactionBuffer);

      const svmClient = client as SVMClient;
      const connection = svmClient.getConnection();
      const facilitatorWallet = svmClient.getWallet()!;

      // Verify fee payer configuration
      const expectedFeePayer = requirements.extra?.feePayer;
      if (expectedFeePayer) {
        // Verify the fee payer matches
        if (transaction.feePayer?.toBase58() !== expectedFeePayer) {
          return {
            success: false,
            errorReason: 'invalid_fee_payer',
            transaction: '',
            network: requirements.network
          };
        }

        // Verify facilitator is the configured fee payer
        if (!transaction.feePayer.equals(facilitatorWallet.publicKey)) {
          return {
            success: false,
            errorReason: 'invalid_fee_payer',
            transaction: '',
            network: requirements.network
          };
        }
      }

      // Facilitator signs the transaction as fee payer
      transaction.sign(facilitatorWallet);

      // Verify all required signatures are present
      const missingSignatures = transaction.signatures.filter(sig => !sig.signature);
      if (missingSignatures.length > 0) {
        return {
          success: false,
          errorReason: 'invalid_exact_svm_payload_transaction',
          transaction: '',
          network: requirements.network
        };
      }

      // Final verification before sending
      try {
        await connection.simulateTransaction(transaction, {
          commitment: 'confirmed',
          sigVerify: true,
        });
      } catch (error) {
        console.error('Transaction simulation failed:', error);
        return {
          success: false,
          errorReason: 'invalid_exact_svm_payload_transaction_simulation_failed',
          transaction: '',
          network: requirements.network
        };
      }

      // Send the fully signed transaction
      const signature = await connection.sendRawTransaction(
        transaction.serialize(),
        {
          skipPreflight: false,
          preflightCommitment: 'confirmed',
          maxRetries: 3,
        }
      );

      // Wait for confirmation
      try {
        const confirmation = await connection.confirmTransaction({
          signature,
          commitment: 'confirmed',
          blockhash: transaction.recentBlockhash!,
          lastValidBlockHeight: await this.getLastValidBlockHeight(connection, transaction),
        });

        if (confirmation.value.err) {
          return {
            success: false,
            errorReason: 'invalid_transaction_state',
            transaction: signature,
            network: requirements.network
          };
        }
      } catch (error) {
        console.error('Transaction confirmation failed:', error);
        return {
          success: false,
          errorReason: 'settle_exact_svm_transaction_confirmation_timed_out',
          transaction: signature,
          network: requirements.network
        };
      }

      // Extract payer from transaction (the token sender)
      const payer = this.extractPayerFromTransaction(transaction);

      return {
        success: true,
        transaction: txHash,
        network: requirements.network,
        payer: payer,
      };
    } catch (error) {
      console.error('SVM settlement error:', error);

      // Map specific errors to x402 error codes
      let errorReason: string = 'unexpected_settle_error';
      if (error instanceof Error) {
        const message = error.message.toLowerCase();
        if (message.includes('block height exceeded')) {
          errorReason = 'settle_exact_svm_block_height_exceeded';
        } else if (message.includes('insufficient funds')) {
          errorReason = 'insufficient_funds';
        } else if (message.includes('signature')) {
          errorReason = 'invalid_exact_svm_payload_transaction';
        }
      }

      return {
        success: false,
        errorReason,
        transaction: '',
        network: requirements.network
      };
    }
  }

  private extractPayerFromTransaction(transaction: any): string {
    // Extract the token sender from the first instruction
    try {
      const firstIx = transaction.instructions[0];
      if (firstIx && firstIx.accounts && firstIx.accounts.length > 0) {
        const senderIndex = firstIx.accounts[0];
        return transaction.accountKeys[senderIndex].toBase58();
      }
    } catch {
      // Fallback
    }
    return '';
  }

  private async getLastValidBlockHeight(connection: any, transaction: any): Promise<number> {
    try {
      const { lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');
      return lastValidBlockHeight;
    } catch {
      // Fallback: estimate based on current slot + some buffer
      const currentSlot = await connection.getSlot('confirmed');
      return currentSlot + 150; // ~1 minute buffer
    }
  }

  /**
   * Estimate cost for exact payment on SVM
   */
  async estimateCost(
    payload: any,
    requirements: PaymentRequirements,
    client: ChainClient
  ): Promise<CostEstimate> {
    try {
      if (!(client instanceof SVMClient)) {
        throw new Error('Invalid client type');
      }

      // Estimate compute units for transfer
      let computeUnits: bigint;

      if (requirements.asset === '11111111111111111111111111111112') {
        // SOL transfer
        computeUnits = 5000n; // Approximate SOL transfer cost
      } else {
        // SPL token transfer
        computeUnits = 65000n; // Approximate SPL transfer cost
      }

      // Current priority fee (micro lamports per compute unit)
      const priorityFee = 20000n; // 0.00002 SOL per compute unit

      const totalCost = computeUnits * priorityFee;

      return {
        gasLimit: computeUnits.toString(),
        gasPrice: priorityFee.toString(),
        totalCost: totalCost.toString(),
        currency: 'micro-lamports',
      };
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        'Failed to estimate cost for exact SVM payment',
        { metadata: { requirements, payload } },
        undefined,
        error as Error
      );
    }
  }

  /**
   * Validate payment requirements for exact SVM scheme
   */
  validateRequirements(requirements: PaymentRequirements): Promise<VerifyResult> {
    // Validate that the requirements are suitable for exact scheme
    if (requirements.scheme !== 'exact') {
      return Promise.resolve({
        isValid: false,
        invalidReason: 'wrong_scheme'
      });
    }

    // Validate network support
    if (!this.supportedNetworks.includes(requirements.network)) {
      return Promise.resolve({
        isValid: false,
        invalidReason: 'unsupported_network'
      });
    }

    // Validate amount is reasonable
    try {
      const amount = BigInt(requirements.maxAmountRequired);
      if (amount <= 0n) {
        return Promise.resolve({
          isValid: false,
          invalidReason: 'invalid_amount'
        });
      }
    } catch {
      return Promise.resolve({
        isValid: false,
        invalidReason: 'invalid_amount_format'
      });
    }

    return Promise.resolve({ isValid: true });
  }
}
