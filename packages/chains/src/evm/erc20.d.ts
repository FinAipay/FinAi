import { EVMClient } from './client';
export declare class ERC20Handler {
    private client;
    private static readonly ERC20_ABI;
    constructor(client: EVMClient);
    getName(tokenAddress: string): Promise<string>;
    getSymbol(tokenAddress: string): Promise<string>;
    getDecimals(tokenAddress: string): Promise<number>;
    getTotalSupply(tokenAddress: string): Promise<bigint>;
    getBalance(tokenAddress: string, address: string): Promise<bigint>;
    getAllowance(tokenAddress: string, owner: string, spender: string): Promise<bigint>;
    approve(tokenAddress: string, spender: string, amount: bigint): Promise<string>;
    transfer(tokenAddress: string, to: string, amount: bigint): Promise<string>;
    transferFrom(tokenAddress: string, from: string, to: string, amount: bigint): Promise<string>;
}
//# sourceMappingURL=erc20.d.ts.map