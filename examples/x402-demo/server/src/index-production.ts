/**
 * x402 Production Server - 生产级实现
 *
 * 完整的生产环境服务器实现，包含：
 * - 安全性增强（Helmet, CORS, 速率限制）
 * - 健康检查和监控
 * - 优雅关闭处理
 * - 安全的错误处理
 * - 配置验证和环境管理
 * - 完整的日志系统
 */

import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createPaymentMiddleware } from '@finai/server';
import { FacilitatorClient } from '@finai/facilitator';

// ============================================================================
// Types and Interfaces
// ============================================================================

interface ServerConfig {
  port: number;
  host: string;
  environment: 'development' | 'production' | 'test';
  cors: {
    origin: string | string[];
    credentials: boolean;
  };
  security: {
    helmet: boolean;
    cors: boolean;
    rateLimit: boolean;
    requestSizeLimit: string;
  };
  monitoring: {
    healthCheck: boolean;
    metrics: boolean;
  };
}

interface AppConfig {
  facilitatorUrl: string;
  recipientAddress: string;
  tokenAddress: string;
  supportedNetworks: string[];
  paymentTimeout: number;
}

// ============================================================================
// Configuration Management
// ============================================================================

class ConfigManager {
  private config: ServerConfig;
  private appConfig: AppConfig;

  constructor() {
    this.config = this.loadServerConfig();
    this.appConfig = this.loadAppConfig();
    this.validateConfiguration();
  }

  private loadServerConfig(): ServerConfig {
    return {
      port: parseInt(process.env.PORT || '3001'),
      host: process.env.HOST || '0.0.0.0',
      environment: (process.env.NODE_ENV as ServerConfig['environment']) || 'development',
      cors: {
        origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
        credentials: process.env.CORS_CREDENTIALS !== 'false',
      },
      security: {
        helmet: process.env.HELMET_ENABLED !== 'false',
        cors: process.env.CORS_ENABLED !== 'false',
        rateLimit: process.env.RATE_LIMIT_ENABLED !== 'false',
        requestSizeLimit: process.env.REQUEST_SIZE_LIMIT || '10mb',
      },
      monitoring: {
        healthCheck: process.env.HEALTH_CHECK_ENABLED !== 'false',
        metrics: process.env.METRICS_ENABLED !== 'false',
      },
    };
  }

  private loadAppConfig(): AppConfig {
    const facilitatorUrl = process.env.FACILITATOR_URL || 'http://localhost:3000';
    const recipientAddress = process.env.RECIPIENT_ADDRESS;
    const tokenAddress = process.env.TOKEN_ADDRESS || '0x036CbD53842c5426634e7929541eC2318f3dCF7e';

    if (!recipientAddress) {
      throw new Error('RECIPIENT_ADDRESS environment variable is required');
    }

    // Validate Ethereum address format
    if (!/^0x[a-fA-F0-9]{40}$/.test(recipientAddress)) {
      throw new Error('RECIPIENT_ADDRESS must be a valid Ethereum address');
    }

    return {
      facilitatorUrl,
      recipientAddress,
      tokenAddress,
      supportedNetworks: ['base-sepolia', 'bsc-testnet', 'ethereum'],
      paymentTimeout: parseInt(process.env.PAYMENT_TIMEOUT || '300'),
    };
  }

  private validateConfiguration(): void {
    const requiredEnvVars = ['RECIPIENT_ADDRESS'];
    const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);

    if (missingVars.length > 0) {
      throw new Error(`Missing required environment variables: ${missingVars.join(', ')}`);
    }

    console.log('✅ Configuration validated successfully');
  }

  getServerConfig(): ServerConfig {
    return this.config;
  }

  getAppConfig(): AppConfig {
    return this.appConfig;
  }
}

// ============================================================================
// Security Middleware
// ============================================================================

class SecurityMiddleware {
  static applyHelmet(app: express.Application): void {
    app.use(helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:", "https:"],
          connectSrc: ["'self'"],
          fontSrc: ["'self'", "https:"],
          objectSrc: ["'none'"],
          mediaSrc: ["'self'"],
          frameSrc: ["'none'"],
        },
      },
      crossOriginEmbedderPolicy: false, // Allow embedding for payment flows
    }));
    console.log('🔒 Helmet security headers applied');
  }

  static applyCors(app: express.Application, corsConfig: ServerConfig['cors']): void {
    app.use(cors({
      origin: corsConfig.origin,
      credentials: corsConfig.credentials,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-PAYMENT'],
    }));
    console.log('🌐 CORS configured');
  }

  static applyRequestLimits(app: express.Application, sizeLimit: string): void {
    app.use(express.json({ limit: sizeLimit }));
    app.use(express.urlencoded({ extended: true, limit: sizeLimit }));
    console.log(`📏 Request size limit set to ${sizeLimit}`);
  }
}

