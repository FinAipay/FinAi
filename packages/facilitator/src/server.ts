/**
 * Facilitator HTTP Server
 *
 * Express server providing the x402 facilitator API endpoints.
 */

import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import {
  FacilitatorService,
  FacilitatorConfig
} from './facilitator';
import {
  FacilitatorVerifyRequestSchema,
  FacilitatorSettleRequestSchema,
  ApiResponse,
  createFinAIError,
  ERROR_CODES
} from '@finai/core';

export interface ServerConfig {
  /** Server port */
  port: number;

  /** Server host */
  host: string;

  /** CORS configuration */
  cors: {
    origin: string | string[];
    credentials: boolean;
  };

  /** Request timeout (ms) */
  timeout: number;
}

export class FacilitatorServer {
  private app: express.Application;
  private facilitator: FacilitatorService;
  private config: ServerConfig;

  constructor(
    facilitator: FacilitatorService,
    config: ServerConfig
  ) {
    this.facilitator = facilitator;
    this.config = config;
    this.app = this.createApp();
    this.setupRoutes();
    this.setupMiddleware();
  }

  /**
   * Start the server
   */
  async start(): Promise<void> {
    return new Promise((resolve) => {
      this.app.listen(this.config.port, this.config.host, () => {
        console.log(`Facilitator server listening at http://${this.config.host}:${this.config.port}`);
        resolve();
      });
    });
  }

  /**
   * Stop the server
   */
  async stop(): Promise<void> {
    await this.facilitator.close();
  }

  /**
   * Get the Express app instance
   */
  getApp(): express.Application {
    return this.app;
  }

  /**
   * Create Express application
   */
  private createApp(): express.Application {
    const app = express();

    // Security middleware
    app.use(helmet());

    // CORS
    app.use(cors(this.config.cors));

    // Body parsing
    app.use(express.json({ limit: '10mb' }));
    app.use(express.urlencoded({ extended: true }));

    // Request timeout
    app.use((req, res, next) => {
      res.setTimeout(this.config.timeout, () => {
        res.status(408).json({
          success: false,
          error: 'Request timeout'
        });
      });
      next();
    });

    return app;
  }

  /**
   * Setup API routes
   */
  private setupRoutes(): void {
    // Health check
    this.app.get('/health', this.handleHealth.bind(this));

    // Get supported payment kinds
    this.app.get('/supported', this.handleSupported.bind(this));

    // Get network information
    this.app.get('/networks/:networkId', this.handleNetworkInfo.bind(this));

    // Get scheme information
    this.app.get('/schemes/:schemeId', this.handleSchemeInfo.bind(this));

    // Verify payment
    this.app.post('/verify', this.handleVerify.bind(this));

    // Settle payment
    this.app.post('/settle', this.handleSettle.bind(this));

    // Get metrics
    this.app.get('/metrics', this.handleMetrics.bind(this));

    // Get health status
    this.app.get('/health/status', this.handleHealthStatus.bind(this));

    // Configuration management
    this.app.get('/config', this.handleGetConfig.bind(this));
    this.app.patch('/config', this.handleUpdateConfig.bind(this));
    this.app.post('/config/networks/:networkId', this.handleAddNetwork.bind(this));
    this.app.put('/config/networks/:networkId', this.handleUpdateNetwork.bind(this));
    this.app.delete('/config/networks/:networkId', this.handleRemoveNetwork.bind(this));
    this.app.post('/config/schemes/:schemeId', this.handleAddScheme.bind(this));
    this.app.put('/config/schemes/:schemeId', this.handleUpdateScheme.bind(this));
    this.app.delete('/config/schemes/:schemeId', this.handleRemoveScheme.bind(this));
    this.app.post('/config/save', this.handleSaveConfig.bind(this));
    this.app.post('/config/load', this.handleLoadConfig.bind(this));

    // Get pool statistics (debug endpoint)
    this.app.get('/stats', this.handleStats.bind(this));

    // 404 handler
    this.app.use('*', (req, res) => {
      res.status(404).json({
        success: false,
        error: 'Endpoint not found'
      });
    });
  }

