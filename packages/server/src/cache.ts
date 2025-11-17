/**
 * High-Performance Caching System
 *
 * Advanced caching with TTL, LRU eviction, distributed support, and performance monitoring.
 */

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
  /** Maximum number of entries */
  maxSize: number;

  /** Default TTL in seconds */
  defaultTTL: number;

  /** Enable compression for large values */
  enableCompression: boolean;

  /** Compression threshold in bytes */
  compressionThreshold: number;

  /** Enable statistics collection */
  enableStats: boolean;

  /** Cache warming function */
  warmer?: () => Promise<Array<{ key: string; value: any; ttl?: number }>>;
}

export interface CacheStats {
  /** Total cache hits */
  hits: number;

  /** Total cache misses */
  misses: number;

  /** Hit rate percentage */
  hitRate: number;

  /** Current number of entries */
  size: number;

  /** Maximum cache size */
  maxSize: number;

  /** Total memory usage in bytes */
  memoryUsage: number;

  /** Average entry size in bytes */
  averageEntrySize: number;

  /** Cache evictions count */
  evictions: number;

  /** Sets operations count */
  sets: number;

  /** Deletes operations count */
  deletes: number;
}

/**
 * High-Performance In-Memory Cache
 *
 * Features:
 * - LRU eviction policy
 * - TTL support with cleanup
 * - Memory usage tracking
 * - Compression for large values
 * - Cache warming
 * - Performance statistics
 * - Event-driven architecture
 */
export class OptimizedCache<T = any> extends EventEmitter {
  private entries = new Map<string, CacheEntry<T>>();
  private accessOrder = new Set<string>();
  private cleanupInterval?: NodeJS.Timeout;
  private stats: CacheStats;
  private config: CacheConfig;

  constructor(config: Partial<CacheConfig> = {}) {
    super();

    this.config = {
      maxSize: 1000,
      defaultTTL: 300, // 5 minutes
      enableCompression: true,
      compressionThreshold: 1024, // 1KB
      enableStats: true,
      ...config,
    };

    this.stats = {
      hits: 0,
      misses: 0,
      hitRate: 0,
      size: 0,
      maxSize: this.config.maxSize,
      memoryUsage: 0,
      averageEntrySize: 0,
      evictions: 0,
      sets: 0,
      deletes: 0,
    };

    // Start cleanup interval
    this.startCleanup();

    // Warm cache if warmer provided
    if (this.config.warmer) {
      this.warmCache();
    }
  }

  /**
   * Get value from cache
   */
  async get(key: string): Promise<T | undefined> {
    const entry = this.entries.get(key);

    if (!entry) {
      this.recordMiss();
      return undefined;
    }

    // Check if expired
    if (Date.now() > entry.expiresAt) {
      await this.delete(key);
      this.recordMiss();
      return undefined;
    }

    // Update access metadata
    entry.lastAccessedAt = Date.now();
    entry.accessCount++;

    // Move to end of access order (most recently used)
    this.accessOrder.delete(key);
    this.accessOrder.add(key);

    this.recordHit();
    this.emit('hit', { key, entry });

    // Decompress if necessary
    return await this.decompress(entry.value);
  }

  /**
   * Set value in cache with optional TTL
   */
  async set(key: string, value: T, ttl?: number): Promise<void> {
    const now = Date.now();
    const expiresAt = now + (ttl || this.config.defaultTTL) * 1000;

    // Calculate entry size
    const size = this.calculateSize(value);

    // Check if we need to evict entries
    if (!this.entries.has(key)) {
      await this.evictIfNeeded(size);
    }

    // Compress if enabled and above threshold
    let finalValue = value;
    let finalSize = size;

    if (this.config.enableCompression && size > this.config.compressionThreshold) {
      const compressed = await this.compress(value);
      if (compressed) {
        finalValue = compressed as T;
        finalSize = this.calculateSize(finalValue);
      }
    }

    const entry: CacheEntry<T> = {
      key,
      value: finalValue,
      expiresAt,
      createdAt: now,
      lastAccessedAt: now,
      accessCount: 0,
      size: finalSize,
    };

    // Update or add entry
    const existingEntry = this.entries.get(key);
    if (existingEntry) {
      this.stats.memoryUsage -= existingEntry.size;
      this.accessOrder.delete(key);
    }

    this.entries.set(key, entry);
    this.accessOrder.add(key);
    this.stats.memoryUsage += finalSize;
    this.stats.sets++;
    this.stats.size = this.entries.size;
    this.updateAverageEntrySize();

    this.emit('set', { key, entry });
  }

