import { EventEmitter } from 'events';
export interface CacheEntry<T = any> {
    key: string;
    value: T;
    expiresAt: number;
    createdAt: number;
    lastAccessedAt: number;
    accessCount: number;
    size: number;
}
export interface CacheConfig {
    maxSize: number;
    defaultTTL: number;
    enableCompression: boolean;
    compressionThreshold: number;
    enableStats: boolean;
    warmer?: () => Promise<Array<{
        key: string;
        value: any;
        ttl?: number;
    }>>;
}
export interface CacheStats {
    hits: number;
    misses: number;
    hitRate: number;
    size: number;
    maxSize: number;
    memoryUsage: number;
    averageEntrySize: number;
    evictions: number;
    sets: number;
    deletes: number;
}
export declare class OptimizedCache<T = any> extends EventEmitter {
    private entries;
    private accessOrder;
    private cleanupInterval?;
    private stats;
    private config;
    constructor(config?: Partial<CacheConfig>);
    get(key: string): Promise<T | undefined>;
    set(key: string, value: T, ttl?: number): Promise<void>;
    delete(key: string): Promise<boolean>;
    clear(): Promise<void>;
    has(key: string): Promise<boolean>;
    getStats(): CacheStats;
    getEntries(): Array<CacheEntry<T>>;
    getEntryMetadata(key: string): Omit<CacheEntry<T>, 'value'> | undefined;
    private warmCache;
    private evictIfNeeded;
    private startCleanup;
    private calculateSize;
    private compress;
    private decompress;
    private recordHit;
    private recordMiss;
    private updateHitRate;
    private updateAverageEntrySize;
    close(): Promise<void>;
}
export declare class DistributedCache<T = any> extends OptimizedCache<T> {
    constructor(config?: Partial<CacheConfig> & {
        redisUrl?: string;
        redisClient?: any;
    });
}
export declare class PaymentCache extends OptimizedCache {
    constructor(config?: Partial<CacheConfig>);
    static createPaymentKey(payload: any, requirements: any): string;
    cachePaymentResult(payload: any, requirements: any, result: any, isSuccessful: boolean): Promise<void>;
    getPaymentResult(payload: any, requirements: any): Promise<any | undefined>;
}
//# sourceMappingURL=cache.d.ts.map