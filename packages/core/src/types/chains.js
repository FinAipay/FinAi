import { z } from 'zod';
export const CHAIN_TYPES = ['evm', 'svm'];
export const TOKEN_STANDARDS = [
    'native',
    'erc20',
    'erc721',
    'erc1155',
    'spl',
    'spl2022',
];
export const ChainInfoSchema = z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    type: z.enum(CHAIN_TYPES),
    nativeCurrency: z.object({
        name: z.string(),
        symbol: z.string(),
        decimals: z.number().int().min(0).max(18),
    }),
    rpcUrls: z.array(z.string().url()),
    backupRpcUrls: z.array(z.string().url()).optional(),
    chainId: z.number().int().positive().optional(),
    blockExplorerUrl: z.string().url().optional(),
    testnet: z.boolean().optional().default(false),
});
export const TokenInfoSchema = z.object({
    address: z.string().min(1),
    name: z.string().min(1),
    symbol: z.string().min(1),
    decimals: z.number().int().min(0).max(18),
    standard: z.enum(TOKEN_STANDARDS),
    chainId: z.string().min(1),
    logoURI: z.string().url().optional(),
    tags: z.array(z.string()).optional(),
    extensions: z.record(z.any()).optional(),
});
export const TransactionReceiptSchema = z.object({
    transactionHash: z.string(),
    blockNumber: z.union([z.string(), z.number()]),
    blockHash: z.string(),
    status: z.union([z.string(), z.number()]),
    gasUsed: z.union([z.string(), z.number()]).optional(),
    effectiveGasPrice: z.union([z.string(), z.number()]).optional(),
    logs: z.array(z.record(z.any())).optional(),
});
export const TransactionSchema = z.object({
    hash: z.string().optional(),
    from: z.string(),
    to: z.string().optional(),
    value: z.union([z.string(), z.number()]),
    data: z.string().optional(),
    gasLimit: z.union([z.string(), z.number()]).optional(),
    gasPrice: z.union([z.string(), z.number()]).optional(),
    maxFeePerGas: z.union([z.string(), z.number()]).optional(),
    maxPriorityFeePerGas: z.union([z.string(), z.number()]).optional(),
    nonce: z.union([z.string(), z.number()]).optional(),
});
export const ChainProviderConfigSchema = z.object({
    rpcUrl: z.string().url(),
    backupRpcUrls: z.array(z.string().url()).optional(),
    timeout: z.number().int().positive().optional().default(30000),
    retries: z.number().int().min(0).optional().default(3),
});
export const ConnectionPoolConfigSchema = z.object({
    minConnections: z.number().int().min(0).optional().default(1),
    maxConnections: z.number().int().min(1).optional().default(10),
    idleTimeout: z.number().int().min(0).optional().default(30000),
    acquireTimeout: z.number().int().min(0).optional().default(60000),
    healthCheckInterval: z.number().int().min(0).optional().default(30000),
});
export const HealthCheckResultSchema = z.object({
    status: z.enum(['pass', 'fail', 'warn']),
    message: z.string().optional(),
    timestamp: z.date().optional(),
    duration: z.number().optional(),
    details: z.record(z.any()).optional(),
});
export const ChainSchemas = {
    ChainInfo: ChainInfoSchema,
    TokenInfo: TokenInfoSchema,
    TransactionReceipt: TransactionReceiptSchema,
    Transaction: TransactionSchema,
    ChainProviderConfig: ChainProviderConfigSchema,
    ConnectionPoolConfig: ConnectionPoolConfigSchema,
    HealthCheckResult: HealthCheckResultSchema,
};
//# sourceMappingURL=chains.js.map