  /**
   * Delete entry from cache
   */
  async delete(key: string): Promise<boolean> {
    const entry = this.entries.get(key);

    if (!entry) {
      return false;
    }

    this.entries.delete(key);
    this.accessOrder.delete(key);
    this.stats.memoryUsage -= entry.size;
    this.stats.size = this.entries.size;
    this.stats.deletes++;
    this.updateAverageEntrySize();

    this.emit('delete', { key, entry });
    return true;
  }

  /**
   * Clear all entries
   */
  async clear(): Promise<void> {
    const entries = Array.from(this.entries.values());

    this.entries.clear();
    this.accessOrder.clear();
    this.stats.memoryUsage = 0;
    this.stats.size = 0;
    this.stats.evictions = 0;
    this.stats.sets = 0;
    this.stats.deletes = 0;
    this.stats.hits = 0;
    this.stats.misses = 0;
    this.stats.hitRate = 0;

    this.emit('clear', { entries });
  }

  /**
   * Check if key exists and is not expired
   */
  async has(key: string): Promise<boolean> {
    const entry = this.entries.get(key);
    return entry ? Date.now() <= entry.expiresAt : false;
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    return { ...this.stats };
  }

  /**
   * Get all cache entries (for debugging)
   */
  getEntries(): Array<CacheEntry<T>> {
    return Array.from(this.entries.values());
  }

  /**
   * Get entry metadata without value
   */
  getEntryMetadata(key: string): Omit<CacheEntry<T>, 'value'> | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;

    const { value, ...metadata } = entry;
    return metadata;
  }

  /**
   * Warm cache with initial data
   */
  private async warmCache(): Promise<void> {
    try {
      if (!this.config.warmer) return;

      const data = await this.config.warmer();

      for (const item of data) {
        await this.set(item.key, item.value, item.ttl);
      }

      this.emit('warmed', { entriesCount: data.length });
    } catch (error) {
      console.warn('Cache warming failed:', error);
      this.emit('warmError', { error });
    }
  }

  /**
   * Evict entries if cache is full
   */
  private async evictIfNeeded(newEntrySize: number): Promise<void> {
    while (this.entries.size >= this.config.maxSize ||
           (this.stats.memoryUsage + newEntrySize) > this.config.maxSize * 1024 * 1024) { // 1MB per entry estimate

      // LRU eviction - remove least recently used
      const lruKey = this.accessOrder.values().next().value;
      if (!lruKey) break;

      const entry = this.entries.get(lruKey);
      if (entry) {
        await this.delete(lruKey);
        this.stats.evictions++;
        this.emit('evict', { key: lruKey, entry });
      }
    }
  }

  /**
   * Start cleanup interval for expired entries
   */
  private startCleanup(): void {
    this.cleanupInterval = setInterval(async () => {
      const now = Date.now();
      const expiredKeys: string[] = [];

      for (const [key, entry] of this.entries) {
        if (now > entry.expiresAt) {
          expiredKeys.push(key);
        }
      }

      for (const key of expiredKeys) {
        await this.delete(key);
      }

      if (expiredKeys.length > 0) {
        this.emit('cleanup', { expiredKeys: expiredKeys.length });
      }
    }, 60000); // Clean up every minute
  }

  /**
   * Calculate approximate memory size of value
   */
  private calculateSize(value: any): number {
    try {
      // Rough estimation
      const str = JSON.stringify(value);
      return str.length * 2; // UTF-16 encoding
    } catch {
      return 1000; // Fallback size
    }
  }

  /**
   * Compress large values using built-in compression
   */
  private async compress(value: T): Promise<T | null> {
    try {
      // Use built-in zlib for compression
      const zlib = await import('zlib');
      const jsonString = JSON.stringify(value);
      const compressed = zlib.gzipSync(jsonString);

      // Return compressed data with metadata
      return {
        _compressed: true,
        _originalType: typeof value,
        data: compressed.toString('base64'),
      } as T;
    } catch (error) {
      // If compression fails, return null to skip compression
      console.warn('Cache compression failed:', error);
      return null;
    }
  }

  /**
   * Decompress values if they were compressed
   */
  private async decompress(value: T): Promise<T> {
    try {
      // Check if value was compressed
      if (typeof value === 'object' && value !== null && (value as any)._compressed) {
        const compressedObj = value as any;
        const zlib = await import('zlib');
        const compressedBuffer = Buffer.from(compressedObj.data, 'base64');
        const decompressed = zlib.gunzipSync(compressedBuffer);
        const jsonString = decompressed.toString();

        return JSON.parse(jsonString);
      }

      return value;
    } catch (error) {
      console.warn('Cache decompression failed:', error);
      return value;
    }
  }

  /**
   * Record cache hit
   */
  private recordHit(): void {
    if (!this.config.enableStats) return;

    this.stats.hits++;
    this.updateHitRate();
  }

  /**
   * Record cache miss
   */
  private recordMiss(): void {
    if (!this.config.enableStats) return;

    this.stats.misses++;
    this.updateHitRate();
  }

  /**
   * Update hit rate
   */
  private updateHitRate(): void {
    const total = this.stats.hits + this.stats.misses;
    this.stats.hitRate = total > 0 ? (this.stats.hits / total) * 100 : 0;
  }

  /**
   * Update average entry size
   */
  private updateAverageEntrySize(): void {
    this.stats.averageEntrySize = this.stats.size > 0
      ? this.stats.memoryUsage / this.stats.size
      : 0;
  }

  /**
   * Close cache and cleanup resources
   */
  async close(): Promise<void> {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }

    await this.clear();
    this.emit('close');
  }
}

