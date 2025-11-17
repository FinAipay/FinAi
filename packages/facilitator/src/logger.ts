/**
 * Structured Logging and Aggregation System
 *
 * Advanced logging with structured data, aggregation, filtering, and multiple outputs.
 */

import { EventEmitter } from 'events';

export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
  FATAL = 4,
}

export interface LogEntry {
  timestamp: Date;
  level: LogLevel;
  message: string;
  category: string;
  data?: Record<string, any>;
  error?: Error;
  requestId?: string;
  userId?: string;
  sessionId?: string;
  correlationId?: string;
  tags?: string[];
  source: string;
}

export interface LogConfig {
  level: LogLevel;
  enableConsole: boolean;
  enableFile: boolean;
  filePath?: string;
  maxFileSize: number;
  maxFiles: number;
  enableAggregation: boolean;
  aggregationInterval: number;
  enableFiltering: boolean;
  filters: LogFilter[];
  enableMetrics: boolean;
}

export interface LogFilter {
  category?: string;
  level?: LogLevel;
  messagePattern?: RegExp;
  dataPattern?: Record<string, any>;
  includeTags?: string[];
  excludeTags?: string[];
}

export interface LogStats {
  totalEntries: number;
  entriesByLevel: Record<LogLevel, number>;
  entriesByCategory: Map<string, number>;
  averageEntriesPerSecond: number;
  errorsCount: number;
  warningsCount: number;
}

/**
 * Structured Logger with Aggregation
 */
export class StructuredLogger extends EventEmitter {
  private config: LogConfig;
  private buffer: LogEntry[] = [];
  private aggregationTimer?: NodeJS.Timeout;
  private stats: LogStats;
  private startTime: number;

  constructor(config: Partial<LogConfig> = {}) {
    super();

    this.config = {
      level: LogLevel.INFO,
      enableConsole: true,
      enableFile: false,
      maxFileSize: 10 * 1024 * 1024, // 10MB
      maxFiles: 5,
      enableAggregation: true,
      aggregationInterval: 30000, // 30 seconds
      enableFiltering: false,
      filters: [],
      enableMetrics: true,
      ...config,
    };

    this.startTime = Date.now();
    this.initializeStats();

    if (this.config.enableAggregation) {
      this.startAggregation();
    }
  }

  /**
   * Log a debug message
   */
  debug(message: string, data?: Record<string, any>, category = 'general'): void {
    this.log(LogLevel.DEBUG, message, category, data);
  }

  /**
   * Log an info message
   */
  info(message: string, data?: Record<string, any>, category = 'general'): void {
    this.log(LogLevel.INFO, message, category, data);
  }

  /**
   * Log a warning message
   */
  warn(message: string, data?: Record<string, any>, category = 'general'): void {
    this.log(LogLevel.WARN, message, category, data);
  }

  /**
   * Log an error message
   */
  error(message: string, error?: Error, data?: Record<string, any>, category = 'general'): void {
    this.log(LogLevel.ERROR, message, category, data, error);
  }

  /**
   * Log a fatal message
   */
  fatal(message: string, error?: Error, data?: Record<string, any>, category = 'general'): void {
    this.log(LogLevel.FATAL, message, category, data, error);
  }

  /**
   * Log payment-related events
   */
  payment(message: string, data?: Record<string, any>): void {
    this.log(LogLevel.INFO, message, 'payment', data);
  }

  /**
   * Log network-related events
   */
  network(message: string, data?: Record<string, any>): void {
    this.log(LogLevel.INFO, message, 'network', data);
  }

  /**
   * Log security-related events
   */
  security(message: string, data?: Record<string, any>): void {
    this.log(LogLevel.WARN, message, 'security', data);
  }

