/**
 * Exact Permit Payment Scheme for EVM Chains
 *
 * Implements the exact-permit payment scheme for EVM-compatible blockchains
 * using EIP-2612 or EIP-3009 permit standards.
 */

import {
  PaymentSchemeHandler,
  VerifyResult,
  SettleResult,
  CostEstimate,
  PaymentRequirements,
  ExactPermitEVMPayload,
  PaymentSchemeCapability,
  PaymentPayload
} from '@finai/core';
import { ChainClient, Signer } from '@finai/core';
import { EVMClient, ERCPermitHandler } from '@finai/chains';
import { ChainError, ERROR_CODES } from '@finai/core';

export class ExactPermitEVMScheme implements PaymentSchemeHandler {
  readonly scheme = 'exact-permit';
  readonly supportedChainTypes = ['evm'];
  readonly supportedNetworks = ['ethereum', 'bsc', 'polygon', 'arbitrum', 'base', 'optimism', 'base-sepolia', 'bsc-testnet', 'sepolia'];
  readonly supportedTokenStandards = ['erc20'];
  readonly capabilities: PaymentSchemeCapability[] = ['verification', 'settlement', 'permit', 'gasless'];

  /**
   * Create a permit payment payload for EVM chains (client-side)
   */
  async createPayload(
    requirements: PaymentRequirements,
    signer: Signer,
    options?: any
  ): Promise<PaymentPayload> {
    try {
      // Create EVM client for the required network
      const { createSigner } = await import('@finai/chains');
      const signerInstance = await createSigner(requirements.network, await signer.getAddress());
      const { EVMClient } = await import('@finai/chains');

      if (!(signerInstance instanceof EVMClient)) {
        throw new Error('Invalid signer type for EVM permit scheme');
      }

      const client = signerInstance;
      const permitHandler = new ERCPermitHandler(client);
      const owner = await signer.getAddress();
      const spender = options?.spender || requirements.payTo; // Facilitator or direct spender
      const amount = BigInt(requirements.maxAmountRequired);
      const deadline = Math.floor(Date.now() / 1000) + (requirements.maxTimeoutSeconds || 3600); // Default 1 hour

      // Create EIP-2612 permit
      const permit = {
        owner,
        spender,
        value: amount.toString(),
        deadline: deadline.toString(),
      };

      // Sign the permit using EIP-712
      const signature = await this.signPermit(signer, permit, requirements);

      // Split signature into v, r, s
      const { v, r, s } = this.splitSignature(signature);

      const permitWithSig = {
        ...permit,
        v,
        r,
        s,
      };

      // Check if we need EIP-3009 authorization as well
      const supportsEIP3009 = await permitHandler.supportsEIP3009(
        requirements.asset,
        requirements.extra?.routerAddress || ''
      );

      let authorization;
      let permitPayload: ExactPermitEVMPayload = {
        permit: permitWithSig,
      };

      if (supportsEIP3009 && requirements.extra?.routerAddress) {
        // Create EIP-3009 authorization for transferWithAuthorization
        const nonce = this.generateNonce();
        const validAfter = Math.floor(Date.now() / 1000) - 600; // 10 minutes ago
        const validBefore = Math.floor(Date.now() / 1000) + (requirements.maxTimeoutSeconds || 300);

        authorization = {
          from: owner,
          to: requirements.payTo,
          value: amount.toString(),
          validAfter: validAfter.toString(),
          validBefore: validBefore.toString(),
          nonce,
        };

        permitPayload.authorization = authorization;
      }

      return {
        x402Version: 1,
        scheme: 'exact-permit',
        network: requirements.network,
        payload: permitPayload,
      };
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_TRANSACTION_FAILED,
        'Failed to create EVM permit payment',
        { requirements },
        false,
        error as Error
      );
    }
  }

  private async signPermit(
    signer: Signer,
    permit: any,
    requirements: PaymentRequirements
  ): Promise<string> {
    // EIP-712 domain for EIP-2612
    const domain = {
      name: requirements.extra?.name || 'USD Coin',
      version: requirements.extra?.version || '2',
      chainId: this.getChainId(requirements.network),
      verifyingContract: requirements.asset,
    };

    // EIP-712 types for EIP-2612
    const types = {
      Permit: [
        { name: 'owner', type: 'address' },
        { name: 'spender', type: 'address' },
        { name: 'value', type: 'uint256' },
        { name: 'deadline', type: 'uint256' },
      ],
    };

    const message = {
      owner: permit.owner,
      spender: permit.spender,
      value: permit.value,
      deadline: permit.deadline,
    };

    return await signer.signTypedData(domain, types, message);
  }

  private splitSignature(signature: string): { v: number; r: string; s: string } {
    // Remove 0x prefix if present
    const sig = signature.startsWith('0x') ? signature.slice(2) : signature;

    // Signature is 65 bytes: r (32), s (32), v (1)
    const r = '0x' + sig.slice(0, 64);
    const s = '0x' + sig.slice(64, 128);
    const v = parseInt(sig.slice(128, 130), 16);

    return { v, r, s };
  }

  private generateNonce(): string {
    // Generate random 32-byte nonce
    const randomBytes = new Uint8Array(32);
    for (let i = 0; i < 32; i++) {
      randomBytes[i] = Math.floor(Math.random() * 256);
    }
    return '0x' + Array.from(randomBytes)
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }

  private getChainId(network: string): number {
    const chainIds: Record<string, number> = {
      'ethereum': 1,
      'sepolia': 11155111,
      'bsc': 56,
      'bsc-testnet': 97,
      'polygon': 137,
      'arbitrum': 42161,
      'base': 8453,
      'optimism': 10,
      'base-sepolia': 84532,
    };
    return chainIds[network] || 1;
  }

  /**
   * Verify an exact-permit payment for EVM chains
   */
  async verify(
    payload: any,
    requirements: PaymentRequirements,
    client: ChainClient,
    signer?: Signer
  ): Promise<VerifyResult> {
    try {
      if (!(client instanceof EVMClient)) {
        return {
          isValid: false,
          invalidReason: 'invalid_exact_permit_evm_payload_client_type'
        };
      }

      const permitPayload = payload as ExactPermitEVMPayload;

      // Check if token supports permit
      const permitHandler = new ERCPermitHandler(client);
      const supportsEIP2612 = await permitHandler.supportsEIP2612(requirements.asset);
      const supportsEIP3009 = await permitHandler.supportsEIP3009(
        requirements.asset,
        requirements.extra?.routerAddress || ''
      );

      if (!supportsEIP2612 && !supportsEIP3009) {
        return {
          isValid: false,
          invalidReason: 'invalid_scheme'
        };
      }

      // Validate permit data structure
      if (!permitPayload.permit) {
        return {
          isValid: false,
          invalidReason: 'invalid_exact_permit_evm_payload'
        };
      }

      const permit = permitPayload.permit;

      // Validate addresses
      if (!client.isValidAddress(permit.owner) || !client.isValidAddress(permit.spender)) {
        return {
          isValid: false,
          invalidReason: 'invalid_exact_permit_evm_payload'
        };
      }

      // Validate payment amount
      const requiredAmount = BigInt(requirements.maxAmountRequired);
      const permitAmount = BigInt(permit.value);

      if (permitAmount < requiredAmount) {
        return {
          isValid: false,
          invalidReason: 'invalid_exact_permit_evm_payload_amount'
        };
      }

      // Validate spender is the facilitator/server
      if (permit.spender.toLowerCase() !== requirements.payTo.toLowerCase()) {
        return {
          isValid: false,
          invalidReason: 'invalid_exact_permit_evm_payload_spender_mismatch'
        };
      }

      // Validate deadline
      const now = Math.floor(Date.now() / 1000);
      if (parseInt(permit.deadline) <= now) {
        return {
          isValid: false,
          invalidReason: 'invalid_exact_permit_evm_payload_deadline'
        };
      }

      // Verify EIP-712 signature for permit
      try {
        const domain = {
          name: requirements.extra?.name || 'USD Coin',
          version: requirements.extra?.version || '2',
          chainId: this.getChainId(requirements.network),
          verifyingContract: requirements.asset,
        };

        const types = {
          Permit: [
            { name: 'owner', type: 'address' },
            { name: 'spender', type: 'address' },
            { name: 'value', type: 'uint256' },
            { name: 'deadline', type: 'uint256' },
          ],
        };

        const message = {
          owner: permit.owner,
          spender: permit.spender,
          value: permit.value,
          deadline: permit.deadline,
        };

        // Reconstruct signature from v, r, s
        const signature = this.reconstructSignature(permit.v, permit.r, permit.s);

        // Use viem's verifyTypedData function
        const { verifyTypedData } = await import('viem');
        const recoveredAddress = await verifyTypedData({
          domain,
          types,
          message,
          signature: signature as `0x${string}`,
        });

        if (recoveredAddress.toLowerCase() !== permit.owner.toLowerCase()) {
          return {
            isValid: false,
            invalidReason: 'invalid_exact_permit_evm_payload_signature'
          };
        }
      } catch (error) {
        return {
          isValid: false,
          invalidReason: 'invalid_exact_permit_evm_payload_signature'
        };
      }

      // Check permit nonce to prevent replay attacks
      try {
        const currentNonce = await permitHandler.getPermitNonce(requirements.asset, permit.owner);
        const permitNonce = await permitHandler.getPermitNonceFromSignature(
          requirements.asset,
          permit.owner,
          permit.spender,
          permit.value,
          permit.deadline,
          permit.v,
          permit.r,
          permit.s
        );

        if (permitNonce !== currentNonce) {
          return {
            isValid: false,
            invalidReason: 'invalid_exact_permit_evm_payload_nonce'
          };
        }
      } catch (error) {
        // If nonce check fails, we can't verify the permit properly
        return {
          isValid: false,
          invalidReason: 'invalid_exact_permit_evm_payload_nonce'
        };
      }

      // Additional validation for EIP-3009
      if (supportsEIP3009 && permitPayload.authorization) {
        const auth = permitPayload.authorization;

        // Validate authorization structure
        if (!auth.from || !auth.to || !auth.value || !auth.validAfter || !auth.validBefore || !auth.nonce) {
          return {
            isValid: false,
            invalidReason: 'invalid_exact_evm_payload_authorization'
          };
        }

        // Validate authorization timestamps
        const validAfter = parseInt(auth.validAfter);
        const validBefore = parseInt(auth.validBefore);

        if (now < validAfter) {
          return {
            isValid: false,
            invalidReason: 'invalid_exact_evm_payload_authorization_valid_after'
          };
        }

        if (now > validBefore) {
          return {
            isValid: false,
            invalidReason: 'invalid_exact_evm_payload_authorization_valid_before'
          };
        }

        // Validate authorization matches permit
        if (auth.from.toLowerCase() !== permit.owner.toLowerCase() ||
            auth.to.toLowerCase() !== requirements.payTo.toLowerCase() ||
            auth.value !== permit.value) {
          return {
            isValid: false,
            invalidReason: 'invalid_exact_evm_payload_authorization'
          };
        }
      }

      // Check balance
      try {
        const balance = await client.getBalance(permit.owner, requirements.asset);
        if (balance < requiredAmount) {
          return {
            isValid: false,
            invalidReason: 'insufficient_funds'
          };
        }
      } catch (error) {
        return {
          isValid: false,
          invalidReason: 'insufficient_funds'
        };
      }

      return {
        isValid: true,
        payer: permit.owner
      };
    } catch (error) {
      console.error('EVM permit verification error:', error);
      return {
        isValid: false,
        invalidReason: 'unexpected_verify_error'
      };
    }
  }

  private reconstructSignature(v: number, r: string, s: string): string {
    // Convert v, r, s back to full signature
    const vHex = v.toString(16).padStart(2, '0');
    const rClean = r.startsWith('0x') ? r.slice(2) : r;
    const sClean = s.startsWith('0x') ? s.slice(2) : s;
    return '0x' + rClean + sClean + vHex;
  }

  /**
   * Settle an exact-permit payment for EVM chains
   */
  async settle(
    payload: any,
    requirements: PaymentRequirements,
    client: ChainClient,
    signer: Signer
  ): Promise<SettleResult> {
    try {
      if (!(client instanceof EVMClient)) {
        return {
          success: false,
          errorReason: 'invalid_exact_permit_evm_payload_client_type',
          transaction: '',
          network: requirements.network,
        };
      }

      if (!client.hasWallet()) {
        return {
          success: false,
          errorReason: 'wallet_not_configured',
          transaction: '',
          network: requirements.network,
        };
      }

      const permitPayload = payload as ExactPermitEVMPayload;
      const permitHandler = new ERCPermitHandler(client);
      const amount = BigInt(requirements.maxAmountRequired);
      const permit = permitPayload.permit;

      // Determine permit type and execution strategy
      const supportsEIP2612 = await permitHandler.supportsEIP2612(requirements.asset);
      const supportsEIP3009 = await permitHandler.supportsEIP3009(
        requirements.asset,
        requirements.extra?.routerAddress || ''
      );

      let txHash: string;

      if (supportsEIP3009 && requirements.extra?.routerAddress && permitPayload.authorization) {
        // Use EIP-3009 transferWithAuthorization (gasless for user)
        const auth = permitPayload.authorization;
        txHash = await permitHandler.executeTransferWithAuthorization(
          requirements.extra.routerAddress,
          requirements.asset,
          permit.owner,
          requirements.payTo,
          amount,
          auth.validAfter,
          auth.validBefore,
          auth.nonce,
          permit.v,
          permit.r,
          permit.s
        );
      } else if (supportsEIP2612) {
        // Use EIP-2612 permit + transferFrom (two-step process)
        // Step 1: Execute permit to approve spending
        await permitHandler.executePermit(
          requirements.asset,
          permit.owner,
          permit.spender,
          BigInt(permit.value),
          permit.deadline,
          permit.v,
          permit.r,
          permit.s
        );

        // Step 2: Transfer tokens from owner to payTo
        // Since permit was granted to spender (facilitator), facilitator can now transfer
        const walletClient = client.getWalletClient();
        if (!walletClient) {
          return {
            success: false,
            errorReason: 'wallet_not_configured',
            transaction: '',
            network: requirements.network,
          };
        }

        const erc20Abi = [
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

        const { writeContract } = await import('viem');

        txHash = await writeContract(walletClient, {
          address: requirements.asset as `0x${string}`,
          abi: erc20Abi,
          functionName: 'transferFrom',
          args: [
            permit.owner as `0x${string}`,
            requirements.payTo as `0x${string}`,
            amount,
          ],
        });
      } else {
        return {
          success: false,
          errorReason: 'invalid_scheme',
          transaction: '',
          network: requirements.network,
        };
      }

      // Wait for transaction confirmation
      try {
        const receipt = await client.waitForTransaction(txHash, requirements.extra?.confirmations || 1);
        if (receipt.status === 0) {
          return {
            success: false,
            errorReason: 'invalid_transaction_state',
            transaction: txHash,
            network: requirements.network,
          };
        }
      } catch (error) {
        console.error('Transaction confirmation failed:', error);
        return {
          success: false,
          errorReason: 'settle_exact_permit_evm_transaction_confirmation_timeout',
          transaction: txHash,
          network: requirements.network,
        };
      }

      return {
        success: true,
        transaction: txHash,
        network: requirements.network,
        payer: permit.owner,
      };
    } catch (error) {
      console.error('EVM permit settlement error:', error);

      // Map specific errors to x402 error codes
      let errorReason: string = 'unexpected_settle_error';
      if (error instanceof Error) {
        const message = error.message.toLowerCase();
        if (message.includes('insufficient funds') || message.includes('not enough')) {
          errorReason = 'insufficient_funds';
        } else if (message.includes('nonce') && message.includes('already used')) {
          errorReason = 'invalid_exact_permit_evm_payload_nonce';
        } else if (message.includes('signature')) {
          errorReason = 'invalid_exact_permit_evm_payload_signature';
        } else if (message.includes('deadline') && message.includes('expired')) {
          errorReason = 'invalid_exact_permit_evm_payload_deadline';
        } else if (message.includes('permit')) {
          errorReason = 'invalid_exact_permit_evm_payload';
        }
      }

      return {
        success: false,
        errorReason,
        transaction: '',
        network: requirements.network,
      };
    }
  }

  /**
   * Estimate cost for exact-permit payment on EVM
   */
  async estimateCost(
    payload: any,
    requirements: PaymentRequirements,
    client: ChainClient
  ): Promise<CostEstimate> {
    try {
      if (!(client instanceof EVMClient)) {
        throw new Error('Invalid client type');
      }

      const permitHandler = new ERCPermitHandler(client);
      const supportsEIP3009 = await permitHandler.supportsEIP3009(
        requirements.asset,
        requirements.extra?.routerAddress || ''
      );

      let gasLimit: bigint;

      if (supportsEIP3009) {
        // EIP-3009 transferWithAuthorization
        gasLimit = 120000n; // Approximate gas for permit + transfer
      } else {
        // EIP-2612 permit + transferFrom
        gasLimit = 150000n; // Higher gas for two transactions
      }

      // Get current gas price (simplified)
      const gasPrice = 20000000000n; // 20 gwei
      const totalCost = gasLimit * gasPrice;

      return {
        gasLimit: gasLimit.toString(),
        gasPrice: gasPrice.toString(),
        totalCost: totalCost.toString(),
        currency: 'wei',
        details: {
          permitType: supportsEIP3009 ? 'EIP3009' : 'EIP2612'
        }
      };
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        'Failed to estimate cost for exact-permit payment',
        { requirements },
        false,
        undefined,
        error as Error
      );
    }
  }

  /**
   * Validate payment requirements for exact-permit scheme
   */
  async validateRequirements(requirements: PaymentRequirements): Promise<VerifyResult> {
    if (requirements.scheme !== 'exact-permit') {
      return {
        isValid: false,
        invalidReason: 'wrong_scheme'
      };
    }

    if (!this.supportedNetworks.includes(requirements.network)) {
      return {
        isValid: false,
        invalidReason: 'unsupported_network'
      };
    }

    // Must be ERC20 token (permit doesn't apply to native tokens)
    if (requirements.asset === '0x0000000000000000000000000000000000000000') {
      return {
        isValid: false,
        invalidReason: 'native_token_not_supported'
      };
    }

    // Validate amount
    try {
      const amount = BigInt(requirements.maxAmountRequired);
      if (amount <= 0n) {
        return {
          isValid: false,
          invalidReason: 'invalid_amount'
        };
      }
    } catch {
      return {
        isValid: false,
        invalidReason: 'invalid_amount_format'
      };
    }

    return { isValid: true };
  }
}
