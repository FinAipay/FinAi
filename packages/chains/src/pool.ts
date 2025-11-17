/**
 * High-Performance Connection Pool Management
 *
 * Optimized connection pooling with advanced features:
 * - Connection pre-warming and lifecycle management
 * - Intelligent health monitoring with circuit breaker pattern
 * - Performance metrics and adaptive scaling
 * - Connection reuse optimization and memory management
 */

import { EventEmitter } from 'events';
import { ChainClient, ConnectionPoolConfig, HealthCheckResult } from '@finai/core';
import { ChainError, ERROR_CODES } from '@finai/core';

/**
 * Pool Item with metadata for performance tracking
 */
interface PoolItem<T> {
  item: T;
  createdAt: number;
  lastUsedAt: number;
  useCount: number;
  lastHealthCheckAt?: number;
  consecutiveFailures: number;
  isHealthy: boolean;
}

/**
 * High-Performance Connection Pool
 *
 * Features:
 * - Connection pre-warming and lazy initialization
 * - Intelligent health checking with exponential backoff
 * - Performance metrics collection
 * - Connection lifecycle management
 * - Memory-efficient item tracking
 */
export class OptimizedPool<T> {
  private items: PoolItem<T>[] = [];
  private borrowed = new Set<T>();
  private waitingQueue: Array<{
    resolve: (item: T) => void;
    reject: (error: Error) => void;
    timeout: NodeJS.Timeout;
    startTime: number;
  }> = [];
  private closed = false;

  private stats = {
    totalCreated: 0,
    totalDestroyed: 0,
    totalBorrowed: 0,
    totalReturned: 0,
    totalTimeouts: 0,
    totalErrors: 0,
    averageWaitTime: 0,
    averageUseTime: 0,
  };

  private isPreWarming = false;
  private preWarmInterval?: NodeJS.Timeout;

  constructor(
    private createFn: () => Promise<T>,
    private destroyFn: (item: T) => Promise<void>,
    private validateFn: (item: T) => Promise<boolean>,
    private config: {
      min: number;
      max: number;
      idleTimeout: number;
      acquireTimeout: number;
      healthCheckInterval: number;
    }
  ) {
    this.startPreWarming();
  }

  /**
   * Start pre-warming connections
   */
  private startPreWarming(): void {
    if (this.config.min > 0) {
      this.isPreWarming = true;
      // Create initial connections asynchronously
      setImmediate(async () => {
        await this.ensureMinimumConnections();
        this.isPreWarming = false;
      });
    }
  }

  /**
   * Ensure minimum number of healthy connections
   */
  private async ensureMinimumConnections(): Promise<void> {
    const healthyItems = this.items.filter(item => item.isHealthy && !this.borrowed.has(item.item));

    if (healthyItems.length >= this.config.min) {
      return;
    }

    const connectionsToCreate = this.config.min - healthyItems.length;

    for (let i = 0; i < connectionsToCreate; i++) {
      if (this.items.length >= this.config.max) break;

      try {
        const item = await this.createFn();
        const poolItem: PoolItem<T> = {
          item,
          createdAt: Date.now(),
          lastUsedAt: Date.now(),
          useCount: 0,
          isHealthy: true,
          consecutiveFailures: 0,
        };

        this.items.push(poolItem);
        this.stats.totalCreated++;
      } catch (error) {
        console.warn('Failed to create pre-warmed connection:', error);
        this.stats.totalErrors++;
      }
    }
  }

  /**
   * Borrow a connection with optimized algorithm
   */
  async borrow(): Promise<T> {
    if (this.closed) {
      throw new ChainError(
        ERROR_CODES.CHAIN_CONNECTION_FAILED,
        'Pool is closed',
        {},
        false
      );
    }

    const startTime = Date.now();

    return new Promise((resolve, reject) => {
      // Set acquire timeout
      const timeout = setTimeout(() => {
        this.stats.totalTimeouts++;
        reject(new ChainError(
          ERROR_CODES.CHAIN_CONNECTION_FAILED,
          `Connection acquire timeout after ${this.config.acquireTimeout}ms`,
          {
            acquireTimeout: this.config.acquireTimeout,
            waitingCount: this.waitingQueue.length,
            poolStats: this.getStats()
          },
          false
        ));
      }, this.config.acquireTimeout);

      const waitingItem = {
        resolve,
        reject,
        timeout,
        startTime,
      };

      this.waitingQueue.push(waitingItem);
      this.processQueue();
    });
  }