  /**
   * Core logging method
   */
  private log(
    level: LogLevel,
    message: string,
    category: string,
    data?: Record<string, any>,
    error?: Error
  ): void {
    // Check if level should be logged
    if (level < this.config.level) {
      return;
    }

    const entry: LogEntry = {
      timestamp: new Date(),
      level,
      message,
      category,
      data,
      error,
      source: 'facilitator',
    };

    // Apply filters
    if (this.config.enableFiltering && !this.shouldLog(entry)) {
      return;
    }

    // Update stats
    this.updateStats(entry);

    // Add to buffer for aggregation
    this.buffer.push(entry);

    // Immediate logging for high-priority messages
    if (level >= LogLevel.ERROR) {
      this.flushEntry(entry);
    }

    this.emit('logEntry', entry);
  }

  /**
   * Check if entry should be logged based on filters
   */
  private shouldLog(entry: LogEntry): boolean {
    for (const filter of this.config.filters) {
      // Category filter
      if (filter.category && entry.category !== filter.category) {
        continue;
      }

      // Level filter
      if (filter.level !== undefined && entry.level < filter.level) {
        continue;
      }

      // Message pattern filter
      if (filter.messagePattern && !filter.messagePattern.test(entry.message)) {
        continue;
      }

      // Data pattern filter
      if (filter.dataPattern && entry.data) {
        const matchesData = Object.entries(filter.dataPattern).every(([key, value]) => {
          return entry.data![key] === value;
        });
        if (!matchesData) continue;
      }

      // Tag filters
      if (filter.includeTags && entry.tags) {
        const hasIncludedTag = filter.includeTags.some(tag => entry.tags!.includes(tag));
        if (!hasIncludedTag) continue;
      }

      if (filter.excludeTags && entry.tags) {
        const hasExcludedTag = filter.excludeTags.some(tag => entry.tags!.includes(tag));
        if (hasExcludedTag) continue;
      }

      return true;
    }

    return false;
  }

  /**
   * Flush a single log entry
   */
  private flushEntry(entry: LogEntry): void {
    if (this.config.enableConsole) {
      this.logToConsole(entry);
    }

    if (this.config.enableFile) {
      this.logToFile(entry);
    }
  }

  /**
   * Flush aggregated log entries
   */
  private flushBuffer(): void {
    if (this.buffer.length === 0) return;

    // Group entries by level and category for aggregation
    const aggregated = this.aggregateEntries(this.buffer);

    // Log aggregated data
    if (this.config.enableConsole) {
      console.log('📊 Log Aggregation:', aggregated);
    }

    // Clear buffer
    this.buffer = [];
  }

  /**
   * Aggregate log entries
   */
  private aggregateEntries(entries: LogEntry[]): Record<string, any> {
    const aggregated: Record<string, any> = {
      period: {
        start: entries[0]?.timestamp,
        end: entries[entries.length - 1]?.timestamp,
        duration: entries.length > 1 ?
          entries[entries.length - 1].timestamp.getTime() - entries[0].timestamp.getTime() : 0,
      },
      summary: {
        total: entries.length,
        byLevel: {} as Record<string, number>,
        byCategory: {} as Record<string, number>,
        errors: [],
        warnings: [],
      },
    };

    for (const entry of entries) {
      // Count by level
      const levelName = LogLevel[entry.level];
      aggregated.summary.byLevel[levelName] = (aggregated.summary.byLevel[levelName] || 0) + 1;

      // Count by category
      aggregated.summary.byCategory[entry.category] = (aggregated.summary.byCategory[entry.category] || 0) + 1;

      // Collect errors and warnings
      if (entry.level >= LogLevel.ERROR) {
        aggregated.summary.errors.push({
          message: entry.message,
          category: entry.category,
          timestamp: entry.timestamp,
          data: entry.data,
        });
      } else if (entry.level === LogLevel.WARN) {
        aggregated.summary.warnings.push({
          message: entry.message,
          category: entry.category,
          timestamp: entry.timestamp,
        });
      }
    }

    return aggregated;
  }

