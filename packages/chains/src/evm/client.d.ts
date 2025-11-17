import { PublicClient, WalletClient, Chain, Account, Transport } from 'viem';
import { ChainClient, ChainInfo, TransactionReceipt, Transaction, ChainProviderConfig, Signer } from '@finai/core';
export declare class EVMClient implements ChainClient, Signer {
    private publicClient;
    private walletClient?;
    private chainInfo;
    constructor(chainInfo: ChainInfo, providerConfig: ChainProviderConfig, privateKey?: `0x${string}`);
    getChainInfo(): Promise<ChainInfo>;
    getBlockNumber(): Promise<number>;
    getBalance(address: string, token?: string): Promise<bigint>;
    estimateGas(tx: any): Promise<bigint>;
    sendTransaction(tx: any): Promise<string>;
    waitForTransaction(hash: string, confirmations?: number): Promise<TransactionReceipt>;
    getTransaction(hash: string): Promise<Transaction | null>;
    isValidAddress(address: string): boolean;
    getPublicClient(): PublicClient;
    getWalletClient(): WalletClient<Transport, Chain, Account> | undefined;
    hasWallet(): boolean;
    getAddress(): Promise<string>;
    signMessage(message: string): Promise<string>;
    signTransaction(tx: any): Promise<any>;
    signTypedData(domain: any, types: any, value: any): Promise<string>;
}
//# sourceMappingURL=client.d.ts.map