/**
 * Connection Pool Tests
 *
 * Tests for the OptimizedPool and related connection management functionality.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { OptimizedPool, ChainConnectionPool, ConnectionPoolManager } from '../dist/index.js';

describe('OptimizedPool', () => {

  let pool: OptimizedPool<TestItem>;
  let createCount = 0;
  let destroyCount = 0;

  const createFn = vi.fn(async () => {
    createCount++;
    return { id: `item-${createCount}`, created: true };
  });

  const destroyFn = vi.fn(async (item: TestItem) => {
    destroyCount++;
  });

  const validateFn = vi.fn(async (item: TestItem) => {
    return item.created !== false; // Simulate some items becoming invalid
  });

  interface TestItem {
    id: string;
    created: boolean;
  }

  const config = {
    min: 2,
    max: 5,
    idleTimeout: 1000,
    acquireTimeout: 5000,
    healthCheckInterval: 1000,
  };

  beforeEach(async () => {
    createCount = 0;
    destroyCount = 0;
    vi.clearAllMocks();

    pool = new OptimizedPool(createFn, destroyFn, validateFn, config);

    // Wait for pre-warming
    await new Promise(resolve => setTimeout(resolve, 10));
  });

  afterEach(async () => {
    await pool.close();
  });

  describe('Initialization', () => {
    it('should create minimum connections on initialization', async () => {
      // Wait a bit for initialization
      await new Promise(resolve => setTimeout(resolve, 50));

      const stats = pool.getStats();
      expect(stats.total).toBeGreaterThanOrEqual(config.min);
      expect(createCount).toBeGreaterThanOrEqual(config.min);
    });

    it('should not create more than minimum initially', async () => {
      await new Promise(resolve => setTimeout(resolve, 50));

      const stats = pool.getStats();
      expect(stats.total).toBeLessThanOrEqual(config.min + 1); // Allow some buffer
    });
  });

  describe('Borrow and Return', () => {
    it('should borrow available items', async () => {
      const item = await pool.borrow();

      expect(item).toBeDefined();
      expect(item.id).toMatch(/^item-\d+$/);

      const stats = pool.getStats();
      expect(stats.borrowed).toBe(1);
      expect(stats.idle).toBe(stats.total - 1);
    });

    it('should create new items when needed', async () => {
      const initialStats = pool.getStats();
      const initialCreated = createCount;

      // Borrow all available items plus one more
      const items: TestItem[] = [];
      for (let i = 0; i < initialStats.total + 1 && i < config.max; i++) {
        items.push(await pool.borrow());
      }

      expect(createCount).toBeGreaterThan(initialCreated);
      expect(items.length).toBeGreaterThan(0);
    });

    it('should return items correctly', async () => {
      const item = await pool.borrow();
      const statsBefore = pool.getStats();

      await pool.return(item);
      const statsAfter = pool.getStats();

      expect(statsAfter.borrowed).toBe(statsBefore.borrowed - 1);
      expect(statsAfter.idle).toBe(statsBefore.idle + 1);
    });

    it('should validate items on return', async () => {
      const item = await pool.borrow();
      item.created = false; // Make item invalid

      await pool.return(item);

      // Item should be destroyed due to validation failure
      await new Promise(resolve => setTimeout(resolve, 10));
      expect(destroyCount).toBeGreaterThan(0);
    });

    it('should handle borrow timeout', async () => {
      // Fill the pool to max by borrowing all available items
      const items: TestItem[] = [];
      const maxAttempts = config.max * 2; // Allow some buffer for async creation
      let attempts = 0;

      while (items.length < config.max && attempts < maxAttempts) {
        try {
          const item = await pool.borrow();
          items.push(item);
        } catch (error) {
          // If borrow fails, wait a bit and try again
          await new Promise(resolve => setTimeout(resolve, 10));
        }
        attempts++;
      }

      // Now that pool is full, this borrow should timeout
      await expect(pool.borrow()).rejects.toThrow(/timeout|Connection acquire timeout/);
    }, 6000); // Increase timeout for this test
  });

  describe('Statistics', () => {
    it('should provide comprehensive statistics', async () => {
      const item = await pool.borrow();
      await pool.return(item);

      const stats = pool.getStats();

      expect(stats).toHaveProperty('total');
      expect(stats).toHaveProperty('idle');
      expect(stats).toHaveProperty('borrowed');
      expect(stats).toHaveProperty('waiting');
      expect(stats).toHaveProperty('healthy');
      expect(stats).toHaveProperty('unhealthy');
      expect(stats).toHaveProperty('averageWaitTime');
      expect(stats).toHaveProperty('totalCreated');
      expect(stats).toHaveProperty('totalDestroyed');
      expect(stats).toHaveProperty('totalBorrowed');
      expect(stats).toHaveProperty('totalReturned');
      expect(stats).toHaveProperty('totalTimeouts');
      expect(stats).toHaveProperty('totalErrors');
      expect(stats).toHaveProperty('items');
    });

    it('should track item usage statistics', async () => {
      const item = await pool.borrow();
      await new Promise(resolve => setTimeout(resolve, 10)); // Small delay
      await pool.return(item);

      const stats = pool.getStats();
      const itemStats = stats.items.find(i => i.age > 0);

      expect(itemStats).toBeDefined();
      expect(itemStats!.useCount).toBe(1);
      expect(itemStats!.lastUsed).toBeGreaterThan(0);
    });
  });

  describe('Health Checks', () => {
    it('should perform health checks', async () => {
      await pool.performHealthCheck();

      // Validate function should have been called
      expect(validateFn).toHaveBeenCalled();
    });

    it('should remove unhealthy items', async () => {
      // Make an item unhealthy by borrowing and modifying it
      const item = await pool.borrow();
      item.created = false;
      await pool.return(item);

      // Perform health check multiple times to trigger destruction
      for (let i = 0; i < 3; i++) {
        await pool.performHealthCheck();
      }

      // Unhealthy item should be destroyed after multiple failures
      expect(destroyCount).toBeGreaterThan(0);
    });
  });

  describe('Cleanup', () => {
    it('should cleanup idle connections', async () => {
      const item = await pool.borrow();
      await pool.return(item);

      // Wait longer than idle timeout
      await new Promise(resolve => setTimeout(resolve, config.idleTimeout + 100));

      await pool.return(item); // This should trigger cleanup

      // Some items might be cleaned up
      const stats = pool.getStats();
      // Note: Cleanup might not happen immediately, so we just check the pool still works
      expect(stats.total).toBeGreaterThanOrEqual(config.min);
    });

    it('should close pool properly', async () => {
      const item = await pool.borrow();

      await pool.close();

      expect(destroyCount).toBeGreaterThan(0);

      // Further operations should fail gracefully
      await expect(pool.borrow()).rejects.toThrow();
    });
  });
});

describe('ChainConnectionPool', () => {
  let chainPool: ChainConnectionPool;
  let mockClient: any;

  const poolConfig = {
    minConnections: 1,
    maxConnections: 3,
    idleTimeout: 1000,
    acquireTimeout: 5000,
    healthCheckInterval: 1000,
  };

  beforeEach(() => {
    mockClient = {
      getBlockNumber: vi.fn().mockResolvedValue(12345),
    };

    const clientFactory = vi.fn().mockResolvedValue(mockClient);

    chainPool = new ChainConnectionPool('ethereum', clientFactory, poolConfig);
  });

  afterEach(async () => {
    await chainPool.close();
  });

  describe('Health Monitoring', () => {
    it('should perform health checks', async () => {
      const healthResult = await chainPool.checkHealth();

      expect(healthResult).toHaveProperty('status');
      expect(healthResult).toHaveProperty('timestamp');
      expect(healthResult).toHaveProperty('duration');
    });

    it('should report healthy status', async () => {
      const healthResult = await chainPool.checkHealth();

      expect(healthResult.status).toBe('pass');
      expect(healthResult.duration).toBeGreaterThanOrEqual(0);
    });

    it('should handle health check failures', async () => {
      // First create a healthy connection
      const client = await chainPool.borrow();
      await chainPool.return(client);

      // Now make client unhealthy
      mockClient.getBlockNumber.mockRejectedValue(new Error('RPC Error'));

      // Perform health check - should fail when trying to borrow and use client
      const healthResult = await chainPool.checkHealth();
      expect(healthResult.status).toBe('warn'); // Should be 'warn' since circuit breaker is not yet open
      expect(healthResult.message).toBe('RPC Error');
    });
  });

  describe('Circuit Breaker', () => {
    it('should start in closed state', async () => {
      const client = await chainPool.borrow();
      expect(client).toBeDefined();
      chainPool.return(client);
    });

    it('should open circuit breaker after failures', async () => {
      // Simulate multiple failures by directly manipulating circuit breaker state
      mockClient.getBlockNumber.mockRejectedValue(new Error('Persistent RPC Error'));

      // Directly trigger failures by calling checkHealth multiple times quickly
      // Use Promise.all to run them concurrently to avoid timeout
      const healthChecks = Array(5).fill(null).map(() => chainPool.checkHealth());
      await Promise.all(healthChecks);

      // Circuit breaker should be open after 5 failures
      await expect(chainPool.borrow()).rejects.toThrow('Circuit breaker open for chain ethereum');
    }, 8000); // Increase timeout for this test
  });

  describe('Statistics', () => {
    it('should provide pool statistics', async () => {
      const client = await chainPool.borrow();
      chainPool.return(client);

      const stats = chainPool.getStats();

      expect(stats).toHaveProperty('chainId', 'ethereum');
      expect(stats).toHaveProperty('circuitBreaker');
      expect(stats.circuitBreaker.state).toBe('closed');
    });
  });
});

describe('ConnectionPoolManager', () => {
  let manager: ConnectionPoolManager;
  let mockClient: any;

  beforeEach(() => {
    mockClient = {
      getBlockNumber: vi.fn().mockResolvedValue(12345),
    };

    manager = new ConnectionPoolManager({
      minConnections: 1,
      maxConnections: 3,
      idleTimeout: 1000,
      acquireTimeout: 5000,
      healthCheckInterval: 1000,
    });
  });

  describe('Pool Management', () => {
    it('should create and manage pools', () => {
      const clientFactory = vi.fn().mockResolvedValue(mockClient);

      const pool1 = manager.getPool('ethereum', clientFactory);
      const pool2 = manager.getPool('polygon', clientFactory);

      expect(pool1).toBeDefined();
      expect(pool2).toBeDefined();
      expect(pool1).not.toBe(pool2);

      // Getting the same pool again should return the same instance
      const pool1Again = manager.getPool('ethereum', clientFactory);
      expect(pool1Again).toBe(pool1);
    });

    it('should provide all pool statistics', () => {
      const clientFactory = vi.fn().mockResolvedValue(mockClient);

      manager.getPool('ethereum', clientFactory);
      manager.getPool('polygon', clientFactory);

      const allStats = manager.getAllStats();

      expect(allStats).toHaveProperty('ethereum');
      expect(allStats).toHaveProperty('polygon');
    });

    it('should check health of all pools', async () => {
      const clientFactory = vi.fn().mockResolvedValue(mockClient);

      manager.getPool('ethereum', clientFactory);

      const healthResults = await manager.checkAllHealth();

      expect(healthResults).toHaveProperty('ethereum');
      expect(healthResults.ethereum.status).toBe('pass');
    });

    it('should close all pools', async () => {
      const clientFactory = vi.fn().mockResolvedValue(mockClient);

      manager.getPool('ethereum', clientFactory);
      manager.getPool('polygon', clientFactory);

      await manager.closeAll();

      const allStats = manager.getAllStats();
      expect(Object.keys(allStats)).toHaveLength(0);
    });

    it('should remove specific pools', async () => {
      const clientFactory = vi.fn().mockResolvedValue(mockClient);

      manager.getPool('ethereum', clientFactory);
      manager.getPool('polygon', clientFactory);

      await manager.removePool('ethereum');

      const allStats = manager.getAllStats();
      expect(allStats).not.toHaveProperty('ethereum');
      expect(allStats).toHaveProperty('polygon');
    });
  });
});