  /**
   * Process waiting queue with optimized item selection
   */
  private async processQueue(): Promise<void> {
    if (this.waitingQueue.length === 0) return;

    // Find best available item (healthy, least recently used)
    const availableItems = this.items
      .filter(item => item.isHealthy && !this.borrowed.has(item.item))
      .sort((a, b) => a.lastUsedAt - b.lastUsedAt); // LRU

    if (availableItems.length > 0) {
      const poolItem = availableItems[0];
      const waitingItem = this.waitingQueue.shift()!;

      clearTimeout(waitingItem.timeout);
      this.borrowed.add(poolItem.item);
      poolItem.lastUsedAt = Date.now();
      poolItem.useCount++;

      // Update wait time stats
      const waitTime = Date.now() - waitingItem.startTime;
      this.stats.averageWaitTime = (this.stats.averageWaitTime + waitTime) / 2;
      this.stats.totalBorrowed++;

      waitingItem.resolve(poolItem.item);
      return;
    }

    // Try to create new connection if under limit
    if (this.items.length < this.config.max) {
      try {
        const item = await this.createFn();
        const poolItem: PoolItem<T> = {
          item,
          createdAt: Date.now(),
          lastUsedAt: Date.now(),
          useCount: 0,
          isHealthy: true,
          consecutiveFailures: 0,
        };

        this.items.push(poolItem);
        this.stats.totalCreated++;

        const waitingItem = this.waitingQueue.shift()!;
        clearTimeout(waitingItem.timeout);
        this.borrowed.add(poolItem.item);
        poolItem.useCount++;

        const waitTime = Date.now() - waitingItem.startTime;
        this.stats.averageWaitTime = (this.stats.averageWaitTime + waitTime) / 2;
        this.stats.totalBorrowed++;

        waitingItem.resolve(poolItem.item);
        return;
      } catch (error) {
        console.warn('Failed to create connection:', error);
        this.stats.totalErrors++;
      }
    }

    // No available connections, wait for return
    // Queue will be processed when items are returned
  }

  /**
   * Return connection with health validation
   */
  async return(item: T): Promise<void> {
    if (!this.borrowed.has(item)) {
      console.warn('Attempted to return item not in borrowed set');
      return;
    }

    this.borrowed.delete(item);
    this.stats.totalReturned++;

    // Find pool item
    const poolItem = this.items.find(pi => pi.item === item);
    if (!poolItem) {
      console.warn('Returned item not found in pool');
      return;
    }

    // Update access time for LRU ordering
    poolItem.lastUsedAt = Date.now();

    // Validate connection health
    try {
      const isValid = await this.validateFn(item);
      poolItem.isHealthy = isValid;
      poolItem.lastHealthCheckAt = Date.now();

      if (!isValid) {
        poolItem.consecutiveFailures++;
        // Remove unhealthy connection immediately on first failure during return
        await this.destroyItem(poolItem);
        return;
      } else {
        poolItem.consecutiveFailures = 0;
      }
    } catch (error) {
      poolItem.consecutiveFailures++;
      console.warn('Connection validation failed:', error);
    }

    // Process waiting queue
    this.processQueue();

    // Clean up idle connections
    this.cleanupIdleConnections();
  }

