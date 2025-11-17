import { EventEmitter } from 'events';
import { ChainError, ERROR_CODES } from '@finai/core';
export class OptimizedPool {
    createFn;
    destroyFn;
    validateFn;
    config;
    items = [];
    borrowed = new Set();
    waitingQueue = [];
    closed = false;
    stats = {
        totalCreated: 0,
        totalDestroyed: 0,
        totalBorrowed: 0,
        totalReturned: 0,
        totalTimeouts: 0,
        totalErrors: 0,
        averageWaitTime: 0,
        averageUseTime: 0,
    };
    isPreWarming = false;
    preWarmInterval;
    constructor(createFn, destroyFn, validateFn, config) {
        this.createFn = createFn;
        this.destroyFn = destroyFn;
        this.validateFn = validateFn;
        this.config = config;
        this.startPreWarming();
    }
    startPreWarming() {
        if (this.config.min > 0) {
            this.isPreWarming = true;
            setImmediate(async () => {
                await this.ensureMinimumConnections();
                this.isPreWarming = false;
            });
        }
    }
    async ensureMinimumConnections() {
        const healthyItems = this.items.filter(item => item.isHealthy && !this.borrowed.has(item.item));
        if (healthyItems.length >= this.config.min) {
            return;
        }
        const connectionsToCreate = this.config.min - healthyItems.length;
        for (let i = 0; i < connectionsToCreate; i++) {
            if (this.items.length >= this.config.max)
                break;
            try {
                const item = await this.createFn();
                const poolItem = {
                    item,
                    createdAt: Date.now(),
                    lastUsedAt: Date.now(),
                    useCount: 0,
                    isHealthy: true,
                    consecutiveFailures: 0,
                };
                this.items.push(poolItem);
                this.stats.totalCreated++;
            }
            catch (error) {
                console.warn('Failed to create pre-warmed connection:', error);
                this.stats.totalErrors++;
            }
        }
    }
    async borrow() {
        if (this.closed) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'Pool is closed', {}, false);
        }
        const startTime = Date.now();
        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                this.stats.totalTimeouts++;
                reject(new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, `Connection acquire timeout after ${this.config.acquireTimeout}ms`, {
                    acquireTimeout: this.config.acquireTimeout,
                    waitingCount: this.waitingQueue.length,
                    poolStats: this.getStats()
                }, false));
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
    async processQueue() {
        if (this.waitingQueue.length === 0)
            return;
        const availableItems = this.items
            .filter(item => item.isHealthy && !this.borrowed.has(item.item))
            .sort((a, b) => a.lastUsedAt - b.lastUsedAt);
        if (availableItems.length > 0) {
            const poolItem = availableItems[0];
            const waitingItem = this.waitingQueue.shift();
            clearTimeout(waitingItem.timeout);
            this.borrowed.add(poolItem.item);
            poolItem.lastUsedAt = Date.now();
            poolItem.useCount++;
            const waitTime = Date.now() - waitingItem.startTime;
            this.stats.averageWaitTime = (this.stats.averageWaitTime + waitTime) / 2;
            this.stats.totalBorrowed++;
            waitingItem.resolve(poolItem.item);
            return;
        }
        if (this.items.length < this.config.max) {
            try {
                const item = await this.createFn();
                const poolItem = {
                    item,
                    createdAt: Date.now(),
                    lastUsedAt: Date.now(),
                    useCount: 0,
                    isHealthy: true,
                    consecutiveFailures: 0,
                };
                this.items.push(poolItem);
                this.stats.totalCreated++;
                const waitingItem = this.waitingQueue.shift();
                clearTimeout(waitingItem.timeout);
                this.borrowed.add(poolItem.item);
                poolItem.useCount++;
                const waitTime = Date.now() - waitingItem.startTime;
                this.stats.averageWaitTime = (this.stats.averageWaitTime + waitTime) / 2;
                this.stats.totalBorrowed++;
                waitingItem.resolve(poolItem.item);
                return;
            }
            catch (error) {
                console.warn('Failed to create connection:', error);
                this.stats.totalErrors++;
            }
        }
    }
    async return(item) {
        if (!this.borrowed.has(item)) {
            console.warn('Attempted to return item not in borrowed set');
            return;
        }
        this.borrowed.delete(item);
        this.stats.totalReturned++;
        const poolItem = this.items.find(pi => pi.item === item);
        if (!poolItem) {
            console.warn('Returned item not found in pool');
            return;
        }
        poolItem.lastUsedAt = Date.now();
        try {
            const isValid = await this.validateFn(item);
            poolItem.isHealthy = isValid;
            poolItem.lastHealthCheckAt = Date.now();
            if (!isValid) {
                poolItem.consecutiveFailures++;
                await this.destroyItem(poolItem);
                return;
            }
            else {
                poolItem.consecutiveFailures = 0;
            }
        }
        catch (error) {
            poolItem.consecutiveFailures++;
            console.warn('Connection validation failed:', error);
        }
        this.processQueue();
        this.cleanupIdleConnections();
    }
    getStats() {
        const now = Date.now();
        const idleItems = this.items.filter(item => !this.borrowed.has(item.item));
        return {
            total: this.items.length,
            idle: idleItems.length,
            borrowed: this.borrowed.size,
            waiting: this.waitingQueue.length,
            healthy: this.items.filter(item => item.isHealthy).length,
            unhealthy: this.items.filter(item => !item.isHealthy).length,
            averageWaitTime: Math.round(this.stats.averageWaitTime),
            totalCreated: this.stats.totalCreated,
            totalDestroyed: this.stats.totalDestroyed,
            totalBorrowed: this.stats.totalBorrowed,
            totalReturned: this.stats.totalReturned,
            totalTimeouts: this.stats.totalTimeouts,
            totalErrors: this.stats.totalErrors,
            items: this.items.map(item => ({
                age: now - item.createdAt,
                lastUsed: item.lastUsedAt,
                useCount: item.useCount,
                isHealthy: item.isHealthy,
                consecutiveFailures: item.consecutiveFailures,
            })),
        };
    }
    async performHealthCheck() {
        const now = Date.now();
        const checkPromises = this.items.map(async (poolItem) => {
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
                }
                else {
                    poolItem.consecutiveFailures++;
                    if (poolItem.consecutiveFailures >= 3) {
                        await this.destroyItem(poolItem);
                    }
                }
            }
            catch (error) {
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
    async close() {
        this.closed = true;
        if (this.preWarmInterval) {
            clearInterval(this.preWarmInterval);
        }
        this.waitingQueue.forEach(item => {
            clearTimeout(item.timeout);
            item.reject(new Error('Pool is closing'));
        });
        this.waitingQueue = [];
        const destroyPromises = this.items.map(item => this.destroyItem(item));
        await Promise.allSettled(destroyPromises);
        const borrowedItems = Array.from(this.borrowed);
        const destroyBorrowedPromises = borrowedItems.map(async (item) => {
            try {
                await this.destroyFn(item);
                this.stats.totalDestroyed++;
            }
            catch (error) {
                console.warn('Error destroying borrowed item during pool close:', error);
            }
        });
        await Promise.allSettled(destroyBorrowedPromises);
        this.items = [];
        this.borrowed.clear();
    }
    async destroyItem(poolItem) {
        try {
            await this.destroyFn(poolItem.item);
            this.stats.totalDestroyed++;
        }
        catch (error) {
            console.warn('Failed to destroy connection:', error);
        }
        const index = this.items.indexOf(poolItem);
        if (index > -1) {
            this.items.splice(index, 1);
        }
    }
    cleanupIdleConnections() {
        const now = Date.now();
        const idleTimeout = this.config.idleTimeout;
        const idleItems = this.items
            .filter(item => !this.borrowed.has(item.item))
            .filter(item => now - item.lastUsedAt > idleTimeout)
            .sort((a, b) => a.lastUsedAt - b.lastUsedAt);
        const itemsToRemove = idleItems.slice(this.config.min);
        itemsToRemove.forEach(item => {
            this.destroyItem(item).catch(error => console.warn('Failed to cleanup idle connection:', error));
        });
    }
}
export class ChainConnectionPool extends EventEmitter {
    chainId;
    clientFactory;
    config;
    pool;
    healthCheckInterval;
    circuitBreaker = {
        failures: 0,
        lastFailureTime: 0,
        state: 'closed',
        nextAttemptTime: 0,
    };
    constructor(chainId, clientFactory, config) {
        super();
        this.chainId = chainId;
        this.clientFactory = clientFactory;
        this.config = config;
        this.pool = new OptimizedPool(clientFactory, (client) => this.destroyClient(client), (client) => this.validateClient(client), {
            min: config.minConnections,
            max: config.maxConnections,
            idleTimeout: config.idleTimeout,
            acquireTimeout: config.acquireTimeout,
            healthCheckInterval: config.healthCheckInterval,
        });
        this.startHealthMonitoring();
    }
    async borrow() {
        if (this.circuitBreaker.state === 'open') {
            if (Date.now() < this.circuitBreaker.nextAttemptTime) {
                throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, `Circuit breaker open for chain ${this.chainId}`, { nextAttemptIn: this.circuitBreaker.nextAttemptTime - Date.now() }, false);
            }
            this.circuitBreaker.state = 'half-open';
        }
        try {
            const client = await this.pool.borrow();
            if (this.circuitBreaker.state === 'half-open') {
                this.circuitBreaker.state = 'closed';
                this.circuitBreaker.failures = 0;
            }
            return client;
        }
        catch (error) {
            this.recordFailure();
            throw error;
        }
    }
    return(client) {
        this.pool.return(client);
    }
    getStats() {
        return {
            chainId: this.chainId,
            ...this.pool.getStats(),
            circuitBreaker: { ...this.circuitBreaker },
        };
    }
    async checkHealth() {
        const startTime = process.hrtime.bigint();
        if (this.circuitBreaker.state === 'open') {
            const duration = Math.max(1, Number(process.hrtime.bigint() - startTime) / 1e6);
            return {
                status: 'fail',
                message: 'Circuit breaker is open',
                timestamp: new Date(),
                duration,
            };
        }
        try {
            await this.pool.performHealthCheck();
            const client = await this.pool.borrow();
            await client.getBlockNumber();
            await this.pool.return(client);
            this.circuitBreaker.state = 'closed';
            this.circuitBreaker.failures = 0;
            const duration = Math.max(1, Number(process.hrtime.bigint() - startTime) / 1e6);
            return {
                status: 'pass',
                timestamp: new Date(),
                duration,
                metadata: {
                    circuitBreakerState: this.circuitBreaker.state,
                },
            };
        }
        catch (error) {
            this.recordFailure();
            const duration = Math.max(1, Number(process.hrtime.bigint() - startTime) / 1e6);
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
    async close() {
        if (this.healthCheckInterval) {
            clearInterval(this.healthCheckInterval);
        }
        await this.pool.close();
    }
    recordFailure() {
        this.circuitBreaker.failures++;
        this.circuitBreaker.lastFailureTime = Date.now();
        if (this.circuitBreaker.failures >= 5) {
            this.circuitBreaker.state = 'open';
            const backoffMs = Math.min(30000 * Math.pow(2, this.circuitBreaker.failures - 5), 300000);
            this.circuitBreaker.nextAttemptTime = Date.now() + backoffMs;
            this.emit('circuitBreakerOpen', {
                chainId: this.chainId,
                failures: this.circuitBreaker.failures,
                nextAttemptIn: backoffMs,
            });
        }
    }
    startHealthMonitoring() {
        const performCheck = async () => {
            try {
                const result = await this.checkHealth();
                this.emit('healthCheck', { chainId: this.chainId, result });
            }
            catch (error) {
                console.warn(`Health check failed for chain ${this.chainId}:`, error);
            }
        };
        performCheck();
        this.healthCheckInterval = setInterval(performCheck, this.config.healthCheckInterval);
    }
    async validateClient(client) {
        try {
            await client.getBlockNumber();
            return true;
        }
        catch (error) {
            console.warn(`Client validation failed for chain ${this.chainId}:`, error);
            return false;
        }
    }
    async destroyClient(client) {
        console.log(`Destroying client connection for chain ${this.chainId}`);
    }
}
export class ConnectionPoolManager extends EventEmitter {
    defaultConfig;
    pools = new Map();
    constructor(defaultConfig) {
        super();
        this.defaultConfig = defaultConfig;
    }
    getPool(chainId, clientFactory, config) {
        if (!this.pools.has(chainId)) {
            const poolConfig = { ...this.defaultConfig, ...config };
            const pool = new ChainConnectionPool(chainId, clientFactory, poolConfig);
            pool.on('unhealthy', (data) => this.emit('poolUnhealthy', data));
            this.pools.set(chainId, pool);
        }
        return this.pools.get(chainId);
    }
    getAllStats() {
        const stats = {};
        for (const [chainId, pool] of this.pools) {
            stats[chainId] = pool.getStats();
        }
        return stats;
    }
    async checkAllHealth() {
        const results = {};
        for (const [chainId, pool] of this.pools) {
            results[chainId] = await pool.checkHealth();
        }
        return results;
    }
    async closeAll() {
        const closePromises = Array.from(this.pools.values()).map(pool => pool.close());
        await Promise.all(closePromises);
        this.pools.clear();
    }
    async removePool(chainId) {
        const pool = this.pools.get(chainId);
        if (pool) {
            await pool.close();
            this.pools.delete(chainId);
        }
    }
}
//# sourceMappingURL=pool.js.map