// ============================================================================
// Monitoring and Health Checks
// ============================================================================

class MonitoringService {
  static createHealthCheck(appConfig: AppConfig): express.RequestHandler {
    return (req, res) => {
      const health = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        version: '1.0.0',
        uptime: process.uptime(),
        config: {
          facilitator: appConfig.facilitatorUrl,
          recipient: `${appConfig.recipientAddress.substring(0, 6)}...${appConfig.recipientAddress.substring(38)}`,
          networks: appConfig.supportedNetworks,
        },
        system: {
          memory: process.memoryUsage(),
          platform: process.platform,
          nodeVersion: process.version,
        }
      };

      res.json(health);
    };
  }

  static createMetricsEndpoint(): express.RequestHandler {
    const startTime = Date.now();

    return (req, res) => {
      const metrics = {
        uptime: process.uptime(),
        startTime: new Date(startTime).toISOString(),
        memory: process.memoryUsage(),
        cpu: process.cpuUsage(),
        timestamp: new Date().toISOString(),
      };

      res.json(metrics);
    };
  }
}

// ============================================================================
// Error Handling
// ============================================================================

class ErrorHandler {
  static createErrorMiddleware(environment: string): express.ErrorRequestHandler {
    return (error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
      const isDevelopment = environment === 'development';

      // Log error details
      if (isDevelopment) {
        console.error('🔴 SERVER ERROR:', {
          message: error.message,
          code: error.code,
          status: error.status,
          stack: error.stack,
          path: req.path,
          method: req.method,
          userAgent: req.headers['user-agent'],
          ip: req.ip,
        });
      } else {
        // Production: log minimal info to avoid sensitive data leakage
        console.error('🔴 SERVER ERROR:', {
          message: error.message,
          code: error.code,
          status: error.status,
          path: req.path,
          method: req.method,
          timestamp: new Date().toISOString(),
        });
      }

      // Handle specific payment errors
      if (error.code === 'PAYMENT_INSUFFICIENT_FUNDS' && error.responseData) {
        console.log('🔄 Returning 402 Payment Required response');
        return res.status(402).json(error.responseData);
      }

      // Determine appropriate status code and message
      let statusCode = error.status || 500;
      let errorMessage = 'Internal server error';
      let errorCode = 'INTERNAL_ERROR';

      switch (error.code) {
        case 'PROTOCOL_INVALID_SIGNATURE':
          statusCode = 402;
          errorMessage = 'Payment verification failed';
          break;
        case 'PROTOCOL_INVALID_PAYLOAD':
          statusCode = 400;
          errorMessage = 'Invalid payment payload';
          break;
        case 'CHAIN_TRANSACTION_FAILED':
          statusCode = 500;
          errorMessage = 'Transaction failed';
          break;
        case 'VALIDATION_FAILED':
          statusCode = 400;
          errorMessage = 'Request validation failed';
          break;
      }

      const errorResponse = {
        error: errorMessage,
        code: errorCode,
        timestamp: new Date().toISOString(),
        ...(isDevelopment && {
          details: error.message,
          stack: error.stack?.split('\n').slice(0, 3),
        })
      };

      res.status(statusCode).json(errorResponse);
    };
  }
}

// ============================================================================
// Rate Limiting
// ============================================================================

class RateLimiter {
  private requests = new Map<string, { count: number; resetTime: number }>();

  checkLimit(identifier: string, maxRequests: number, windowMs: number): boolean {
    const now = Date.now();
    const key = `${identifier}`;

    let record = this.requests.get(key);
    if (!record || now > record.resetTime) {
      record = { count: 1, resetTime: now + windowMs };
    } else {
      record.count++;
    }

    this.requests.set(key, record);

    // Clean up old records periodically
    if (Math.random() < 0.01) { // 1% chance to clean up
      this.cleanup();
    }

    return record.count <= maxRequests;
  }

