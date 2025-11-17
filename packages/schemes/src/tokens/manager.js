import { TokenRegistry } from './registry';
import { EVMClient, ERC20Handler } from '@finai/chains';
import { SVMClient, SPLHandler } from '@finai/chains';
import { ChainError, ERROR_CODES } from '@finai/core';
export class TokenManager {
    registry;
    constructor(registry) {
        this.registry = registry;
        if (!this.registry) {
            this.registry = new TokenRegistry();
        }
    }
    async getBalance(chainId, tokenAddress, address, client) {
        try {
            return await client.getBalance(address, tokenAddress);
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, `Failed to get balance for token ${tokenAddress} on chain ${chainId}`, { chainId, tokenAddress, address }, false, undefined, error);
        }
    }
    async getBalances(chainId, tokenAddresses, address, client) {
        const balances = {};
        const results = await Promise.allSettled(tokenAddresses.map(tokenAddress => this.getBalance(chainId, tokenAddress, address, client)));
        tokenAddresses.forEach((tokenAddress, index) => {
            const result = results[index];
            if (result.status === 'fulfilled') {
                balances[tokenAddress] = result.value;
            }
            else {
                console.warn(`Failed to get balance for token ${tokenAddress}:`, result.reason);
                balances[tokenAddress] = 0n;
            }
        });
        return balances;
    }
    getTokenInfo(chainId, tokenAddress) {
        return this.registry.getToken(chainId, tokenAddress);
    }
    getTokensByChain(chainId) {
        return this.registry.getTokensByChain(chainId);
    }
    getNativeToken(chainId) {
        return this.registry.getNativeToken(chainId);
    }
    searchTokens(query, chainId) {
        return this.registry.searchTokens(query, chainId);
    }
    validateTokenAddress(chainId, tokenAddress) {
        const token = this.registry.getToken(chainId, tokenAddress);
        if (token)
            return true;
        if (chainId.includes('evm') || chainId === 'ethereum' || chainId === 'bsc') {
            return /^0x[a-fA-F0-9]{40}$/.test(tokenAddress);
        }
        else if (chainId.includes('svm') || chainId === 'solana') {
            return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(tokenAddress);
        }
        return false;
    }
    formatAmount(tokenAddress, chainId, amount) {
        const token = this.registry.getToken(chainId, tokenAddress);
        if (!token) {
            return amount.toString();
        }
        const divisor = BigInt(10 ** token.decimals);
        const integerPart = amount / divisor;
        const fractionalPart = amount % divisor;
        if (fractionalPart === 0n) {
            return integerPart.toString();
        }
        const fractionalStr = fractionalPart.toString().padStart(token.decimals, '0');
        const trimmedFractional = fractionalStr.replace(/0+$/, '');
        if (trimmedFractional) {
            return `${integerPart}.${trimmedFractional}`;
        }
        return integerPart.toString();
    }
    parseAmount(tokenAddress, chainId, amount) {
        const token = this.registry.getToken(chainId, tokenAddress);
        if (!token) {
            return BigInt(amount);
        }
        const parts = amount.split('.');
        if (parts.length > 2) {
            throw new Error('Invalid amount format: multiple decimal points');
        }
        let integerPart = parts[0];
        let fractionalPart = parts[1] || '';
        integerPart = integerPart.replace(/^0+/, '') || '0';
        if (fractionalPart.length > token.decimals) {
            fractionalPart = fractionalPart.substring(0, token.decimals);
        }
        else {
            fractionalPart = fractionalPart.padEnd(token.decimals, '0');
        }
        const fullAmount = integerPart + fractionalPart;
        return BigInt(fullAmount);
    }
    getTokenDecimals(chainId, tokenAddress) {
        const token = this.registry.getToken(chainId, tokenAddress);
        return token?.decimals ?? 18;
    }
    getTokenStandard(chainId, tokenAddress) {
        const token = this.registry.getToken(chainId, tokenAddress);
        return token?.standard;
    }
    supportsPermit(chainId, tokenAddress) {
        const token = this.registry.getToken(chainId, tokenAddress);
        return !!token?.extensions?.permit;
    }
    getPermitInfo(chainId, tokenAddress) {
        const token = this.registry.getToken(chainId, tokenAddress);
        return token?.extensions?.permit;
    }
    async transfer(chainId, tokenAddress, to, amount, client) {
        if (client instanceof EVMClient) {
            const erc20 = new ERC20Handler(client);
            return erc20.transfer(tokenAddress, to, amount);
        }
        else if (client instanceof SVMClient) {
            const spl = new SPLHandler(client);
            return spl.transfer(tokenAddress, to, amount);
        }
        else {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, `Unsupported client type for chain ${chainId}`, { chainId }, false);
        }
    }
    getRegistry() {
        return this.registry;
    }
    registerToken(tokenInfo) {
        this.registry.registerToken(tokenInfo);
    }
    removeToken(chainId, tokenAddress) {
        this.registry.removeToken(chainId, tokenAddress);
    }
    initializePopularTokens(chainId) {
    }
}
//# sourceMappingURL=manager.js.map