/**
 * Distributed Cache with Redis support
 *
 * Extends OptimizedCache with Redis backing for distributed scenarios.
 */
export class DistributedCache<T = any> extends OptimizedCache<T> {
  constructor(
    config: Partial<CacheConfig> & {
      redisUrl?: string;
      redisClient?: any; // Redis client instance
    } = {}
  ) {
    super(config);

    // TODO: Implement Redis integration
    // For now, falls back to in-memory cache
    console.warn('Distributed cache not yet implemented, using in-memory cache');
  }
}

/**
 * Payment-specific Cache
 *
 * Optimized cache for payment verification results with intelligent TTL management.
 */
export class PaymentCache extends OptimizedCache {
  constructor(config: Partial<CacheConfig> = {}) {
    super({
      maxSize: 5000, // Higher limit for payment verifications
      defaultTTL: 600, // 10 minutes for payment results
      enableCompression: true,
      enableStats: true,
      ...config,
    });
  }

  /**
   * Create payment-specific cache key
   */
  static createPaymentKey(payload: any, requirements: any): string {
    // Create deterministic key based on payment data
    const data = JSON.stringify({
      x402Version: payload.x402Version,
      scheme: payload.scheme,
      network: payload.network,
      amount: requirements.maxAmountRequired,
      asset: requirements.asset,
      payTo: requirements.payTo,
      timestamp: Math.floor(Date.now() / (5 * 60 * 1000)), // 5-minute windows
    });

    // Simple hash for cache key
    let hash = 0;
    for (let i = 0; i < data.length; i++) {
      const char = data.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }

    return `payment:${Math.abs(hash)}`;
  }

  /**
   * Cache payment verification result with adaptive TTL
   */
  async cachePaymentResult(
    payload: any,
    requirements: any,
    result: any,
    isSuccessful: boolean
  ): Promise<void> {
    const key = PaymentCache.createPaymentKey(payload, requirements);

    // Adaptive TTL based on result
    const ttl = isSuccessful ? 600 : 60; // 10 min for success, 1 min for failures

    await this.set(key, result, ttl);
  }

  /**
   * Get cached payment result
   */
  async getPaymentResult(payload: any, requirements: any): Promise<any | undefined> {
    const key = PaymentCache.createPaymentKey(payload, requirements);
    return this.get(key);
  }
}