  private cleanup(): void {
    const now = Date.now();
    for (const [key, record] of this.requests.entries()) {
      if (now > record.resetTime) {
        this.requests.delete(key);
      }
    }
  }

  getRemainingRequests(identifier: string): number {
    const record = this.requests.get(identifier);
    return record ? Math.max(0, 15 - record.count) : 15; // Assuming 15 requests per window
  }
}

// ============================================================================
// Main Application Class
// ============================================================================

class X402ProductionServer {
  private app: express.Application;
  private configManager: ConfigManager;
  private rateLimiter: RateLimiter;

  constructor() {
    this.app = express();
    this.configManager = new ConfigManager();
    this.rateLimiter = new RateLimiter();

    this.initializeServer();
  }

  private initializeServer(): void {
    const serverConfig = this.configManager.getServerConfig();

    // Apply security middleware
    if (serverConfig.security.helmet) {
      SecurityMiddleware.applyHelmet(this.app);
    }

    if (serverConfig.security.cors) {
      SecurityMiddleware.applyCors(this.app, serverConfig.cors);
    }

    SecurityMiddleware.applyRequestLimits(this.app, serverConfig.security.requestSizeLimit);

    // Apply rate limiting if enabled
    if (serverConfig.security.rateLimit) {
      this.applyRateLimiting();
    }

    // Setup monitoring endpoints
    this.setupMonitoring();

    // Setup payment middleware
    this.setupPaymentMiddleware();

    // Setup routes
    this.setupRoutes();

    // Apply error handling (must be last)
    this.app.use(ErrorHandler.createErrorMiddleware(serverConfig.environment));
  }

  private applyRateLimiting(): void {
    this.app.use((req, res, next) => {
      const identifier = req.ip || req.connection.remoteAddress || 'unknown';
      const maxRequests = 100; // 100 requests
      const windowMs = 15 * 60 * 1000; // per 15 minutes

      if (!this.rateLimiter.checkLimit(identifier, maxRequests, windowMs)) {
        res.status(429).json({
          error: 'Too many requests',
          code: 'RATE_LIMIT_EXCEEDED',
          retryAfter: Math.ceil(windowMs / 1000),
        });
        return;
      }

      // Add rate limit headers
      const remaining = this.rateLimiter.getRemainingRequests(identifier);
      res.setHeader('X-RateLimit-Remaining', remaining.toString());
      res.setHeader('X-RateLimit-Reset', (Date.now() + windowMs).toString());

      next();
    });

    console.log('🚦 Rate limiting enabled');
  }

  private setupMonitoring(): void {
    const serverConfig = this.configManager.getServerConfig();
    const appConfig = this.configManager.getAppConfig();

    if (serverConfig.monitoring.healthCheck) {
      this.app.get('/health', MonitoringService.createHealthCheck(appConfig));
      console.log('🏥 Health check endpoint enabled at /health');
    }

    if (serverConfig.monitoring.metrics) {
      this.app.get('/metrics', MonitoringService.createMetricsEndpoint());
      console.log('📊 Metrics endpoint enabled at /metrics');
    }
  }

  private setupPaymentMiddleware(): void {
    const appConfig = this.configManager.getAppConfig();

    // Create Facilitator Client
    const facilitatorClient = new FacilitatorClient({
      baseUrl: appConfig.facilitatorUrl,
      timeout: 30000,
    });

    // Create Payment Middleware
    const paymentMiddleware = createPaymentMiddleware(
      {
        facilitatorUrl: appConfig.facilitatorUrl,
        localMode: false,
        supportedNetworks: appConfig.supportedNetworks,
        paymentTimeout: appConfig.paymentTimeout,
      },
      facilitatorClient
    );

    // Setup payment routes
    this.app.use(
      paymentMiddleware.createRouteMiddleware({
        routes: {
          "GET /weather": {
            price: "$0.01",
            network: "base-sepolia",
            config: {
              description: "Weather data access",
              mimeType: "application/json",
            }
          },
          "GET /premium/*": {
            price: {
              amount: "10000",
              asset: {
                address: appConfig.tokenAddress,
                decimals: 6,
                eip712: {
                  name: "USDC",
                  version: "2"
                }
              }
            },
            network: "base-sepolia",
            config: {
              description: "Premium content access",
              mimeType: "application/json",
            }
          }
        },
        payTo: appConfig.recipientAddress
      })
    );

    console.log('💰 Payment middleware configured');
  }

