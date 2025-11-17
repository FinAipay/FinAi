import { Connection, Keypair, TransactionInstruction } from '@solana/web3.js';
import { ChainClient, ChainInfo, TransactionReceipt, Transaction, ChainProviderConfig, Signer } from '@finai/core';
export declare class SVMClient implements ChainClient, Signer {
    private connection;
    private wallet?;
    private chainInfo;
    constructor(chainInfo: ChainInfo, providerConfig: ChainProviderConfig, privateKey?: string);
    getChainInfo(): Promise<ChainInfo>;
    getBlockNumber(): Promise<number>;
    getBalance(address: string, token?: string): Promise<bigint>;
    estimateGas(tx: any): Promise<bigint>;
    sendTransaction(tx: any): Promise<string>;
    waitForTransaction(hash: string, confirmations?: number): Promise<TransactionReceipt>;
    getTransaction(hash: string): Promise<Transaction | null>;
    isValidAddress(address: string): boolean;
    getConnection(): Connection;
    getWallet(): Keypair | undefined;
    hasWallet(): boolean;
    getAddress(): Promise<string>;
    signMessage(message: string): Promise<string>;
    signTransaction(tx: any): Promise<any>;
    signTypedData(domain: any, types: any, value: any): Promise<string>;
    createSOLTransferInstruction(from: string, to: string, amount: bigint): TransactionInstruction;
    createAssociatedTokenAccountInstruction(tokenAddress: string, owner: string, payer: string): Promise<TransactionInstruction>;
    createComputeBudgetInstruction(computeUnits?: number, priorityFee?: number): TransactionInstruction[];
}
//# sourceMappingURL=client.d.ts.map