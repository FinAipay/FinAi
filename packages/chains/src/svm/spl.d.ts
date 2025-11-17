import { PublicKey, TransactionInstruction } from '@solana/web3.js';
import { SVMClient } from './client';
export declare class SPLHandler {
    private client;
    constructor(client: SVMClient);
    getBalance(tokenAddress: string, address: string, tokenProgram?: PublicKey): Promise<bigint>;
    createTransferInstruction(tokenAddress: string, from: string, to: string, amount: bigint, tokenProgram?: PublicKey): Promise<TransactionInstruction[]>;
    transfer(tokenAddress: string, to: string, amount: bigint, tokenProgram?: PublicKey): Promise<string>;
    getTokenAccountInfo(tokenAddress: string, address: string): Promise<any>;
    createAssociatedTokenAccount(tokenAddress: string, owner: string, tokenProgram?: PublicKey): Promise<string>;
}
//# sourceMappingURL=spl.d.ts.map