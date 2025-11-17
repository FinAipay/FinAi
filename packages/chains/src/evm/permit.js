import { ChainError, ERROR_CODES } from '@finai/core';
export class ERCPermitHandler {
    client;
    constructor(client) {
        this.client = client;
    }
    async supportsEIP2612(tokenAddress) {
        try {
            await this.client.getPublicClient().readContract({
                address: tokenAddress,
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
        }
        catch {
            return false;
        }
    }
    async supportsEIP3009(tokenAddress, routerAddress) {
        try {
            await this.client.getPublicClient().readContract({
                address: routerAddress,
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
        }
        catch {
            return false;
        }
    }
    async getDomainSeparator(tokenAddress) {
        try {
            const domainSeparator = await this.client.getPublicClient().readContract({
                address: tokenAddress,
                abi: [{
                        inputs: [],
                        name: 'DOMAIN_SEPARATOR',
                        outputs: [{ name: '', type: 'bytes32' }],
                        stateMutability: 'view',
                        type: 'function',
                    }],
                functionName: 'DOMAIN_SEPARATOR',
            });
            return domainSeparator;
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, `Failed to get domain separator for token ${tokenAddress}`, { tokenAddress }, undefined, error);
        }
    }
    async getNonce(tokenAddress, owner) {
        try {
            const nonce = await this.client.getPublicClient().readContract({
                address: tokenAddress,
                abi: [{
                        inputs: [{ name: 'owner', type: 'address' }],
                        name: 'nonces',
                        outputs: [{ name: '', type: 'uint256' }],
                        stateMutability: 'view',
                        type: 'function',
                    }],
                functionName: 'nonces',
                args: [owner],
            });
            return nonce;
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, `Failed to get nonce for owner ${owner} on token ${tokenAddress}`, { tokenAddress, owner }, undefined, error);
        }
    }
    async getTokenName(tokenAddress) {
        try {
            const name = await this.client.getPublicClient().readContract({
                address: tokenAddress,
                abi: [{
                        inputs: [],
                        name: 'name',
                        outputs: [{ name: '', type: 'string' }],
                        stateMutability: 'view',
                        type: 'function',
                    }],
                functionName: 'name',
            });
            return name;
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, `Failed to get token name for ${tokenAddress}`, { tokenAddress }, undefined, error);
        }
    }
    async getTokenVersion(tokenAddress) {
        try {
            const version = await this.client.getPublicClient().readContract({
                address: tokenAddress,
                abi: [{
                        inputs: [],
                        name: 'version',
                        outputs: [{ name: '', type: 'string' }],
                        stateMutability: 'view',
                        type: 'function',
                    }],
                functionName: 'version',
            });
            return version;
        }
        catch {
            return '1';
        }
    }
    async createPermitData(tokenAddress, owner, spender, value, deadline) {
        const [name, version, nonce, chainId] = await Promise.all([
            this.getTokenName(tokenAddress),
            this.getTokenVersion(tokenAddress),
            this.getNonce(tokenAddress, owner),
            this.client.getChainInfo().then(info => info.chainId),
        ]);
        const domain = {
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
    async executePermit(tokenAddress, owner, spender, value, deadline, v, r, s) {
        if (!this.client.hasWallet()) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'Wallet not configured for write operations', { tokenAddress, owner, spender }, undefined);
        }
        try {
            const walletClient = this.client.getWalletClient();
            if (!walletClient) {
                throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'Wallet client not configured. Cannot perform write operations.', { tokenAddress }, undefined);
            }
            const hash = await walletClient.writeContract({
                address: tokenAddress,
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
                    owner,
                    spender,
                    value,
                    BigInt(deadline),
                    v,
                    r,
                    s,
                ],
            });
            return hash;
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_TRANSACTION_FAILED, `Failed to execute permit for ${tokenAddress}`, { tokenAddress, owner, spender, value: value.toString(), deadline }, undefined, error);
        }
    }
    async executeTransferWithAuthorization(routerAddress, tokenAddress, from, to, value, validAfter, validBefore, nonce, v, r, s) {
        if (!this.client.hasWallet()) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'Wallet not configured for write operations', { routerAddress, tokenAddress, from, to }, undefined);
        }
        try {
            const walletClient = this.client.getWalletClient();
            if (!walletClient) {
                throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'Wallet client not configured. Cannot perform write operations.', { tokenAddress }, undefined);
            }
            const hash = await walletClient.writeContract({
                address: routerAddress,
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
                    from,
                    to,
                    value,
                    BigInt(validAfter),
                    BigInt(validBefore),
                    nonce,
                    v,
                    r,
                    s,
                ],
            });
            return hash;
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_TRANSACTION_FAILED, `Failed to execute transferWithAuthorization for ${tokenAddress}`, { routerAddress, tokenAddress, from, to, value: value.toString() }, undefined, error);
        }
    }
}
//# sourceMappingURL=permit.js.map