  /**
   * Setup error handling middleware
   */
  private setupMiddleware(): void {
    // Error handling middleware
    this.app.use((error: any, req: Request, res: Response, next: express.NextFunction) => {
      const requestId = this.generateRequestId();

      console.error(`[${requestId}] 💥 UNCAUGHT ERROR: ${req.method} ${req.url}`);
      console.error(`[${requestId}] 📋 Error:`, error.message || error);
      console.error(`[${requestId}] 📊 Stack:`, error.stack);

      const response: ApiResponse = {
        success: false,
        error: error.message || 'Internal server error',
      };

      res.status(error.statusCode || 500).json(response);
    });
  }

  /**
   * Handle health check
   */
  private async handleHealth(req: Request, res: Response): Promise<void> {
    const startTime = Date.now();

    try {
      console.log(`[HEALTH] 🔍 Health check request from ${req.ip}`);

      const healthy = await this.facilitator.healthCheck();

      const response: ApiResponse = {
        success: true,
        data: {
          status: healthy ? 'healthy' : 'unhealthy',
          timestamp: new Date().toISOString(),
          version: process.env.npm_package_version || '1.0.0',
        }
      };

      console.log(`[HEALTH] ✅ Status: ${healthy ? 'healthy' : 'unhealthy'} (${Date.now() - startTime}ms)`);
      res.json(response);
    } catch (error) {
      console.error(`[HEALTH] ❌ Health check failed:`, error);

      const response: ApiResponse = {
        success: false,
        error: 'Health check failed'
      };

      res.status(500).json(response);
    }
  }

  /**
   * Handle supported payment kinds
   */
  private handleSupported(req: Request, res: Response): void {
    const startTime = Date.now();

    try {
      console.log(`[SUPPORTED] 📋 Supported kinds request from ${req.ip}`);

      const supported = this.facilitator.getSupportedKinds();

      const response: ApiResponse = {
        success: true,
        data: supported
      };

      console.log(`[SUPPORTED] ✅ Returned ${supported.kinds.length} supported payment kinds (${Date.now() - startTime}ms)`);
      res.json(response);
    } catch (error) {
      console.error(`[SUPPORTED] ❌ Failed to get supported kinds:`, error);

      const response: ApiResponse = {
        success: false,
        error: 'Failed to get supported kinds'
      };

      res.status(500).json(response);
    }
  }

  /**
   * Handle payment verification
   */
  private async handleVerify(req: Request, res: Response): Promise<void> {
    const requestId = this.generateRequestId();
    const startTime = Date.now();

    try {
      console.log(`[${requestId}] 🔍 VERIFY REQUEST: ${req.method} ${req.url}`);
      console.log(`[${requestId}] 📋 Request body:`, JSON.stringify(req.body, null, 2));

      // Validate request body
      const validation = FacilitatorVerifyRequestSchema.safeParse(req.body);
      if (!validation.success) {
        console.error(`[${requestId}] ❌ VALIDATION FAILED: Invalid request body`);
        console.error(`[${requestId}] 📝 Validation errors:`, validation.error.errors);

        const response: ApiResponse = {
          success: false,
          error: 'Invalid request body',
          data: validation.error.errors
        };
        res.status(400).json(response);

        console.log(`[${requestId}] ⏱️  RESPONSE TIME: ${Date.now() - startTime}ms`);
        return;
      }

      const { paymentPayload, paymentRequirements } = validation.data;

      console.log(`[${requestId}] ✅ REQUEST VALIDATED`);
      console.log(`[${requestId}] 💰 Payment: ${paymentRequirements.scheme} on ${paymentRequirements.network}`);
      console.log(`[${requestId}] 💰 Amount: ${paymentRequirements.maxAmountRequired}`);
      console.log(`[${requestId}] 🎯 Recipient: ${paymentRequirements.payTo}`);

      // Verify payment
      console.log(`[${requestId}] 🔐 Starting payment verification...`);
      const result = await this.facilitator.verifyPayment(paymentPayload, paymentRequirements);

      // Log verification result
      if (result.isValid) {
        console.log(`[${requestId}] ✅ VERIFICATION SUCCESS`);
        console.log(`[${requestId}] 👤 Payer: ${result.payer}`);
      } else {
        console.error(`[${requestId}] ❌ VERIFICATION FAILED`);
        console.error(`[${requestId}] 📋 Reason: ${result.invalidReason}`);
      }

      // Return x402 compliant response directly
      res.json(result);

      console.log(`[${requestId}] ⏱️  RESPONSE TIME: ${Date.now() - startTime}ms`);
    } catch (error) {
      console.error(`[${requestId}] 💥 UNEXPECTED ERROR in verification:`, error);

      // Return x402 compliant error response
      const errorResponse = {
        isValid: false,
        invalidReason: 'internal_error' as const
      };

      res.status(500).json(errorResponse);
      console.log(`[${requestId}] ⏱️  RESPONSE TIME: ${Date.now() - startTime}ms`);
    }
  }