  /**
   * Log to console with formatting
   */
  private logToConsole(entry: LogEntry): void {
    const levelColors = {
      [LogLevel.DEBUG]: '\x1b[36m', // Cyan
      [LogLevel.INFO]: '\x1b[32m',  // Green
      [LogLevel.WARN]: '\x1b[33m',  // Yellow
      [LogLevel.ERROR]: '\x1b[31m', // Red
      [LogLevel.FATAL]: '\x1b[35m', // Magenta
    };

    const resetColor = '\x1b[0m';
    const levelName = LogLevel[entry.level];
    const color = levelColors[entry.level] || '';

    const timestamp = entry.timestamp.toISOString();
    const prefix = `${color}[${timestamp}] ${levelName} [${entry.category}]${resetColor}`;

    console.log(`${prefix} ${entry.message}`);

    if (entry.data) {
      console.log(`${prefix} Data:`, entry.data);
    }

    if (entry.error) {
      console.log(`${prefix} Error:`, entry.error);
    }
  }

  /**
   * Log to file (simplified implementation)
   */
  private logToFile(entry: LogEntry): void {
    // In production, implement proper file rotation and async writing
    const logLine = JSON.stringify(entry) + '\n';

    if (this.config.filePath) {
      // Use fs.appendFile or a proper logging library
      console.log('File logging not implemented, would write:', logLine);
    }
  }

  /**
   * Start aggregation timer
   */
  private startAggregation(): void {
    this.aggregationTimer = setInterval(() => {
      this.flushBuffer();
    }, this.config.aggregationInterval);
  }

  /**
   * Initialize statistics
   */
  private initializeStats(): void {
    this.stats = {
      totalEntries: 0,
      entriesByLevel: {
        [LogLevel.DEBUG]: 0,
        [LogLevel.INFO]: 0,
        [LogLevel.WARN]: 0,
        [LogLevel.ERROR]: 0,
        [LogLevel.FATAL]: 0,
      },
      entriesByCategory: new Map(),
      averageEntriesPerSecond: 0,
      errorsCount: 0,
      warningsCount: 0,
    };
  }

  /**
   * Update statistics
   */
  private updateStats(entry: LogEntry): void {
    if (!this.config.enableMetrics) return;

    this.stats.totalEntries++;
    this.stats.entriesByLevel[entry.level]++;

    const categoryCount = this.stats.entriesByCategory.get(entry.category) || 0;
    this.stats.entriesByCategory.set(entry.category, categoryCount + 1);

    if (entry.level >= LogLevel.ERROR) {
      this.stats.errorsCount++;
    } else if (entry.level === LogLevel.WARN) {
      this.stats.warningsCount++;
    }

    // Calculate average entries per second
    const elapsedSeconds = (Date.now() - this.startTime) / 1000;
    if (elapsedSeconds > 0) {
      this.stats.averageEntriesPerSecond = this.stats.totalEntries / elapsedSeconds;
    }
  }

  /**
   * Get current statistics
   */
  getStats(): LogStats {
    return { ...this.stats };
  }

  /**
   * Update logger configuration
   */
  updateConfig(newConfig: Partial<LogConfig>): void {
    this.config = { ...this.config, ...newConfig };

    // Restart aggregation if interval changed
    if (this.aggregationTimer && newConfig.aggregationInterval) {
      clearInterval(this.aggregationTimer);
      this.startAggregation();
    }
  }

  /**
   * Add a log filter
   */
  addFilter(filter: LogFilter): void {
    this.config.filters.push(filter);
  }

  /**
   * Remove a log filter
   */
  removeFilter(index: number): void {
    if (index >= 0 && index < this.config.filters.length) {
      this.config.filters.splice(index, 1);
    }
  }

  /**
   * Flush all buffered entries
   */
  flush(): void {
    this.flushBuffer();
  }

  /**
   * Close logger and cleanup resources
   */
  close(): void {
    if (this.aggregationTimer) {
      clearInterval(this.aggregationTimer);
    }
    this.flush();
  }
}

/**
 * Create a configured logger instance
 */
export function createLogger(config?: Partial<LogConfig>): StructuredLogger {
  return new StructuredLogger(config);
}

/**
 * Global logger instance for convenience
 */
export const logger = createLogger();
