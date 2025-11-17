import { EVMClient, ERC20Handler } from '@finai/chains';
import { ChainError, ERROR_CODES } from '@finai/core';
export class ExactEVMScheme {
    scheme = 'exact';
    supportedChainTypes = ['evm'];
    supportedNetworks = ['ethereum', 'bsc', 'polygon', 'arbitrum', 'base', 'optimism'];
    supportedTokenStandards = ['native', 'erc20'];
    capabilities = ['verification', 'settlement'];
    async createPayload(requirements, signer, options) {
        try {
            const amount = BigInt(requirements.maxAmountRequired);
            const from = await signer.getAddress();
            const nonce = this.generateNonce();
            const validAfter = Math.floor(Date.now() / 1000) - 600;
            const validBefore = Math.floor(Date.now() / 1000) + (requirements.maxTimeoutSeconds || 300);
            const authorization = {
                from,
                to: requirements.payTo,
                value: amount.toString(),
                validAfter: validAfter.toString(),
                validBefore: validBefore.toString(),
                nonce,
            };
            const signature = await this.signAuthorization(signer, authorization, requirements);
            return {
                x402Version: 1,
                scheme: 'exact',
                network: requirements.network,
                payload: {
                    authorization,
                    signature,
                },
            };
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_TRANSACTION_FAILED, 'Failed to create EVM payment', { requirements }, false, error);
        }
    }
    generateNonce() {
        const randomBytes = new Uint8Array(32);
        for (let i = 0; i < 32; i++) {
            randomBytes[i] = Math.floor(Math.random() * 256);
        }
        return '0x' + Array.from(randomBytes)
            .map(b => b.toString(16).padStart(2, '0'))
            .join('');
    }
    async signAuthorization(signer, authorization, requirements) {
        const domain = {
            name: requirements.extra?.name || 'USD Coin',
            version: requirements.extra?.version || '2',
            chainId: this.getChainId(requirements.network),
            verifyingContract: requirements.asset,
        };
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
            from: authorization.from,
            to: authorization.to,
            value: authorization.value,
            validAfter: authorization.validAfter,
            validBefore: authorization.validBefore,
            nonce: authorization.nonce,
        };
        return await signer.signTypedData(domain, types, message);
    }
    getChainId(network) {
        const chainIds = {
            'ethereum': 1,
            'bsc': 56,
            'polygon': 137,
            'arbitrum': 42161,
            'base': 8453,
            'optimism': 10,
            'base-sepolia': 84532,
        };
        return chainIds[network] || 1;
    }
    async verify(payload, requirements, client, _signer) {
        try {
            if (!(client instanceof EVMClient)) {
                return {
                    isValid: false,
                    invalidReason: 'invalid_client_type'
                };
            }
            const exactPayload = payload;
            if (!exactPayload.authorization) {
                return {
                    isValid: false,
                    invalidReason: 'missing_authorization'
                };
            }
            const auth = exactPayload.authorization;
            if (!client.isValidAddress(auth.from) || !client.isValidAddress(auth.to)) {
                return {
                    isValid: false,
                    invalidReason: 'invalid_address'
                };
            }
            const requiredAmount = BigInt(requirements.maxAmountRequired);
            const paymentAmount = BigInt(auth.value);
            if (paymentAmount !== requiredAmount) {
                return {
                    isValid: false,
                    invalidReason: 'amount_mismatch'
                };
            }
            if (auth.to.toLowerCase() !== requirements.payTo.toLowerCase()) {
                return {
                    isValid: false,
                    invalidReason: 'recipient_mismatch'
                };
            }
            const now = Math.floor(Date.now() / 1000);
            const validAfter = parseInt(auth.validAfter);
            const validBefore = parseInt(auth.validBefore);
            if (now < validAfter) {
                return {
                    isValid: false,
                    invalidReason: 'not_yet_valid'
                };
            }
            if (now > validBefore) {
                return {
                    isValid: false,
                    invalidReason: 'expired'
                };
            }
            return {
                isValid: true
            };
        }
        catch (error) {
            return {
                isValid: false,
                invalidReason: 'verification_error',
            };
        }
    }
    async settle(payload, requirements, client, _signer) {
        try {
            if (!(client instanceof EVMClient)) {
                return {
                    success: false,
                    error: 'invalid_client_type'
                };
            }
            if (!client.hasWallet()) {
                return {
                    success: false,
                    error: 'wallet_not_configured'
                };
            }
            const exactPayload = payload;
            const auth = exactPayload.authorization;
            const amount = BigInt(requirements.maxAmountRequired);
            let txHash;
            if (requirements.asset === '0x0000000000000000000000000000000000000000') {
                txHash = await client.sendTransaction({
                    to: requirements.payTo,
                    value: amount,
                    gasLimit: 21000n,
                });
            }
            else {
                const erc20 = new ERC20Handler(client);
                txHash = await erc20.transferFrom(requirements.asset, auth.from, requirements.payTo, amount);
            }
            return {
                success: true,
                transaction: txHash,
                network: requirements.network,
                payer: auth.from,
            };
        }
        catch (error) {
            return {
                success: false,
                errorReason: 'internal_error',
                transaction: '',
                network: requirements.network,
            };
        }
    }
    async estimateCost(payload, requirements, client) {
        try {
            if (!(client instanceof EVMClient)) {
                throw new Error('Invalid client type');
            }
            let gasLimit;
            if (requirements.asset === '0x0000000000000000000000000000000000000000') {
                gasLimit = 21000n;
            }
            else {
                gasLimit = 65000n;
            }
            const gasPrice = 20000000000n;
            const totalCost = gasLimit * gasPrice;
            return {
                gasLimit: gasLimit.toString(),
                gasPrice: gasPrice.toString(),
                totalCost: totalCost.toString(),
                currency: 'wei',
            };
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'Failed to estimate cost for exact payment', { metadata: { requirements, payload } }, undefined, error);
        }
    }
    validateRequirements(requirements) {
        if (requirements.scheme !== 'exact') {
            return Promise.resolve({
                isValid: false,
                invalidReason: 'wrong_scheme'
            });
        }
        if (!this.supportedNetworks.includes(requirements.network)) {
            return Promise.resolve({
                isValid: false,
                invalidReason: 'unsupported_network'
            });
        }
        try {
            const amount = BigInt(requirements.maxAmountRequired);
            if (amount <= 0n) {
                return Promise.resolve({
                    isValid: false,
                    invalidReason: 'invalid_amount'
                });
            }
        }
        catch {
            return Promise.resolve({
                isValid: false,
                invalidReason: 'invalid_amount_format'
            });
        }
        return Promise.resolve({ isValid: true });
    }
}
//# sourceMappingURL=evm.js.map