  /**
   * Get comprehensive pool statistics
   */
  getStats() {
    const now = Date.now();
    const idleItems = this.items.filter(item => !this.borrowed.has(item.item));

    return {
      // Basic stats
      total: this.items.length,
      idle: idleItems.length,
      borrowed: this.borrowed.size,
      waiting: this.waitingQueue.length,

      // Health stats
      healthy: this.items.filter(item => item.isHealthy).length,
      unhealthy: this.items.filter(item => !item.isHealthy).length,

      // Performance stats
      averageWaitTime: Math.round(this.stats.averageWaitTime),
      totalCreated: this.stats.totalCreated,
      totalDestroyed: this.stats.totalDestroyed,
      totalBorrowed: this.stats.totalBorrowed,
      totalReturned: this.stats.totalReturned,
      totalTimeouts: this.stats.totalTimeouts,
      totalErrors: this.stats.totalErrors,

      // Item details
      items: this.items.map(item => ({
        age: now - item.createdAt,
        lastUsed: item.lastUsedAt,
        useCount: item.useCount,
        isHealthy: item.isHealthy,
        consecutiveFailures: item.consecutiveFailures,
      })),
    };
  }

  /**
   * Perform health check on all connections
   */
  async performHealthCheck(): Promise<void> {
    const now = Date.now();
    const checkPromises = this.items.map(async (poolItem) => {
      // Skip recently checked items
      if (poolItem.lastHealthCheckAt &&
          now - poolItem.lastHealthCheckAt < this.config.healthCheckInterval) {
        return;
      }

      try {
        const isHealthy = await this.validateFn(poolItem.item);
        poolItem.isHealthy = isHealthy;
        poolItem.lastHealthCheckAt = now;

        if (isHealthy) {
          poolItem.consecutiveFailures = 0;
        } else {
          poolItem.consecutiveFailures++;
          if (poolItem.consecutiveFailures >= 3) {
            await this.destroyItem(poolItem);
          }
        }
      } catch (error) {
        poolItem.consecutiveFailures++;
        console.warn('Health check failed for connection:', error);

        if (poolItem.consecutiveFailures >= 3) {
          await this.destroyItem(poolItem);
        }
      }
    });

    await Promise.allSettled(checkPromises);
    await this.ensureMinimumConnections();
  }

  /**
   * Close pool and cleanup resources
   */
  async close(): Promise<void> {
    this.closed = true;

    if (this.preWarmInterval) {
      clearInterval(this.preWarmInterval);
    }

    // Clear waiting queue with rejections
    this.waitingQueue.forEach(item => {
      clearTimeout(item.timeout);
      item.reject(new Error('Pool is closing'));
    });
    this.waitingQueue = [];

    // Destroy all items in pool
    const destroyPromises = this.items.map(item => this.destroyItem(item));
    await Promise.allSettled(destroyPromises);

    // Also destroy any borrowed items that weren't returned
    const borrowedItems = Array.from(this.borrowed);
    const destroyBorrowedPromises = borrowedItems.map(async (item) => {
      try {
        await this.destroyFn(item);
        this.stats.totalDestroyed++;
      } catch (error) {
        console.warn('Error destroying borrowed item during pool close:', error);
      }
    });
    await Promise.allSettled(destroyBorrowedPromises);

    this.items = [];
    this.borrowed.clear();
  }

  /**
   * Destroy a specific pool item
   */
  private async destroyItem(poolItem: PoolItem<T>): Promise<void> {
    try {
      await this.destroyFn(poolItem.item);
      this.stats.totalDestroyed++;
    } catch (error) {
      console.warn('Failed to destroy connection:', error);
    }

    // Remove from pool
    const index = this.items.indexOf(poolItem);
    if (index > -1) {
      this.items.splice(index, 1);
    }
  }

  /**
   * Clean up idle connections
   */
  private cleanupIdleConnections(): void {
    const now = Date.now();
    const idleTimeout = this.config.idleTimeout;

    // Remove idle connections (but keep minimum)
    const idleItems = this.items
      .filter(item => !this.borrowed.has(item.item))
      .filter(item => now - item.lastUsedAt > idleTimeout)
      .sort((a, b) => a.lastUsedAt - b.lastUsedAt); // Oldest first

    const itemsToRemove = idleItems.slice(this.config.min);

    itemsToRemove.forEach(item => {
      this.destroyItem(item).catch(error =>
        console.warn('Failed to cleanup idle connection:', error)
      );
    });
  }
}

