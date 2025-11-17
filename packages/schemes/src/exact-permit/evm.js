import { EVMClient, ERCPermitHandler } from '@finai/chains';
import { ChainError, ERROR_CODES } from '@finai/core';
export class ExactPermitEVMScheme {
    scheme = 'exact-permit';
    supportedChainTypes = ['evm'];
    supportedNetworks = ['ethereum', 'bsc', 'polygon', 'arbitrum', 'base'];
    supportedTokenStandards = ['erc20'];
    capabilities = ['verification', 'settlement', 'permit', 'gasless'];
    async createPayload(requirements, signer, options) {
        try {
            const { createSigner } = await import('@finai/chains');
            const signerInstance = await createSigner(requirements.network, await signer.getAddress());
            const { EVMClient } = await import('@finai/chains');
            if (!(signerInstance instanceof EVMClient)) {
                throw new Error('Invalid signer type for EVM permit scheme');
            }
            const client = signerInstance;
            const permitHandler = new ERCPermitHandler(client);
            const owner = await signer.getAddress();
            const spender = options?.spender || requirements.payTo;
            const amount = BigInt(requirements.maxAmountRequired);
            const deadline = Math.floor(Date.now() / 1000) + (requirements.maxTimeoutSeconds || 3600);
            const permit = {
                owner,
                spender,
                value: amount.toString(),
                deadline: deadline.toString(),
            };
            const signature = await this.signPermit(signer, permit, requirements);
            const { v, r, s } = this.splitSignature(signature);
            const permitWithSig = {
                ...permit,
                v,
                r,
                s,
            };
            const supportsEIP3009 = await permitHandler.supportsEIP3009(requirements.asset, requirements.extra?.routerAddress || '');
            let authorization;
            let permitPayload = {
                permit: permitWithSig,
            };
            if (supportsEIP3009 && requirements.extra?.routerAddress) {
                const nonce = this.generateNonce();
                const validAfter = Math.floor(Date.now() / 1000) - 600;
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
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_TRANSACTION_FAILED, 'Failed to create EVM permit payment', { requirements }, false, error);
        }
    }
    async signPermit(signer, permit, requirements) {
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
        return await signer.signTypedData(domain, types, message);
    }
    splitSignature(signature) {
        const sig = signature.startsWith('0x') ? signature.slice(2) : signature;
        const r = '0x' + sig.slice(0, 64);
        const s = '0x' + sig.slice(64, 128);
        const v = parseInt(sig.slice(128, 130), 16);
        return { v, r, s };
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
    async verify(payload, requirements, client, signer) {
        try {
            if (!(client instanceof EVMClient)) {
                return {
                    isValid: false,
                    invalidReason: 'invalid_client_type'
                };
            }
            const permitPayload = payload;
            const permitHandler = new ERCPermitHandler(client);
            const supportsEIP2612 = await permitHandler.supportsEIP2612(requirements.asset);
            const supportsEIP3009 = await permitHandler.supportsEIP3009(requirements.asset, requirements.extra?.routerAddress || '');
            if (!supportsEIP2612 && !supportsEIP3009) {
                return {
                    isValid: false,
                    invalidReason: 'permit_not_supported'
                };
            }
            if (!permitPayload.permit) {
                return {
                    isValid: false,
                    invalidReason: 'missing_permit_data'
                };
            }
            const permit = permitPayload.permit;
            if (!client.isValidAddress(permit.owner) || !client.isValidAddress(permit.spender)) {
                return {
                    isValid: false,
                    invalidReason: 'invalid_address'
                };
            }
            const requiredAmount = BigInt(requirements.maxAmountRequired);
            const permitAmount = BigInt(permit.value);
            if (permitAmount < requiredAmount) {
                return {
                    isValid: false,
                    invalidReason: 'insufficient_permit_amount'
                };
            }
            if (permit.spender.toLowerCase() !== requirements.payTo.toLowerCase()) {
                return {
                    isValid: false,
                    invalidReason: 'invalid_spender'
                };
            }
            const now = Math.floor(Date.now() / 1000);
            if (parseInt(permit.deadline) < now) {
                return {
                    isValid: false,
                    invalidReason: 'permit_expired'
                };
            }
            if (supportsEIP3009 && permitPayload.authorization) {
                const auth = permitPayload.authorization;
                const validAfter = parseInt(auth.validAfter);
                const validBefore = parseInt(auth.validBefore);
                if (now < validAfter) {
                    return {
                        isValid: false,
                        invalidReason: 'authorization_not_yet_valid'
                    };
                }
                if (now > validBefore) {
                    return {
                        isValid: false,
                        invalidReason: 'authorization_expired'
                    };
                }
            }
            return {
                isValid: true
            };
        }
        catch (error) {
            return {
                isValid: false,
                invalidReason: 'verification_error'
            };
        }
    }
    async settle(payload, requirements, client, signer) {
        try {
            if (!(client instanceof EVMClient)) {
                return {
                    success: false,
                    error: 'invalid_client_type'
                };
            }
            const permitPayload = payload;
            const permitHandler = new ERCPermitHandler(client);
            const amount = BigInt(requirements.maxAmountRequired);
            const supportsEIP2612 = await permitHandler.supportsEIP2612(requirements.asset);
            const supportsEIP3009 = await permitHandler.supportsEIP3009(requirements.asset, requirements.extra?.routerAddress || '');
            let txHash;
            if (supportsEIP3009 && requirements.extra?.routerAddress) {
                txHash = await permitHandler.executeTransferWithAuthorization(requirements.extra.routerAddress, requirements.asset, permitPayload.permit.owner, requirements.payTo, amount, permitPayload.authorization?.validAfter || '0', permitPayload.authorization?.validBefore || '0', permitPayload.authorization?.nonce || '0x00', permitPayload.permit.v, permitPayload.permit.r, permitPayload.permit.s);
            }
            else if (supportsEIP2612) {
                await permitHandler.executePermit(requirements.asset, permitPayload.permit.owner, permitPayload.permit.spender, BigInt(permitPayload.permit.value), permitPayload.permit.deadline, permitPayload.permit.v, permitPayload.permit.r, permitPayload.permit.s);
                txHash = 'simulated_transfer_hash';
            }
            else {
                return {
                    success: false,
                    errorReason: 'invalid_scheme',
                    transaction: '',
                    network: requirements.network,
                };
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
            const permitHandler = new ERCPermitHandler(client);
            const supportsEIP3009 = await permitHandler.supportsEIP3009(requirements.asset, requirements.extra?.routerAddress || '');
            let gasLimit;
            if (supportsEIP3009) {
                gasLimit = 120000n;
            }
            else {
                gasLimit = 150000n;
            }
            const gasPrice = 20000000000n;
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
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'Failed to estimate cost for exact-permit payment', { requirements }, false, undefined, error);
        }
    }
    async validateRequirements(requirements) {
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
        if (requirements.asset === '0x0000000000000000000000000000000000000000') {
            return {
                isValid: false,
                invalidReason: 'native_token_not_supported'
            };
        }
        try {
            const amount = BigInt(requirements.maxAmountRequired);
            if (amount <= 0n) {
                return {
                    isValid: false,
                    invalidReason: 'invalid_amount'
                };
            }
        }
        catch {
            return {
                isValid: false,
                invalidReason: 'invalid_amount_format'
            };
        }
        return { isValid: true };
    }
}
//# sourceMappingURL=evm.js.map