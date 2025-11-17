import { z } from 'zod';
export declare const CHAIN_TYPES: readonly ["evm", "svm"];
export type ChainType = typeof CHAIN_TYPES[number];
export declare const TOKEN_STANDARDS: readonly ["native", "erc20", "erc721", "erc1155", "spl", "spl2022"];
export type TokenStandard = typeof TOKEN_STANDARDS[number];
export declare const ChainInfoSchema: z.ZodObject<{
    id: z.ZodString;
    name: z.ZodString;
    type: z.ZodEnum<["evm", "svm"]>;
    nativeCurrency: z.ZodObject<{
        name: z.ZodString;
        symbol: z.ZodString;
        decimals: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        symbol: string;
        name: string;
        decimals: number;
    }, {
        symbol: string;
        name: string;
        decimals: number;
    }>;
    rpcUrls: z.ZodArray<z.ZodString, "many">;
    backupRpcUrls: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    chainId: z.ZodOptional<z.ZodNumber>;
    blockExplorerUrl: z.ZodOptional<z.ZodString>;
    testnet: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
}, "strip", z.ZodTypeAny, {
    name: string;
    type: "evm" | "svm";
    id: string;
    nativeCurrency: {
        symbol: string;
        name: string;
        decimals: number;
    };
    rpcUrls: string[];
    testnet: boolean;
    backupRpcUrls?: string[] | undefined;
    chainId?: number | undefined;
    blockExplorerUrl?: string | undefined;
}, {
    name: string;
    type: "evm" | "svm";
    id: string;
    nativeCurrency: {
        symbol: string;
        name: string;
        decimals: number;
    };
    rpcUrls: string[];
    backupRpcUrls?: string[] | undefined;
    chainId?: number | undefined;
    blockExplorerUrl?: string | undefined;
    testnet?: boolean | undefined;
}>;
export type ChainInfo = z.infer<typeof ChainInfoSchema>;
export declare const TokenInfoSchema: z.ZodObject<{
    address: z.ZodString;
    name: z.ZodString;
    symbol: z.ZodString;
    decimals: z.ZodNumber;
    standard: z.ZodEnum<["native", "erc20", "erc721", "erc1155", "spl", "spl2022"]>;
    chainId: z.ZodString;
    logoURI: z.ZodOptional<z.ZodString>;
    tags: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    extensions: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
}, "strip", z.ZodTypeAny, {
    symbol: string;
    name: string;
    decimals: number;
    chainId: string;
    address: string;
    standard: "native" | "erc20" | "erc721" | "erc1155" | "spl" | "spl2022";
    logoURI?: string | undefined;
    tags?: string[] | undefined;
    extensions?: Record<string, any> | undefined;
}, {
    symbol: string;
    name: string;
    decimals: number;
    chainId: string;
    address: string;
    standard: "native" | "erc20" | "erc721" | "erc1155" | "spl" | "spl2022";
    logoURI?: string | undefined;
    tags?: string[] | undefined;
    extensions?: Record<string, any> | undefined;
}>;
export type TokenInfo = z.infer<typeof TokenInfoSchema>;
export declare const TransactionReceiptSchema: z.ZodObject<{
    transactionHash: z.ZodString;
    blockNumber: z.ZodUnion<[z.ZodString, z.ZodNumber]>;
    blockHash: z.ZodString;
    status: z.ZodUnion<[z.ZodString, z.ZodNumber]>;
    gasUsed: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
    effectiveGasPrice: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
    logs: z.ZodOptional<z.ZodArray<z.ZodRecord<z.ZodString, z.ZodAny>, "many">>;
}, "strip", z.ZodTypeAny, {
    status: string | number;
    transactionHash: string;
    blockNumber: string | number;
    blockHash: string;
    gasUsed?: string | number | undefined;
    effectiveGasPrice?: string | number | undefined;
    logs?: Record<string, any>[] | undefined;
}, {
    status: string | number;
    transactionHash: string;
    blockNumber: string | number;
    blockHash: string;
    gasUsed?: string | number | undefined;
    effectiveGasPrice?: string | number | undefined;
    logs?: Record<string, any>[] | undefined;
}>;
export type TransactionReceipt = z.infer<typeof TransactionReceiptSchema>;
export declare const TransactionSchema: z.ZodObject<{
    hash: z.ZodOptional<z.ZodString>;
    from: z.ZodString;
    to: z.ZodOptional<z.ZodString>;
    value: z.ZodUnion<[z.ZodString, z.ZodNumber]>;
    data: z.ZodOptional<z.ZodString>;
    gasLimit: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
    gasPrice: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
    maxFeePerGas: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
    maxPriorityFeePerGas: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
    nonce: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
}, "strip", z.ZodTypeAny, {
    value: string | number;
    from: string;
    data?: string | undefined;
    hash?: string | undefined;
    to?: string | undefined;
    gasLimit?: string | number | undefined;
    gasPrice?: string | number | undefined;
    maxFeePerGas?: string | number | undefined;
    maxPriorityFeePerGas?: string | number | undefined;
    nonce?: string | number | undefined;
}, {
    value: string | number;
    from: string;
    data?: string | undefined;
    hash?: string | undefined;
    to?: string | undefined;
    gasLimit?: string | number | undefined;
    gasPrice?: string | number | undefined;
    maxFeePerGas?: string | number | undefined;
    maxPriorityFeePerGas?: string | number | undefined;
    nonce?: string | number | undefined;
}>;
export type Transaction = z.infer<typeof TransactionSchema>;
export interface ChainClient {
    getChainInfo(): Promise<ChainInfo>;
    getBlockNumber(): Promise<number>;
    getBalance(address: string, token?: string): Promise<bigint>;
    estimateGas(tx: any): Promise<bigint>;
    sendTransaction(tx: any): Promise<string>;
    waitForTransaction(hash: string, confirmations?: number): Promise<TransactionReceipt>;
    getTransaction(hash: string): Promise<Transaction | null>;
    isValidAddress(address: string): boolean;
}
export interface Signer {
    getAddress(): Promise<string>;
    signMessage(message: string): Promise<string>;
    signTransaction(tx: any): Promise<any>;
    signTypedData?(domain: any, types: any, value: any): Promise<string>;
}
export declare const ChainProviderConfigSchema: z.ZodObject<{
    rpcUrl: z.ZodString;
    backupRpcUrls: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    timeout: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    retries: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
}, "strip", z.ZodTypeAny, {
    rpcUrl: string;
    timeout: number;
    retries: number;
    backupRpcUrls?: string[] | undefined;
}, {
    rpcUrl: string;
    backupRpcUrls?: string[] | undefined;
    timeout?: number | undefined;
    retries?: number | undefined;
}>;
export type ChainProviderConfig = z.infer<typeof ChainProviderConfigSchema>;
export interface ChainProvider {
    getClient(): ChainClient;
    getSigner?(): Signer;
    isHealthy(): Promise<boolean>;
    close(): Promise<void>;
}
export interface ChainRegistry {
    registerChain(chainInfo: ChainInfo, provider?: ChainProvider): void;
    getChainInfo(chainId: string): ChainInfo | undefined;
    getClient(chainId: string): ChainClient;
    getAllChains(): ChainInfo[];
    hasChain(chainId: string): boolean;
    unregisterChain(chainId: string): void;
}
export interface TokenRegistry {
    registerToken(tokenInfo: TokenInfo): void;
    getToken(chainId: string, tokenAddress: string): TokenInfo | undefined;
    getTokensByChain(chainId: string): TokenInfo[];
    getNativeToken(chainId: string): TokenInfo | undefined;
    searchTokens(query: string, chainId?: string): TokenInfo[];
}
export declare const ConnectionPoolConfigSchema: z.ZodObject<{
    minConnections: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    maxConnections: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    idleTimeout: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    acquireTimeout: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    healthCheckInterval: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
}, "strip", z.ZodTypeAny, {
    minConnections: number;
    maxConnections: number;
    idleTimeout: number;
    acquireTimeout: number;
    healthCheckInterval: number;
}, {
    minConnections?: number | undefined;
    maxConnections?: number | undefined;
    idleTimeout?: number | undefined;
    acquireTimeout?: number | undefined;
    healthCheckInterval?: number | undefined;
}>;
export type ConnectionPoolConfig = z.infer<typeof ConnectionPoolConfigSchema>;
export interface ConnectionPool {
    borrow(): Promise<ChainClient>;
    return(client: ChainClient): void;
    getStats(): {
        total: number;
        idle: number;
        borrowed: number;
        pending: number;
    };
    close(): Promise<void>;
}
export declare const HealthCheckResultSchema: z.ZodObject<{
    status: z.ZodEnum<["pass", "fail", "warn"]>;
    message: z.ZodOptional<z.ZodString>;
    timestamp: z.ZodOptional<z.ZodDate>;
    duration: z.ZodOptional<z.ZodNumber>;
    details: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
}, "strip", z.ZodTypeAny, {
    status: "pass" | "fail" | "warn";
    message?: string | undefined;
    timestamp?: Date | undefined;
    duration?: number | undefined;
    details?: Record<string, any> | undefined;
}, {
    status: "pass" | "fail" | "warn";
    message?: string | undefined;
    timestamp?: Date | undefined;
    duration?: number | undefined;
    details?: Record<string, any> | undefined;
}>;
export type HealthCheckResult = z.infer<typeof HealthCheckResultSchema>;
export interface HealthChecker {
    check(): Promise<HealthCheckResult>;
    getHistory(): HealthCheckResult[];
}
export declare const ChainSchemas: {
    readonly ChainInfo: z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
        type: z.ZodEnum<["evm", "svm"]>;
        nativeCurrency: z.ZodObject<{
            name: z.ZodString;
            symbol: z.ZodString;
            decimals: z.ZodNumber;
        }, "strip", z.ZodTypeAny, {
            symbol: string;
            name: string;
            decimals: number;
        }, {
            symbol: string;
            name: string;
            decimals: number;
        }>;
        rpcUrls: z.ZodArray<z.ZodString, "many">;
        backupRpcUrls: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        chainId: z.ZodOptional<z.ZodNumber>;
        blockExplorerUrl: z.ZodOptional<z.ZodString>;
        testnet: z.ZodDefault<z.ZodOptional<z.ZodBoolean>>;
    }, "strip", z.ZodTypeAny, {
        name: string;
        type: "evm" | "svm";
        id: string;
        nativeCurrency: {
            symbol: string;
            name: string;
            decimals: number;
        };
        rpcUrls: string[];
        testnet: boolean;
        backupRpcUrls?: string[] | undefined;
        chainId?: number | undefined;
        blockExplorerUrl?: string | undefined;
    }, {
        name: string;
        type: "evm" | "svm";
        id: string;
        nativeCurrency: {
            symbol: string;
            name: string;
            decimals: number;
        };
        rpcUrls: string[];
        backupRpcUrls?: string[] | undefined;
        chainId?: number | undefined;
        blockExplorerUrl?: string | undefined;
        testnet?: boolean | undefined;
    }>;
    readonly TokenInfo: z.ZodObject<{
        address: z.ZodString;
        name: z.ZodString;
        symbol: z.ZodString;
        decimals: z.ZodNumber;
        standard: z.ZodEnum<["native", "erc20", "erc721", "erc1155", "spl", "spl2022"]>;
        chainId: z.ZodString;
        logoURI: z.ZodOptional<z.ZodString>;
        tags: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        extensions: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
    }, "strip", z.ZodTypeAny, {
        symbol: string;
        name: string;
        decimals: number;
        chainId: string;
        address: string;
        standard: "native" | "erc20" | "erc721" | "erc1155" | "spl" | "spl2022";
        logoURI?: string | undefined;
        tags?: string[] | undefined;
        extensions?: Record<string, any> | undefined;
    }, {
        symbol: string;
        name: string;
        decimals: number;
        chainId: string;
        address: string;
        standard: "native" | "erc20" | "erc721" | "erc1155" | "spl" | "spl2022";
        logoURI?: string | undefined;
        tags?: string[] | undefined;
        extensions?: Record<string, any> | undefined;
    }>;
    readonly TransactionReceipt: z.ZodObject<{
        transactionHash: z.ZodString;
        blockNumber: z.ZodUnion<[z.ZodString, z.ZodNumber]>;
        blockHash: z.ZodString;
        status: z.ZodUnion<[z.ZodString, z.ZodNumber]>;
        gasUsed: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
        effectiveGasPrice: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
        logs: z.ZodOptional<z.ZodArray<z.ZodRecord<z.ZodString, z.ZodAny>, "many">>;
    }, "strip", z.ZodTypeAny, {
        status: string | number;
        transactionHash: string;
        blockNumber: string | number;
        blockHash: string;
        gasUsed?: string | number | undefined;
        effectiveGasPrice?: string | number | undefined;
        logs?: Record<string, any>[] | undefined;
    }, {
        status: string | number;
        transactionHash: string;
        blockNumber: string | number;
        blockHash: string;
        gasUsed?: string | number | undefined;
        effectiveGasPrice?: string | number | undefined;
        logs?: Record<string, any>[] | undefined;
    }>;
    readonly Transaction: z.ZodObject<{
        hash: z.ZodOptional<z.ZodString>;
        from: z.ZodString;
        to: z.ZodOptional<z.ZodString>;
        value: z.ZodUnion<[z.ZodString, z.ZodNumber]>;
        data: z.ZodOptional<z.ZodString>;
        gasLimit: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
        gasPrice: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
        maxFeePerGas: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
        maxPriorityFeePerGas: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
        nonce: z.ZodOptional<z.ZodUnion<[z.ZodString, z.ZodNumber]>>;
    }, "strip", z.ZodTypeAny, {
        value: string | number;
        from: string;
        data?: string | undefined;
        hash?: string | undefined;
        to?: string | undefined;
        gasLimit?: string | number | undefined;
        gasPrice?: string | number | undefined;
        maxFeePerGas?: string | number | undefined;
        maxPriorityFeePerGas?: string | number | undefined;
        nonce?: string | number | undefined;
    }, {
        value: string | number;
        from: string;
        data?: string | undefined;
        hash?: string | undefined;
        to?: string | undefined;
        gasLimit?: string | number | undefined;
        gasPrice?: string | number | undefined;
        maxFeePerGas?: string | number | undefined;
        maxPriorityFeePerGas?: string | number | undefined;
        nonce?: string | number | undefined;
    }>;
    readonly ChainProviderConfig: z.ZodObject<{
        rpcUrl: z.ZodString;
        backupRpcUrls: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        timeout: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
        retries: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    }, "strip", z.ZodTypeAny, {
        rpcUrl: string;
        timeout: number;
        retries: number;
        backupRpcUrls?: string[] | undefined;
    }, {
        rpcUrl: string;
        backupRpcUrls?: string[] | undefined;
        timeout?: number | undefined;
        retries?: number | undefined;
    }>;
    readonly ConnectionPoolConfig: z.ZodObject<{
        minConnections: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
        maxConnections: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
        idleTimeout: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
        acquireTimeout: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
        healthCheckInterval: z.ZodDefault<z.ZodOptional<z.ZodNumber>>;
    }, "strip", z.ZodTypeAny, {
        minConnections: number;
        maxConnections: number;
        idleTimeout: number;
        acquireTimeout: number;
        healthCheckInterval: number;
    }, {
        minConnections?: number | undefined;
        maxConnections?: number | undefined;
        idleTimeout?: number | undefined;
        acquireTimeout?: number | undefined;
        healthCheckInterval?: number | undefined;
    }>;
    readonly HealthCheckResult: z.ZodObject<{
        status: z.ZodEnum<["pass", "fail", "warn"]>;
        message: z.ZodOptional<z.ZodString>;
        timestamp: z.ZodOptional<z.ZodDate>;
        duration: z.ZodOptional<z.ZodNumber>;
        details: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodAny>>;
    }, "strip", z.ZodTypeAny, {
        status: "pass" | "fail" | "warn";
        message?: string | undefined;
        timestamp?: Date | undefined;
        duration?: number | undefined;
        details?: Record<string, any> | undefined;
    }, {
        status: "pass" | "fail" | "warn";
        message?: string | undefined;
        timestamp?: Date | undefined;
        duration?: number | undefined;
        details?: Record<string, any> | undefined;
    }>;
};
//# sourceMappingURL=chains.d.ts.map