import { ChainClient, TokenInfo, TokenStandard } from '@finai/core';
import { TokenRegistry } from './registry';
export declare class TokenManager {
    private registry?;
    constructor(registry?: TokenRegistry | undefined);
    getBalance(chainId: string, tokenAddress: string, address: string, client: ChainClient): Promise<bigint>;
    getBalances(chainId: string, tokenAddresses: string[], address: string, client: ChainClient): Promise<Record<string, bigint>>;
    getTokenInfo(chainId: string, tokenAddress: string): TokenInfo | undefined;
    getTokensByChain(chainId: string): TokenInfo[];
    getNativeToken(chainId: string): TokenInfo | undefined;
    searchTokens(query: string, chainId?: string): TokenInfo[];
    validateTokenAddress(chainId: string, tokenAddress: string): boolean;
    formatAmount(tokenAddress: string, chainId: string, amount: bigint): string;
    parseAmount(tokenAddress: string, chainId: string, amount: string): bigint;
    getTokenDecimals(chainId: string, tokenAddress: string): number;
    getTokenStandard(chainId: string, tokenAddress: string): TokenStandard | undefined;
    supportsPermit(chainId: string, tokenAddress: string): boolean;
    getPermitInfo(chainId: string, tokenAddress: string): any;
    transfer(chainId: string, tokenAddress: string, to: string, amount: bigint, client: ChainClient): Promise<string>;
    getRegistry(): TokenRegistry;
    registerToken(tokenInfo: TokenInfo): void;
    removeToken(chainId: string, tokenAddress: string): void;
    initializePopularTokens(chainId: string): void;
}
//# sourceMappingURL=manager.d.ts.map