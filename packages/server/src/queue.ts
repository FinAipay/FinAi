/**
 * Asynchronous Processing Queue
 *
 * High-performance async queue with concurrency control, backpressure handling,
 * and intelligent batching for payment processing optimization.
 */

import { EventEmitter } from 'events';

export interface QueueItem<T = any> {
  id: string;
  data: T;
  priority: number;
  createdAt: number;
  retries: number;
  maxRetries: number;
  timeout: number;
}

export interface QueueConfig {
  /** Maximum concurrent processing */
  concurrency: number;

  /** Maximum queue size */
  maxSize: number;

  /** Default timeout for items */
  defaultTimeout: number;

  /** Maximum retries per item */
  maxRetries: number;

  /** Backpressure threshold */
  backpressureThreshold: number;

  /** Enable batching */
  enableBatching: boolean;

  /** Batch size */
  batchSize: number;

  /** Batch timeout */
  batchTimeout: number;
}

export interface QueueStats {
  /** Items waiting in queue */
  waiting: number;

  /** Items currently processing */
  processing: number;

  /** Items completed successfully */
  completed: number;

  /** Items failed */
  failed: number;

  /** Items timed out */
  timedOut: number;

  /** Current queue size */
  size: number;

  /** Average processing time */
  averageProcessingTime: number;

  /** Average wait time */
  averageWaitTime: number;

  /** Backpressure status */
  backpressure: boolean;
}

/**
 * High-Performance Async Queue
 *
 * Features:
 * - Configurable concurrency control
 * - Priority-based processing
 * - Automatic retry with exponential backoff
 * - Batch processing support
 * - Backpressure handling
 * - Comprehensive statistics
 * - Event-driven monitoring
 */
export class AsyncQueue<T = any> extends EventEmitter {
  private waitingQueue: QueueItem<T>[] = [];
  private processingSet = new Set<string>();
  private completedItems = new Map<string, QueueItem<T>>();
  private stats: QueueStats;
  private config: QueueConfig;
  private processingCount = 0;
  private batchTimer?: NodeJS.Timeout;
  private currentBatch: QueueItem<T>[] = [];

  constructor(
    private processor: (item: T) => Promise<any>,
    private batchProcessor?: (items: T[]) => Promise<any[]>,
    config: Partial<QueueConfig> = {}
  ) {
    super();

    this.config = {
      concurrency: 10,
      maxSize: 10000,
      defaultTimeout: 30000, // 30 seconds
      maxRetries: 3,
      backpressureThreshold: 1000,
      enableBatching: false,
      batchSize: 10,
      batchTimeout: 1000, // 1 second
      ...config,
    };

    this.stats = {
      waiting: 0,
      processing: 0,
      completed: 0,
      failed: 0,
      timedOut: 0,
      size: 0,
      averageProcessingTime: 0,
      averageWaitTime: 0,
      backpressure: false,
    };
  }

  /**
   * Add item to queue
   */
  async add(item: T, options: {
    id?: string;
    priority?: number;
    timeout?: number;
    maxRetries?: number;
  } = {}): Promise<string> {
    // Check backpressure
    if (this.waitingQueue.length >= this.config.backpressureThreshold) {
      this.stats.backpressure = true;
      this.emit('backpressure', { queueSize: this.waitingQueue.length });
    }

    // Check queue size limit
    if (this.waitingQueue.length >= this.config.maxSize) {
      throw new Error('Queue is full');
    }

    const queueItem: QueueItem<T> = {
      id: options.id || this.generateId(),
      data: item,
      priority: options.priority || 0,
      createdAt: Date.now(),
      retries: 0,
      maxRetries: options.maxRetries || this.config.maxRetries,
      timeout: options.timeout || this.config.defaultTimeout,
    };

    // Insert based on priority (higher priority first)
    const insertIndex = this.waitingQueue.findIndex(
      existing => existing.priority < queueItem.priority
    );

    if (insertIndex === -1) {
      this.waitingQueue.push(queueItem);
    } else {
      this.waitingQueue.splice(insertIndex, 0, queueItem);
    }

    this.stats.waiting++;
    this.stats.size = this.waitingQueue.length + this.processingSet.size;

    this.emit('itemAdded', { item: queueItem });

    // Start processing if not at concurrency limit
    this.processNext();

    return queueItem.id;
  }