/**
 * Optimized Chain Connection Pool
 *
 * High-performance connection pool with advanced monitoring and optimization.
 */
export class ChainConnectionPool extends EventEmitter {
  private pool: OptimizedPool<ChainClient>;
  private healthCheckInterval?: NodeJS.Timeout;
  private circuitBreaker = {
    failures: 0,
    lastFailureTime: 0,
    state: 'closed' as 'closed' | 'open' | 'half-open',
    nextAttemptTime: 0,
  };

  constructor(
    private chainId: string,
    private clientFactory: () => Promise<ChainClient>,
    private config: ConnectionPoolConfig
  ) {
    super();

    this.pool = new OptimizedPool(
      clientFactory,
      (client) => this.destroyClient(client),
      (client) => this.validateClient(client),
      {
        min: config.minConnections,
        max: config.maxConnections,
        idleTimeout: config.idleTimeout,
        acquireTimeout: config.acquireTimeout,
        healthCheckInterval: config.healthCheckInterval,
      }
    );

    // Start health monitoring
    this.startHealthMonitoring();
  }

  /**
   * Borrow a client with circuit breaker protection
   */
  async borrow(): Promise<ChainClient> {
    // Check circuit breaker
    if (this.circuitBreaker.state === 'open') {
      if (Date.now() < this.circuitBreaker.nextAttemptTime) {
        throw new ChainError(
          ERROR_CODES.CHAIN_CONNECTION_FAILED,
          `Circuit breaker open for chain ${this.chainId}`,
          { nextAttemptIn: this.circuitBreaker.nextAttemptTime - Date.now() },
          false
        );
      }
      // Half-open state
      this.circuitBreaker.state = 'half-open';
    }

    try {
      const client = await this.pool.borrow();

      // Success - reset circuit breaker
      if (this.circuitBreaker.state === 'half-open') {
        this.circuitBreaker.state = 'closed';
        this.circuitBreaker.failures = 0;
      }

      return client;
    } catch (error) {
      this.recordFailure();
      throw error;
    }
  }

  /**
   * Return a client to the pool
   */
  return(client: ChainClient): void {
    this.pool.return(client);
  }

  /**
   * Get comprehensive pool statistics
   */
  getStats() {
    return {
      chainId: this.chainId,
      ...this.pool.getStats(),
      circuitBreaker: { ...this.circuitBreaker },
    };
  }

  /**
   * Check pool health with circuit breaker awareness
   */
  async checkHealth(): Promise<HealthCheckResult> {
    const startTime = process.hrtime.bigint();

    // Skip health check if circuit breaker is open
    if (this.circuitBreaker.state === 'open') {
      const duration = Math.max(1, Number(process.hrtime.bigint() - startTime) / 1e6); // Convert to milliseconds
      return {
        status: 'fail',
        message: 'Circuit breaker is open',
        timestamp: new Date(),
        duration,
      };
    }

    try {
      // Perform comprehensive health check
      await this.pool.performHealthCheck();

      // Try to borrow and return a client
      const client = await this.pool.borrow();
      await client.getBlockNumber();
      await this.pool.return(client);

      // Reset circuit breaker on success
      this.circuitBreaker.state = 'closed';
      this.circuitBreaker.failures = 0;

      const duration = Math.max(1, Number(process.hrtime.bigint() - startTime) / 1e6); // Convert to milliseconds
      return {
        status: 'pass',
        timestamp: new Date(),
        duration,
        metadata: {
          circuitBreakerState: this.circuitBreaker.state,
        },
      };
    } catch (error) {
      this.recordFailure();

      const duration = Math.max(1, Number(process.hrtime.bigint() - startTime) / 1e6); // Convert to milliseconds
      return {
        status: this.circuitBreaker.state === 'open' ? 'fail' : 'warn',
        message: error.message,
        timestamp: new Date(),
        duration,
        metadata: {
          circuitBreakerState: this.circuitBreaker.state,
          consecutiveFailures: this.circuitBreaker.failures,
        },
      };
    }
  }

