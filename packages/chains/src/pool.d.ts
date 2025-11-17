import { EventEmitter } from 'events';
import { ChainClient, ConnectionPoolConfig, HealthCheckResult } from '@finai/core';
export declare class OptimizedPool<T> {
    private createFn;
    private destroyFn;
    private validateFn;
    private config;
    private items;
    private borrowed;
    private waitingQueue;
    private closed;
    private stats;
    private isPreWarming;
    private preWarmInterval?;
    constructor(createFn: () => Promise<T>, destroyFn: (item: T) => Promise<void>, validateFn: (item: T) => Promise<boolean>, config: {
        min: number;
        max: number;
        idleTimeout: number;
        acquireTimeout: number;
        healthCheckInterval: number;
    });
    private startPreWarming;
    private ensureMinimumConnections;
    borrow(): Promise<T>;
    private processQueue;
    return(item: T): Promise<void>;
    getStats(): {
        total: number;
        idle: number;
        borrowed: number;
        waiting: number;
        healthy: number;
        unhealthy: number;
        averageWaitTime: number;
        totalCreated: number;
        totalDestroyed: number;
        totalBorrowed: number;
        totalReturned: number;
        totalTimeouts: number;
        totalErrors: number;
        items: {
            age: number;
            lastUsed: number;
            useCount: number;
            isHealthy: boolean;
            consecutiveFailures: number;
        }[];
    };
    performHealthCheck(): Promise<void>;
    close(): Promise<void>;
    private destroyItem;
    private cleanupIdleConnections;
}
export declare class ChainConnectionPool extends EventEmitter {
    private chainId;
    private clientFactory;
    private config;
    private pool;
    private healthCheckInterval?;
    private circuitBreaker;
    constructor(chainId: string, clientFactory: () => Promise<ChainClient>, config: ConnectionPoolConfig);
    borrow(): Promise<ChainClient>;
    return(client: ChainClient): void;
    getStats(): {
        circuitBreaker: {
            failures: number;
            lastFailureTime: number;
            state: "closed" | "open" | "half-open";
            nextAttemptTime: number;
        };
        total: number;
        idle: number;
        borrowed: number;
        waiting: number;
        healthy: number;
        unhealthy: number;
        averageWaitTime: number;
        totalCreated: number;
        totalDestroyed: number;
        totalBorrowed: number;
        totalReturned: number;
        totalTimeouts: number;
        totalErrors: number;
        items: {
            age: number;
            lastUsed: number;
            useCount: number;
            isHealthy: boolean;
            consecutiveFailures: number;
        }[];
        chainId: string;
    };
    checkHealth(): Promise<HealthCheckResult>;
    close(): Promise<void>;
    private recordFailure;
    private startHealthMonitoring;
    private validateClient;
    private destroyClient;
}
export declare class ConnectionPoolManager extends EventEmitter {
    private defaultConfig;
    private pools;
    constructor(defaultConfig: ConnectionPoolConfig);
    getPool(chainId: string, clientFactory: () => Promise<ChainClient>, config?: Partial<ConnectionPoolConfig>): ChainConnectionPool;
    getAllStats(): Record<string, any>;
    checkAllHealth(): Promise<Record<string, HealthCheckResult>>;
    closeAll(): Promise<void>;
    removePool(chainId: string): Promise<void>;
}
//# sourceMappingURL=pool.d.ts.map