  /**
   * Add multiple items to queue
   */
  async addBatch(items: T[], options: {
    priority?: number;
    timeout?: number;
    maxRetries?: number;
  } = {}): Promise<string[]> {
    const ids: string[] = [];

    for (const item of items) {
      const id = await this.add(item, options);
      ids.push(id);
    }

    return ids;
  }

  /**
   * Get queue statistics
   */
  getStats(): QueueStats {
    return { ...this.stats };
  }

  /**
   * Check if queue has backpressure
   */
  hasBackpressure(): boolean {
    return this.stats.backpressure;
  }

  /**
   * Get item status by ID
   */
  getItemStatus(id: string): 'waiting' | 'processing' | 'completed' | 'failed' | 'not_found' {
    if (this.processingSet.has(id)) return 'processing';
    if (this.completedItems.has(id)) return 'completed';
    if (this.waitingQueue.some(item => item.id === id)) return 'waiting';
    return 'not_found';
  }

  /**
   * Remove item from queue (if waiting)
   */
  remove(id: string): boolean {
    const index = this.waitingQueue.findIndex(item => item.id === id);
    if (index !== -1) {
      this.waitingQueue.splice(index, 1);
      this.stats.waiting--;
      this.stats.size--;
      this.emit('itemRemoved', { id });
      return true;
    }
    return false;
  }

  /**
   * Clear all waiting items
   */
  clear(): void {
    const removedCount = this.waitingQueue.length;
    this.waitingQueue = [];
    this.stats.waiting = 0;
    this.stats.size = this.processingSet.size;
    this.emit('cleared', { removedCount });
  }

  /**
   * Close queue and cleanup resources
   */
  async close(): Promise<void> {
    this.clear();

    if (this.batchTimer) {
      clearTimeout(this.batchTimer);
    }

    // Wait for all processing items to complete
    while (this.processingSet.size > 0) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    this.emit('closed');
  }

  /**
   * Process next item(s) in queue
   */
  private async processNext(): Promise<void> {
    // Check concurrency limit
    if (this.processingCount >= this.config.concurrency) {
      return;
    }

    // Check if we have items to process
    if (this.waitingQueue.length === 0) {
      return;
    }

    // Handle batching
    if (this.config.enableBatching && this.batchProcessor) {
      await this.processBatch();
    } else {
      await this.processSingle();
    }
  }