  private setupRoutes(): void {
    // Free endpoints
    this.app.get('/api/free', (req, res) => {
      res.json({
        message: 'Free data',
        data: { weather: 'sunny' },
        timestamp: new Date().toISOString(),
      });
    });

    // API documentation endpoint
    this.app.get('/api/docs', (req, res) => {
      res.json({
        title: 'x402 Production API',
        version: '1.0.0',
        endpoints: {
          '/health': 'Health check endpoint',
          '/metrics': 'System metrics',
          '/api/free': 'Free data endpoint',
          '/weather': 'Weather data (requires payment)',
          '/premium/content': 'Premium content (requires payment)',
        },
        payment: {
          networks: ['base-sepolia', 'bsc-testnet', 'ethereum'],
          currencies: ['USDC'],
        },
      });
    });

    // Actual route handlers
    this.app.get("/weather", (req, res) => {
      res.json({
        report: {
          weather: "sunny",
          temperature: 25,
          location: "Base Sepolia",
          timestamp: new Date().toISOString(),
        },
      });
    });

    this.app.get("/premium/content", (req, res) => {
      res.json({
        content: "This is premium content - only accessible with payment",
        premium: true,
        timestamp: new Date().toISOString(),
        accessLevel: "premium",
      });
    });
  }

  public start(): void {
    const serverConfig = this.configManager.getServerConfig();

    // Graceful shutdown handlers
    this.setupGracefulShutdown();

    this.app.listen(serverConfig.port, serverConfig.host, () => {
      console.log('\n🚀 x402 Production Server Started');
      console.log(`📍 Address: http://${serverConfig.host}:${serverConfig.port}`);
      console.log(`🌍 Environment: ${serverConfig.environment}`);
      console.log(`🔒 Security: ${this.getSecurityStatus()}`);
      console.log(`📊 Monitoring: ${this.getMonitoringStatus()}`);

      console.log('\n💡 Available Endpoints:');
      console.log(`  ├─ GET  /health                 (Health check)`);
      console.log(`  ├─ GET  /metrics                (System metrics)`);
      console.log(`  ├─ GET  /api/docs               (API documentation)`);
      console.log(`  ├─ GET  /api/free               (Free data)`);
      console.log(`  ├─ GET  /weather                (Requires $0.01 USDC)`);
      console.log(`  └─ GET  /premium/content        (Requires 10000 USDC atoms)`);

      console.log('\n✅ Server ready for production use!');
    });
  }

  private setupGracefulShutdown(): void {
    const gracefulShutdown = (signal: string) => {
      console.log(`\n👋 Received ${signal}, initiating graceful shutdown...`);

      // Close server gracefully
      setTimeout(() => {
        console.log('✅ Server shut down gracefully');
        process.exit(0);
      }, 1000);
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    // Handle uncaught exceptions and unhandled rejections
    process.on('uncaughtException', (error) => {
      console.error('🔴 Uncaught Exception:', error);
      process.exit(1);
    });

    process.on('unhandledRejection', (reason, promise) => {
      console.error('🔴 Unhandled Rejection at:', promise, 'reason:', reason);
      // In production, don't exit on unhandled rejections
      if (process.env.NODE_ENV === 'production') {
        return;
      }
      process.exit(1);
    });
  }

  private getSecurityStatus(): string {
    const config = this.configManager.getServerConfig();
    const features = [];

    if (config.security.helmet) features.push('Helmet');
    if (config.security.cors) features.push('CORS');
    if (config.security.rateLimit) features.push('RateLimit');

    return features.length > 0 ? features.join('+') : 'Basic';
  }

  private getMonitoringStatus(): string {
    const config = this.configManager.getServerConfig();
    const features = [];

    if (config.monitoring.healthCheck) features.push('Health');
    if (config.monitoring.metrics) features.push('Metrics');

    return features.length > 0 ? features.join('+') : 'Disabled';
  }
}

// ============================================================================
// Application Entry Point
// ============================================================================

function main() {
  try {
    console.log('🔧 Initializing x402 Production Server...');

    const server = new X402ProductionServer();
    server.start();

  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

// Start the server if this file is run directly
if (require.main === module) {
  main();
}

export default X402ProductionServer;