  /**
   * Handle payment settlement
   */
  private async handleSettle(req: Request, res: Response): Promise<void> {
    const requestId = this.generateRequestId();
    const startTime = Date.now();

    try {
      console.log(`[${requestId}] 💸 SETTLE REQUEST: ${req.method} ${req.url}`);
      console.log(`[${requestId}] 📋 Request body:`, JSON.stringify(req.body, null, 2));

      // Validate request body
      const validation = FacilitatorSettleRequestSchema.safeParse(req.body);
      if (!validation.success) {
        console.error(`[${requestId}] ❌ VALIDATION FAILED: Invalid request body`);
        console.error(`[${requestId}] 📝 Validation errors:`, validation.error.errors);

        const response: ApiResponse = {
          success: false,
          error: 'Invalid request body',
          data: validation.error.errors
        };
        res.status(400).json(response);

        console.log(`[${requestId}] ⏱️  RESPONSE TIME: ${Date.now() - startTime}ms`);
        return;
      }

      const { paymentPayload, paymentRequirements } = validation.data;

      console.log(`[${requestId}] ✅ REQUEST VALIDATED`);
      console.log(`[${requestId}] 💰 Payment: ${paymentRequirements.scheme} on ${paymentRequirements.network}`);
      console.log(`[${requestId}] 💰 Amount: ${paymentRequirements.maxAmountRequired}`);
      console.log(`[${requestId}] 🎯 Recipient: ${paymentRequirements.payTo}`);

      // Settle payment
      console.log(`[${requestId}] 🚀 Starting payment settlement...`);
      const result = await this.facilitator.settlePayment(paymentPayload, paymentRequirements);

      // Log settlement result
      if (result.success) {
        console.log(`[${requestId}] ✅ SETTLEMENT SUCCESS`);
        console.log(`[${requestId}] 🔗 Transaction: ${result.transaction}`);
        console.log(`[${requestId}] 👤 Payer: ${result.payer}`);
        console.log(`[${requestId}] 🌐 Network: ${result.network}`);
      } else {
        console.error(`[${requestId}] ❌ SETTLEMENT FAILED`);
        console.error(`[${requestId}] 📋 Reason: ${result.errorReason}`);
        console.error(`[${requestId}] 🌐 Network: ${result.network}`);
      }

      // Return x402 compliant response directly
      res.json(result);

      console.log(`[${requestId}] ⏱️  RESPONSE TIME: ${Date.now() - startTime}ms`);
    } catch (error) {
      console.error(`[${requestId}] 💥 UNEXPECTED ERROR in settlement:`, error);

      // Return x402 compliant error response
      const errorResponse = {
        success: false,
        errorReason: 'internal_error' as const,
        transaction: '',
        network: 'unknown'
      };

      res.status(500).json(errorResponse);
      console.log(`[${requestId}] ⏱️  RESPONSE TIME: ${Date.now() - startTime}ms`);
    }
  }