  /**
   * Process single item
   */
  private async processSingle(): Promise<void> {
    if (this.waitingQueue.length === 0 || this.processingCount >= this.config.concurrency) {
      return;
    }

    const item = this.waitingQueue.shift()!;
    this.processingCount++;
    this.processingSet.add(item.id);
    this.stats.waiting--;
    this.stats.processing++;

    const startTime = Date.now();
    const waitTime = startTime - item.createdAt;

    this.emit('itemStarted', { item, waitTime });

    try {
      // Set timeout
      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => {
          reject(new Error('Processing timeout'));
        }, item.timeout);
      });

      // Process item
      const result = await Promise.race([
        this.processor(item.data),
        timeoutPromise
      ]);

      const processingTime = Date.now() - startTime;

      // Success
      this.stats.completed++;
      this.stats.averageProcessingTime =
        (this.stats.averageProcessingTime + processingTime) / 2;
      this.stats.averageWaitTime = (this.stats.averageWaitTime + waitTime) / 2;

      this.completedItems.set(item.id, item);

      this.emit('itemCompleted', {
        item,
        result,
        processingTime,
        waitTime
      });

    } catch (error) {
      await this.handleItemError(item, error, startTime, waitTime);
    }

    // Cleanup
    this.processingCount--;
    this.processingSet.delete(item.id);
    this.stats.processing--;
    this.stats.size = this.waitingQueue.length + this.processingSet.size;

    // Process next item
    this.processNext();
  }

  /**
   * Process batch of items
   */
  private async processBatch(): Promise<void> {
    if (!this.batchProcessor || this.waitingQueue.length === 0 ||
        this.processingCount >= this.config.concurrency) {
      return;
    }

    // Collect batch
    const batchSize = Math.min(this.config.batchSize, this.waitingQueue.length);
    const batch = this.waitingQueue.splice(0, batchSize);

    // Mark as processing
    batch.forEach(item => {
      this.processingSet.add(item.id);
      this.stats.waiting--;
      this.stats.processing++;
    });

    this.processingCount++;

    const startTime = Date.now();
    const avgWaitTime = batch.reduce((sum, item) => sum + (startTime - item.createdAt), 0) / batch.length;

    this.emit('batchStarted', { batch, avgWaitTime });

    try {
      // Process batch
      const results = await this.batchProcessor(batch.map(item => item.data));

      const processingTime = Date.now() - startTime;

      // Handle results
      batch.forEach((item, index) => {
        try {
          const result = results[index];
          this.stats.completed++;
          this.completedItems.set(item.id, item);

          this.emit('itemCompleted', {
            item,
            result,
            processingTime,
            waitTime: startTime - item.createdAt
          });
        } catch (error) {
          this.handleItemError(item, error, startTime, startTime - item.createdAt);
        }
      });

      this.stats.averageProcessingTime =
        (this.stats.averageProcessingTime + processingTime) / 2;
      this.stats.averageWaitTime = (this.stats.averageWaitTime + avgWaitTime) / 2;

      this.emit('batchCompleted', {
        batch,
        results,
        processingTime,
        avgWaitTime
      });

    } catch (error) {
      // Batch failed - retry individual items
      console.warn('Batch processing failed, retrying individually:', error);

      // Put items back in queue for individual processing
      for (const item of batch) {
        this.waitingQueue.unshift(item);
        this.processingSet.delete(item.id);
        this.stats.waiting++;
        this.stats.processing--;
      }
    }

    // Cleanup
    this.processingCount--;

    // Process next batch
    this.processNext();
  }

  /**
   * Handle item processing error
   */
  private async handleItemError(
    item: QueueItem<T>,
    error: any,
    startTime: number,
    waitTime: number
  ): Promise<void> {
    item.retries++;

    if (item.retries <= item.maxRetries) {
      // Retry with exponential backoff
      const backoffMs = Math.min(1000 * Math.pow(2, item.retries - 1), 30000);
      setTimeout(() => {
        // Put back in queue with higher priority for retry
        item.priority += 1;
        this.waitingQueue.unshift(item);
        this.emit('itemRetried', { item, error, backoffMs });
      }, backoffMs);
    } else {
      // Max retries exceeded
      this.stats.failed++;
      this.completedItems.set(item.id, item);

      this.emit('itemFailed', {
        item,
        error,
        processingTime: Date.now() - startTime,
        waitTime
      });
    }
  }

  /**
   * Generate unique ID for queue items
   */
  private generateId(): string {
    return `item_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

/**
 * Payment Processing Queue
 *
 * Specialized queue for payment processing with payment-specific optimizations.
 */
export class PaymentQueue extends AsyncQueue {
  constructor(config: Partial<QueueConfig> = {}) {
    super(
      // Single payment processor
      async (payment: any) => {
        // Payment processing logic would go here
        return { success: true, result: payment };
      },
      // Batch payment processor (optional)
      config.enableBatching ? async (payments: any[]) => {
        // Batch processing logic would go here
        return payments.map(payment => ({ success: true, result: payment }));
      } : undefined,
      {
        concurrency: 5, // Lower concurrency for payment processing
        maxSize: 1000, // Reasonable limit for payment queue
        defaultTimeout: 60000, // 1 minute for payment processing
        maxRetries: 2,
        backpressureThreshold: 500,
        enableBatching: false, // Payments typically need individual processing
        ...config,
      }
    );
  }

  /**
   * Add payment to queue with payment-specific options
   */
  async addPayment(payment: any, options: {
    priority?: 'low' | 'normal' | 'high' | 'urgent';
    timeout?: number;
  } = {}): Promise<string> {
    const priorityMap = {
      low: -1,
      normal: 0,
      high: 1,
      urgent: 2,
    };

    return this.add(payment, {
      priority: priorityMap[options.priority || 'normal'],
      timeout: options.timeout,
    });
  }
}
