import { ChainError, ERROR_CODES } from '@finai/core';
export class ERC20Handler {
    client;
    static ERC20_ABI = [
        {
            inputs: [],
            name: 'name',
            outputs: [{ name: '', type: 'string' }],
            stateMutability: 'view',
            type: 'function',
        },
        {
            inputs: [],
            name: 'symbol',
            outputs: [{ name: '', type: 'string' }],
            stateMutability: 'view',
            type: 'function',
        },
        {
            inputs: [],
            name: 'decimals',
            outputs: [{ name: '', type: 'uint8' }],
            stateMutability: 'view',
            type: 'function',
        },
        {
            inputs: [],
            name: 'totalSupply',
            outputs: [{ name: '', type: 'uint256' }],
            stateMutability: 'view',
            type: 'function',
        },
        {
            inputs: [{ name: 'account', type: 'address' }],
            name: 'balanceOf',
            outputs: [{ name: '', type: 'uint256' }],
            stateMutability: 'view',
            type: 'function',
        },
        {
            inputs: [
                { name: 'owner', type: 'address' },
                { name: 'spender', type: 'address' },
            ],
            name: 'allowance',
            outputs: [{ name: '', type: 'uint256' }],
            stateMutability: 'view',
            type: 'function',
        },
        {
            inputs: [
                { name: 'spender', type: 'address' },
                { name: 'amount', type: 'uint256' },
            ],
            name: 'approve',
            outputs: [{ name: '', type: 'bool' }],
            stateMutability: 'nonpayable',
            type: 'function',
        },
        {
            inputs: [
                { name: 'to', type: 'address' },
                { name: 'amount', type: 'uint256' },
            ],
            name: 'transfer',
            outputs: [{ name: '', type: 'bool' }],
            stateMutability: 'nonpayable',
            type: 'function',
        },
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
    ];
    constructor(client) {
        this.client = client;
    }
    async getName(tokenAddress) {
        try {
            const name = await this.client.getPublicClient().readContract({
                address: tokenAddress,
                abi: ERC20Handler.ERC20_ABI,
                functionName: 'name',
            });
            return name;
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, `Failed to get token name for ${tokenAddress}`, { tokenAddress }, undefined, error);
        }
    }
    async getSymbol(tokenAddress) {
        try {
            const symbol = await this.client.getPublicClient().readContract({
                address: tokenAddress,
                abi: ERC20Handler.ERC20_ABI,
                functionName: 'symbol',
            });
            return symbol;
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, `Failed to get token symbol for ${tokenAddress}`, { tokenAddress }, undefined, error);
        }
    }
    async getDecimals(tokenAddress) {
        try {
            const decimals = await this.client.getPublicClient().readContract({
                address: tokenAddress,
                abi: ERC20Handler.ERC20_ABI,
                functionName: 'decimals',
            });
            return Number(decimals);
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, `Failed to get token decimals for ${tokenAddress}`, { tokenAddress }, undefined, error);
        }
    }
    async getTotalSupply(tokenAddress) {
        try {
            const totalSupply = await this.client.getPublicClient().readContract({
                address: tokenAddress,
                abi: ERC20Handler.ERC20_ABI,
                functionName: 'totalSupply',
            });
            return totalSupply;
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, `Failed to get token total supply for ${tokenAddress}`, { tokenAddress }, undefined, error);
        }
    }
    async getBalance(tokenAddress, address) {
        return this.client.getBalance(address, tokenAddress);
    }
    async getAllowance(tokenAddress, owner, spender) {
        try {
            const allowance = await this.client.getPublicClient().readContract({
                address: tokenAddress,
                abi: ERC20Handler.ERC20_ABI,
                functionName: 'allowance',
                args: [owner, spender],
            });
            return allowance;
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, `Failed to get allowance for ${tokenAddress}`, { tokenAddress, owner, spender }, undefined, error);
        }
    }
    async approve(tokenAddress, spender, amount) {
        if (!this.client.hasWallet()) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'Wallet not configured for write operations', { tokenAddress, spender, amount: amount.toString() }, undefined);
        }
        try {
            const walletClient = this.client.getWalletClient();
            if (!walletClient) {
                throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'Wallet client not configured. Cannot perform write operations.', { tokenAddress }, undefined);
            }
            const hash = await walletClient.writeContract({
                address: tokenAddress,
                abi: ERC20Handler.ERC20_ABI,
                functionName: 'approve',
                args: [spender, amount],
            });
            return hash;
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_TRANSACTION_FAILED, `Failed to approve ${amount} tokens for ${spender}`, { tokenAddress, spender, amount: amount.toString() }, undefined, error);
        }
    }
    async transfer(tokenAddress, to, amount) {
        if (!this.client.hasWallet()) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'Wallet not configured for write operations', { tokenAddress, to, amount: amount.toString() }, undefined);
        }
        try {
            const walletClient = this.client.getWalletClient();
            if (!walletClient) {
                throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'Wallet client not configured. Cannot perform write operations.', { tokenAddress }, undefined);
            }
            const hash = await walletClient.writeContract({
                address: tokenAddress,
                abi: ERC20Handler.ERC20_ABI,
                functionName: 'transfer',
                args: [to, amount],
            });
            return hash;
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_TRANSACTION_FAILED, `Failed to transfer ${amount} tokens to ${to}`, { tokenAddress, to, amount: amount.toString() }, undefined, error);
        }
    }
    async transferFrom(tokenAddress, from, to, amount) {
        if (!this.client.hasWallet()) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'Wallet not configured for write operations', { tokenAddress, from, to, amount: amount.toString() }, undefined);
        }
        try {
            const walletClient = this.client.getWalletClient();
            if (!walletClient) {
                throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'Wallet client not configured. Cannot perform write operations.', { tokenAddress }, undefined);
            }
            const hash = await walletClient.writeContract({
                address: tokenAddress,
                abi: ERC20Handler.ERC20_ABI,
                functionName: 'transferFrom',
                args: [from, to, amount],
            });
            return hash;
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_TRANSACTION_FAILED, `Failed to transfer ${amount} tokens from ${from} to ${to}`, { tokenAddress, from, to, amount: amount.toString() }, undefined, error);
        }
    }
}
//# sourceMappingURL=erc20.js.map