/**
 * Exact Payment Scheme for EVM Chains
 *
 * Implements the exact payment scheme for EVM-compatible blockchains.
 */

import {
  PaymentSchemeHandler,
  VerifyResult,
  SettleResult,
  CostEstimate,
  PaymentRequirements,
  ExactEVMPayload,
  PaymentSchemeCapability,
  PaymentPayload
} from '@finai/core';
import { ChainClient, Signer } from '@finai/core';
import { EVMClient, ERC20Handler } from '@finai/chains';
import { ChainError, ERROR_CODES } from '@finai/core';
import { verifyTypedData, getAddress, parseErc6492Signature } from 'viem';
import { verifyTypedData as verifyTypedDataEthers } from 'ethers';

const TOKEN_VERSION_ABI = [
  {
    inputs: [],
    name: 'version',
    outputs: [{ name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const;

const USDC_CHAIN_METADATA: Record<number, { usdcName: string; version?: string }> = {
  1: { usdcName: 'USD Coin', version: '2' },
  56: { usdcName: 'USD Coin', version: '2' },
  97: { usdcName: 'USDC', version: '2' },
  137: { usdcName: 'USD Coin', version: '2' },
  42161: { usdcName: 'USD Coin', version: '2' },
  8453: { usdcName: 'USD Coin', version: '2' },
  84532: { usdcName: 'USD Coin', version: '2' },
  10: { usdcName: 'USD Coin', version: '2' },
  11155111: { usdcName: 'USD Coin', version: '2' },
};

export class ExactEVMScheme implements PaymentSchemeHandler {
  readonly scheme = 'exact';
  readonly supportedChainTypes = ['evm'];
  readonly supportedNetworks = ['ethereum', 'bsc', 'polygon', 'arbitrum', 'base', 'optimism', 'base-sepolia', 'bsc-testnet', 'sepolia'];
  readonly supportedTokenStandards = ['native', 'erc20'];
  readonly capabilities: PaymentSchemeCapability[] = ['verification', 'settlement'];
  private tokenVersionCache = new Map<string, string>();

  private getNetworkMetadata(network: string, requirements: PaymentRequirements) {
    const chainId = this.getChainId(network);
    const metadata = USDC_CHAIN_METADATA[chainId];
    const tokenName = requirements.extra?.name || metadata?.usdcName || 'USD Coin';
    const tokenVersion = requirements.extra?.version || metadata?.version || '2';
    return { chainId, tokenName, tokenVersion };
  }

  /**
   * Create a payment payload for EVM chains (client-side)
   */
  async createPayload(
    requirements: PaymentRequirements,
    signer: Signer,
    options?: any
  ): Promise<PaymentPayload> {
    console.log('🏗️ ExactEVMScheme.createPayload called with:', { requirements, signer: !!signer });

    try {
      console.log('🔢 Converting maxAmountRequired:', requirements.maxAmountRequired, typeof requirements.maxAmountRequired);
      const amount = BigInt(requirements.maxAmountRequired);
      console.log('✅ Amount converted:', amount.toString());

      const from = await signer.getAddress();
      console.log('👤 Signer address:', from);

      // Create EIP-3009 authorization
      const nonce = this.generateNonce();
      const validAfter = Math.floor(Date.now() / 1000) - 600; // 10 minutes ago
      const validBefore = Math.floor(Date.now() / 1000) + (requirements.maxTimeoutSeconds || 300); // Default 5 minutes

      // Normalize addresses to checksum format for payload storage
      // This ensures consistency between payload and signing
      const authorization = {
        from: getAddress(from),  // Normalize to checksum
        to: getAddress(requirements.payTo),  // Normalize to checksum
        value: amount.toString(),
        validAfter: validAfter.toString(),
        validBefore: validBefore.toString(),
        nonce,
      };

      console.log('\n📦 [Client] Authorization object (will be stored in Payload):');
      console.log(JSON.stringify(authorization, null, 2));
      console.log('\n🔍 [Client] Address formats:');
      console.log(`  from: ${authorization.from} (length: ${authorization.from.length})`);
      console.log(`  to: ${authorization.to} (length: ${authorization.to.length})`);

      // Sign the authorization using EIP-712
      const signature = await this.signAuthorization(signer, authorization, requirements);
      
      console.log('\n✅ [Client] Final Payload:');
      console.log(JSON.stringify({ authorization, signature }, null, 2));

      return {
        x402Version: 1,
        scheme: 'exact',
        network: requirements.network,
        payload: {
          authorization,
          signature,
        },
      };
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_TRANSACTION_FAILED,
        'Failed to create EVM payment',
        { requirements },
        false,
        error as Error
      );
    }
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

  private async signAuthorization(
    signer: Signer,
    authorization: any,
    requirements: PaymentRequirements
  ): Promise<string> {
    console.log('🔐 Signing authorization with requirements:', requirements);
    console.log('📝 Authorization to sign:', authorization);
    console.log('📝 Authorization.from format:', authorization.from, 'length:', authorization.from.length);
    console.log('📝 Authorization.to format:', authorization.to, 'length:', authorization.to.length);

    const { chainId, tokenName, tokenVersion } = this.getNetworkMetadata(requirements.network, requirements);
    const domain = {
      name: tokenName,
      version: tokenVersion,
      chainId,
      verifyingContract: getAddress(requirements.asset as `0x${string}`),
    };
    console.log('🔍 [EVM Sign] ChainId type:', typeof chainId, 'value:', chainId);
    console.log('🌐 [EVM Sign] EIP-712 domain:', JSON.stringify(domain, null, 2));
    console.log('🌐 [EVM Sign] domain.verifyingContract format:', domain.verifyingContract);

    // EIP-712 types
    const types = {
      TransferWithAuthorization: [
        { name: 'from', type: 'address' },
        { name: 'to', type: 'address' },
        { name: 'value', type: 'uint256' },
        { name: 'validAfter', type: 'uint256' },
        { name: 'validBefore', type: 'uint256' },
        { name: 'nonce', type: 'bytes32' },
      ],
    };

    const message = {
      from: authorization.from,  // Already normalized in createPayload
      to: authorization.to,      // Already normalized in createPayload
      value: authorization.value,  // Keep as string, viem will handle conversion
      validAfter: authorization.validAfter,  // Keep as string
      validBefore: authorization.validBefore,  // Keep as string
      nonce: authorization.nonce,
    };

    console.log('📜 [EVM Sign] EIP-712 types:', JSON.stringify(types, null, 2));
    console.log('💌 [EVM Sign] EIP-712 message:', JSON.stringify(message, null, 2));
    console.log('🔍 [EVM Sign] Message value types:', {
      from: typeof message.from,
      to: typeof message.to,
      value: typeof message.value,
      validAfter: typeof message.validAfter,
      validBefore: typeof message.validBefore,
      nonce: typeof message.nonce
    });

    try {
      const signature = await signer.signTypedData(domain, types, message);
      console.log('✍️ [EVM Sign] Signature created:', signature);
      return signature;
    } catch (error) {
      console.error('❌ SignTypedData failed:', error);
      throw error;
    }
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
   * Verify an exact payment for EVM chains
   */
  async verify(
    payload: any,
    requirements: PaymentRequirements,
    client: ChainClient,
    _signer?: Signer
  ): Promise<VerifyResult> {
    try {
      if (!(client instanceof EVMClient)) {
        return {
          isValid: false,
          invalidReason: 'invalid_scheme'
        };
      }

      // Parse the payload
      const exactPayload = payload as ExactEVMPayload;

      // Validate authorization structure
      if (!exactPayload.authorization || !exactPayload.signature) {
        return {
          isValid: false,
          invalidReason: 'invalid_exact_evm_payload_authorization'
        };
      }

      const auth = exactPayload.authorization;

      // Validate addresses
      if (!client.isValidAddress(auth.from) || !client.isValidAddress(auth.to)) {
        return {
          isValid: false,
          invalidReason: 'invalid_exact_evm_payload_authorization'
        };
      }

      // Validate payment amount matches requirements
      const requiredAmount = BigInt(requirements.maxAmountRequired);
      const paymentAmount = BigInt(auth.value);

      if (paymentAmount !== requiredAmount) {
        return {
          isValid: false,
          invalidReason: 'invalid_exact_evm_payload_authorization_value'
        };
      }

      // Validate recipient
      if (auth.to.toLowerCase() !== requirements.payTo.toLowerCase()) {
        return {
          isValid: false,
          invalidReason: 'invalid_exact_evm_payload_recipient_mismatch'
        };
      }

      // Validate timestamps
      const now = Math.floor(Date.now() / 1000);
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

      // Verify EIP-712 signature
      try {
        const { chainId } = this.getNetworkMetadata(requirements.network, requirements);
        const evmClient = client as EVMClient;
        const domainInfo = await this.buildDomain(evmClient, requirements, chainId);
        const domain = {
          name: domainInfo.name,
          version: domainInfo.version,
          chainId,
          verifyingContract: domainInfo.verifyingContract,
        };
        console.log('🔍 [EVM Verify] ChainId type:', typeof chainId, 'value:', chainId);

        const types = {
          TransferWithAuthorization: [
            { name: 'from', type: 'address' },
            { name: 'to', type: 'address' },
            { name: 'value', type: 'uint256' },
            { name: 'validAfter', type: 'uint256' },
            { name: 'validBefore', type: 'uint256' },
            { name: 'nonce', type: 'bytes32' },
          ],
        };

        const message = {
          from: auth.from,  // Use address as-is from payload (already checksummed by client)
          to: auth.to,      // Use address as-is from payload (already checksummed by client)
          value: auth.value,  // Keep as string, viem will handle conversion
          validAfter: auth.validAfter,  // Keep as string
          validBefore: auth.validBefore,  // Keep as string
          nonce: auth.nonce,
        };

        // Use viem's verifyTypedData function
        console.log('🔍 [EVM Verify] Domain:', JSON.stringify(domain, null, 2));
        console.log('🔍 [EVM Verify] Types:', JSON.stringify(types, null, 2));
        console.log('🔍 [EVM Verify] Message:', JSON.stringify(message, null, 2));
        console.log('🔍 [EVM Verify] Message value types:', {
          from: typeof message.from,
          to: typeof message.to,
          value: typeof message.value,
          validAfter: typeof message.validAfter,
          validBefore: typeof message.validBefore,
          nonce: typeof message.nonce
        });
        console.log('🔍 [EVM Verify] Signature:', exactPayload.signature);

        const primaryType = Object.keys(types).find(key => key !== 'EIP712Domain');
        console.log('🔍 [EVM Verify] Primary type:', primaryType);

        // Try viem verifyTypedData
        try {
          const recoveredAddress = await verifyTypedData({
            address: auth.from as `0x${string}`,  // Use address as-is (already checksummed by client)
            domain,
            types,
            primaryType,
            message,
            signature: exactPayload.signature as `0x${string}`,
          });

          console.log('🔍 [EVM Verify] viem recovered address:', recoveredAddress);
          console.log('🔍 [EVM Verify] Expected address:', auth.from);

          if (recoveredAddress) {
            console.log('✅ [EVM Verify] viem verification passed');
            return {
              isValid: true,
              settlementTxHash: ''
            };
          } else {
            console.error('❌ [EVM Verify] viem verification failed');
          }
        } catch (viemError) {
          console.error('❌ [EVM Verify] viem verification error:', viemError);
        }

        // Fallback to ethers verifyTypedData
        console.log('🔍 [EVM Verify] Trying ethers fallback...');
        try {
          const ethersSigner = verifyTypedDataEthers(domain, types, message, exactPayload.signature);
          console.log('🔍 [EVM Verify] ethers recovered address:', ethersSigner);

          if (ethersSigner.toLowerCase() === auth.from.toLowerCase()) {
            console.log('✅ [EVM Verify] ethers verification passed');
            return {
              isValid: true,
              settlementTxHash: ''
            };
          } else {
            console.error('❌ [EVM Verify] ethers verification failed');
          }
        } catch (ethersError) {
          console.error('❌ [EVM Verify] ethers verification error:', ethersError);
        }

        return {
          isValid: false,
          invalidReason: 'invalid_exact_evm_payload_signature'
        };
      } catch (error) {
        console.error('❌ [EVM Verify] Verification failed with error:', error);
        return {
          isValid: false,
          invalidReason: 'invalid_exact_evm_payload_signature'
        };
      }

      // Check balance
      try {
        const balance = await client.getBalance(auth.from, requirements.asset);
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
        payer: auth.from
      };
    } catch (error) {
      console.error('EVM exact verification error:', error);
      return {
        isValid: false,
        invalidReason: 'unexpected_verify_error'
      };
    }
  }

  /**
   * Settle an exact payment for EVM chains
   */
  async settle(
    payload: any,
    requirements: PaymentRequirements,
    client: ChainClient,
    _signer?: Signer
  ): Promise<SettleResult> {
    try {
      if (!(client instanceof EVMClient)) {
        return {
          success: false,
          errorReason: 'invalid_scheme',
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

      const exactPayload = payload as ExactEVMPayload;
      const auth = exactPayload.authorization;

      // Re-verify the payment before settlement (following x402 standard)
      console.log('🔍 [EVM Settle] Re-verifying payment before settlement...');
      try {
        const verificationResult = await this.verify(payload, requirements, client);
        if (!verificationResult.isValid) {
          console.log('❌ [EVM Settle] Payment verification failed:', verificationResult.invalidReason);
          return {
            success: false,
            errorReason: verificationResult.invalidReason || 'invalid_exact_evm_payload_signature',
            transaction: '',
            network: requirements.network,
            payer: auth.from,
          };
        }
        console.log('✅ [EVM Settle] Payment verification passed');
      } catch (error) {
        console.error('❌ [EVM Settle] Unexpected error during re-verification:', error);
        return {
          success: false,
          errorReason: 'unexpected_settle_error',
          transaction: '',
          network: requirements.network,
          payer: auth.from,
        };
      }

      // Only support ERC20 tokens with EIP-3009 for exact scheme
      if (requirements.asset === '0x0000000000000000000000000000000000000000') {
        return {
          success: false,
          errorReason: 'invalid_scheme', // exact scheme only supports ERC20
          transaction: '',
          network: requirements.network,
        };
      }

      // EIP-3009 TransferWithAuthorization ABI
      // USDC supports both bytes signature and v,r,s format
      // We use the bytes signature format (simpler)
      const eip3009Abi = [
        {
          inputs: [
            { name: 'from', type: 'address' },
            { name: 'to', type: 'address' },
            { name: 'value', type: 'uint256' },
            { name: 'validAfter', type: 'uint256' },
            { name: 'validBefore', type: 'uint256' },
            { name: 'nonce', type: 'bytes32' },
            { name: 'signature', type: 'bytes' },
          ],
          name: 'transferWithAuthorization',
          outputs: [],
          stateMutability: 'nonpayable',
          type: 'function',
        },
      ] as const;

      // Execute transferWithAuthorization
      const walletClient = client.getWalletClient();
      if (!walletClient) {
        return {
          success: false,
          errorReason: 'wallet_not_configured',
          transaction: '',
          network: requirements.network,
        };
      }

      console.log('🔑 Wallet client obtained, executing transferWithAuthorization...');
      console.log('📝 Original Signature:', exactPayload.signature);

      const { signature } = parseErc6492Signature(exactPayload.signature as `0x${string}`);
      console.log('📝 Parsed Signature:', signature);

      const contractArgs = [
        getAddress(auth.from as `0x${string}`),
        getAddress(auth.to as `0x${string}`),
        BigInt(auth.value),
        BigInt(auth.validAfter),
        BigInt(auth.validBefore),
        auth.nonce as `0x${string}`,
        signature as `0x${string}`,
      ];
      
      console.log('📋 Contract call arguments:');
      console.log('  from:', contractArgs[0]);
      console.log('  to:', contractArgs[1]);
      console.log('  value:', contractArgs[2].toString());
      console.log('  validAfter:', contractArgs[3].toString());
      console.log('  validBefore:', contractArgs[4].toString());
      console.log('  nonce:', contractArgs[5]);
      console.log('  signature:', contractArgs[6]);

      const txHash = await walletClient.writeContract({
        address: requirements.asset as `0x${string}`,
        abi: eip3009Abi,
        functionName: 'transferWithAuthorization',
        args: contractArgs,
      });

      console.log('✅ Transaction submitted:', txHash);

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
          errorReason: 'settle_exact_evm_transaction_confirmation_timeout',
          transaction: txHash,
          network: requirements.network,
        };
      }

      return {
        success: true,
        transaction: txHash,
        network: requirements.network,
        payer: auth.from,
      };
    } catch (error) {
      console.error('❌ EVM exact settlement error:', error);
      console.error('❌ Error type:', typeof error);
      console.error('❌ Error constructor:', error?.constructor?.name);
      if (error instanceof Error) {
        console.error('❌ Error message:', error.message);
        console.error('❌ Error stack:', error.stack);
      }

      // Map specific errors to x402 error codes
      let errorReason: string = 'unexpected_settle_error';
      if (error instanceof Error) {
        const message = error.message.toLowerCase();
        console.error('❌ Lowercase message:', message);
        
        if (message.includes('insufficient funds') || message.includes('not enough')) {
          errorReason = 'insufficient_funds';
        } else if (message.includes('nonce') && message.includes('already used')) {
          errorReason = 'invalid_exact_evm_payload_authorization_nonce';
        } else if (message.includes('signature')) {
          errorReason = 'invalid_exact_evm_payload_signature';
          console.error('❌ Mapped to invalid_exact_evm_payload_signature');
        } else if (message.includes('authorization expired')) {
          errorReason = 'invalid_exact_evm_payload_authorization_valid_before';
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
   * Estimate cost for exact payment on EVM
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

      let gasLimit: bigint;

      if (requirements.asset === '0x0000000000000000000000000000000000000000') {
        // Native transfer
        gasLimit = 21000n;
      } else {
        // ERC20 transfer
        gasLimit = 65000n; // Approximate ERC20 transfer gas
      }

      // Get current gas price
      const gasPrice = 20000000000n; // 20 gwei, would be fetched from network

      const totalCost = gasLimit * gasPrice;

      return {
        gasLimit: gasLimit.toString(),
        gasPrice: gasPrice.toString(),
        totalCost: totalCost.toString(),
        currency: 'wei',
      };
    } catch (error) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        'Failed to estimate cost for exact payment',
        { metadata: { requirements, payload } },
        undefined,
        error as Error
      );
    }
  }

  /**
   * Validate payment requirements for exact scheme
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

  private async buildDomain(
    client: EVMClient,
    requirements: PaymentRequirements,
    chainId: number,
  ): Promise<{ name: string; version: string; verifyingContract: `0x${string}` }> {
    const verifyingContract = getAddress(requirements.asset as `0x${string}`);
    const metadata = USDC_CHAIN_METADATA[chainId];
    const name = requirements.extra?.name || metadata?.usdcName || 'USD Coin';
    const version = requirements.extra?.version || metadata?.version || '2';

    return { name, version, verifyingContract };
  }

  private async getTokenVersion(
    client: EVMClient,
    tokenAddress: `0x${string}`,
    chainId: number,
  ): Promise<string> {
    const cacheKey = `${chainId}:${tokenAddress.toLowerCase()}`;
    if (this.tokenVersionCache.has(cacheKey)) {
      return this.tokenVersionCache.get(cacheKey)!;
    }

    try {
      const version = await client.getPublicClient().readContract({
        address: tokenAddress,
        abi: TOKEN_VERSION_ABI,
        functionName: 'version',
      }) as string;
      this.tokenVersionCache.set(cacheKey, version);
      return version;
    } catch (error) {
      console.warn('⚠️  Failed to read token version, falling back to "2":', error);
      this.tokenVersionCache.set(cacheKey, '2');
      return '2';
    }
  }
}
