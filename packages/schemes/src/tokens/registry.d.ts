import { TokenRegistry as ITokenRegistry, TokenInfo } from '@finai/core';
export declare class TokenRegistry implements ITokenRegistry {
    private tokens;
    private popularTokens;
    constructor();
    registerToken(tokenInfo: TokenInfo): void;
    getToken(chainId: string, tokenAddress: string): TokenInfo | undefined;
    getTokensByChain(chainId: string): TokenInfo[];
    getNativeToken(chainId: string): TokenInfo | undefined;
    searchTokens(query: string, chainId?: string): TokenInfo[];
    getAllChains(): string[];
    removeToken(chainId: string, tokenAddress: string): void;
    clearChain(chainId: string): void;
    getPopularTokens(chainId?: string): TokenInfo[];
    hasToken(chainId: string, tokenAddress: string): boolean;
    getTokenCount(chainId?: string): number;
    private initializePopularTokens;
    private registerPopularToken;
}
//# sourceMappingURL=registry.d.ts.map