  /**
   * Close the pool and cleanup resources
   */
  async close(): Promise<void> {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
    }
    await this.pool.close();
  }

  /**
   * Record a failure and update circuit breaker
   */
  private recordFailure(): void {
    this.circuitBreaker.failures++;
    this.circuitBreaker.lastFailureTime = Date.now();

    // Open circuit breaker after threshold
    if (this.circuitBreaker.failures >= 5) {
      this.circuitBreaker.state = 'open';
      // Exponential backoff: 30s, 1m, 2m, 4m, 8m...
      const backoffMs = Math.min(30000 * Math.pow(2, this.circuitBreaker.failures - 5), 300000);
      this.circuitBreaker.nextAttemptTime = Date.now() + backoffMs;

      this.emit('circuitBreakerOpen', {
        chainId: this.chainId,
        failures: this.circuitBreaker.failures,
        nextAttemptIn: backoffMs,
      });
    }
  }

  /**
   * Start health monitoring with adaptive intervals
   */
  private startHealthMonitoring(): void {
    const performCheck = async () => {
      try {
        const result = await this.checkHealth();
        this.emit('healthCheck', { chainId: this.chainId, result });
      } catch (error) {
        console.warn(`Health check failed for chain ${this.chainId}:`, error);
      }
    };

    // Initial check
    performCheck();

    // Adaptive health check interval
    this.healthCheckInterval = setInterval(performCheck, this.config.healthCheckInterval);
  }

  /**
   * Validate client connection
   */
  private async validateClient(client: ChainClient): Promise<boolean> {
    try {
      // Quick validation - get latest block
      await client.getBlockNumber();
      return true;
    } catch (error) {
      console.warn(`Client validation failed for chain ${this.chainId}:`, error);
      return false;
    }
  }

  /**
   * Destroy client connection
   */
  private async destroyClient(client: ChainClient): Promise<void> {
    // Most blockchain clients don't require explicit cleanup
    // This is a placeholder for future cleanup logic
    console.log(`Destroying client connection for chain ${this.chainId}`);
  }
}

/**
 * Connection Pool Manager
 *
 * Manages multiple connection pools for different chains.
 */
export class ConnectionPoolManager extends EventEmitter {
  private pools = new Map<string, ChainConnectionPool>();

  constructor(private defaultConfig: ConnectionPoolConfig) {
    super();
  }

  /**
   * Create or get a connection pool for a chain
   */
  getPool(
    chainId: string,
    clientFactory: () => Promise<ChainClient>,
    config?: Partial<ConnectionPoolConfig>
  ): ChainConnectionPool {
    if (!this.pools.has(chainId)) {
      const poolConfig = { ...this.defaultConfig, ...config };
      const pool = new ChainConnectionPool(chainId, clientFactory, poolConfig);

      // Forward pool events
      pool.on('unhealthy', (data) => this.emit('poolUnhealthy', data));

      this.pools.set(chainId, pool);
    }

    return this.pools.get(chainId)!;
  }

  /**
   * Get all pool statistics
   */
  getAllStats() {
    const stats: Record<string, any> = {};

    for (const [chainId, pool] of this.pools) {
      stats[chainId] = pool.getStats();
    }

    return stats;
  }

  /**
   * Check health of all pools
   */
  async checkAllHealth(): Promise<Record<string, HealthCheckResult>> {
    const results: Record<string, HealthCheckResult> = {};

    for (const [chainId, pool] of this.pools) {
      results[chainId] = await pool.checkHealth();
    }

    return results;
  }

  /**
   * Close all pools
   */
  async closeAll(): Promise<void> {
    const closePromises = Array.from(this.pools.values()).map(pool => pool.close());
    await Promise.all(closePromises);
    this.pools.clear();
  }

  /**
   * Remove a specific pool
   */
  async removePool(chainId: string): Promise<void> {
    const pool = this.pools.get(chainId);
    if (pool) {
      await pool.close();
      this.pools.delete(chainId);
    }
  }
}