  /**
   * Handle network information
   */
  private handleNetworkInfo(req: Request, res: Response): void {
    try {
      const { networkId } = req.params;
      const networkInfo = this.facilitator.getNetworkInfo(networkId);

      if (!networkInfo) {
        const response: ApiResponse = {
          success: false,
          error: 'Network not found'
        };
        return res.status(404).json(response);
      }

      const response: ApiResponse = {
        success: true,
        data: networkInfo
      };

      res.json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        error: 'Failed to get network information'
      };

      res.status(500).json(response);
    }
  }

  /**
   * Handle scheme information
   */
  private handleSchemeInfo(req: Request, res: Response): void {
    try {
      const { schemeId } = req.params;
      const schemeInfo = this.facilitator.getSchemeInfo(schemeId);

      if (!schemeInfo) {
        const response: ApiResponse = {
          success: false,
          error: 'Scheme not found'
        };
        return res.status(404).json(response);
      }

      const response: ApiResponse = {
        success: true,
        data: schemeInfo
      };

      res.json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        error: 'Failed to get scheme information'
      };

      res.status(500).json(response);
    }
  }

  /**
   * Handle metrics
   */
  private handleMetrics(req: Request, res: Response): void {
    try {
      const metrics = this.facilitator.getMetrics();

      const response: ApiResponse = {
        success: true,
        data: metrics
      };

      res.json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        error: 'Failed to get metrics'
      };

      res.status(500).json(response);
    }
  }

  /**
   * Handle health status
   */
  private async handleHealthStatus(req: Request, res: Response): Promise<void> {
    try {
      const healthStatus = await this.facilitator.getHealthStatus();

      const response: ApiResponse = {
        success: true,
        data: healthStatus
      };

      res.json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        error: 'Failed to get health status'
      };

      res.status(500).json(response);
    }
  }

  /**
   * Handle get configuration
   */
  private handleGetConfig(req: Request, res: Response): void {
    try {
      const config = this.facilitator.getConfigManager().getConfig();

      const response: ApiResponse = {
        success: true,
        data: config
      };

      res.json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        error: 'Failed to get configuration'
      };

      res.status(500).json(response);
    }
  }

  /**
   * Handle update configuration
   */
  private async handleUpdateConfig(req: Request, res: Response): Promise<void> {
    try {
      const updates = req.body;
      const result = await this.facilitator.updateConfig(updates);

      const response: ApiResponse = {
        success: result.success,
        data: {
          updated: result.success,
          errors: result.errors,
          warnings: result.warnings,
        }
      };

      res.status(result.success ? 200 : 400).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        error: 'Failed to update configuration'
      };

      res.status(500).json(response);
    }
  }

  /**
   * Handle add network
   */
  private async handleAddNetwork(req: Request, res: Response): Promise<void> {
    try {
      const { networkId } = req.params;
      const networkConfig = req.body;
      const result = await this.facilitator.updateNetwork(networkId, networkConfig);

      const response: ApiResponse = {
        success: result.success,
        data: {
          networkId,
          added: result.success,
          errors: result.errors,
        }
      };

      res.status(result.success ? 201 : 400).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        error: 'Failed to add network'
      };

      res.status(500).json(response);
    }
  }

  /**
   * Handle update network
   */
  private async handleUpdateNetwork(req: Request, res: Response): Promise<void> {
    try {
      const { networkId } = req.params;
      const networkConfig = req.body;
      const result = await this.facilitator.updateNetwork(networkId, networkConfig);

      const response: ApiResponse = {
        success: result.success,
        data: {
          networkId,
          updated: result.success,
          errors: result.errors,
        }
      };

      res.status(result.success ? 200 : 400).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        error: 'Failed to update network'
      };

      res.status(500).json(response);
    }
  }

  /**
   * Handle remove network
   */
  private handleRemoveNetwork(req: Request, res: Response): void {
    try {
      const { networkId } = req.params;
      const removed = this.facilitator.getConfigManager().removeNetwork(networkId);

      const response: ApiResponse = {
        success: true,
        data: {
          networkId,
          removed,
        }
      };

      res.status(removed ? 200 : 404).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        error: 'Failed to remove network'
      };

      res.status(500).json(response);
    }
  }

  /**
   * Handle add scheme
   */
  private async handleAddScheme(req: Request, res: Response): Promise<void> {
    try {
      const { schemeId } = req.params;
      const schemeConfig = req.body;
      const result = await this.facilitator.updateScheme(schemeId, schemeConfig);

      const response: ApiResponse = {
        success: result.success,
        data: {
          schemeId,
          added: result.success,
          errors: result.errors,
        }
      };

      res.status(result.success ? 201 : 400).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        error: 'Failed to add scheme'
      };

      res.status(500).json(response);
    }
  }

  /**
   * Handle update scheme
   */
  private async handleUpdateScheme(req: Request, res: Response): Promise<void> {
    try {
      const { schemeId } = req.params;
      const schemeConfig = req.body;
      const result = await this.facilitator.updateScheme(schemeId, schemeConfig);

      const response: ApiResponse = {
        success: result.success,
        data: {
          schemeId,
          updated: result.success,
          errors: result.errors,
        }
      };

      res.status(result.success ? 200 : 400).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        error: 'Failed to update scheme'
      };

      res.status(500).json(response);
    }
  }

  /**
   * Handle remove scheme
   */
  private handleRemoveScheme(req: Request, res: Response): void {
    try {
      const { schemeId } = req.params;
      const removed = this.facilitator.getConfigManager().removeScheme(schemeId);

      const response: ApiResponse = {
        success: true,
        data: {
          schemeId,
          removed,
        }
      };

      res.status(removed ? 200 : 404).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        error: 'Failed to remove scheme'
      };

      res.status(500).json(response);
    }
  }

  /**
   * Handle save configuration
   */
  private async handleSaveConfig(req: Request, res: Response): Promise<void> {
    try {
      const { filePath } = req.body || {};
      const result = await this.facilitator.saveConfig(filePath);

      const response: ApiResponse = {
        success: result.success,
        data: {
          saved: result.success,
          filePath,
          error: result.error,
        }
      };

      res.status(result.success ? 200 : 500).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        error: 'Failed to save configuration'
      };

      res.status(500).json(response);
    }
  }

  /**
   * Handle load configuration
   */
  private async handleLoadConfig(req: Request, res: Response): Promise<void> {
    try {
      const { filePath } = req.body || {};
      const result = await this.facilitator.loadConfig(filePath);

      const response: ApiResponse = {
        success: result.success,
        data: {
          loaded: result.success,
          errors: result.errors,
          warnings: result.warnings,
        }
      };

      res.status(result.success ? 200 : 400).json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        error: 'Failed to load configuration'
      };

      res.status(500).json(response);
    }
  }

  /**
   * Handle statistics (debug endpoint)
   */
  private handleStats(req: Request, res: Response): void {
    try {
      const stats = this.facilitator.getPoolStats();

      const response: ApiResponse = {
        success: true,
        data: stats
      };

      res.json(response);
    } catch (error) {
      const response: ApiResponse = {
        success: false,
        error: 'Failed to get statistics'
      };

      res.status(500).json(response);
    }
  }

  /**
   * Generate a unique request ID for logging
   */
  private generateRequestId(): string {
    return `REQ_${Date.now()}_${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
  }
}

/**
 * Create and start facilitator server
 */
  export async function createFacilitatorServer(
    facilitator: FacilitatorService,
    serverConfig: ServerConfig
  ): Promise<FacilitatorServer> {
    const server = new FacilitatorServer(facilitator, serverConfig);
    await server.start();
    return server;
  }
