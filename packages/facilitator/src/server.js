import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { FacilitatorVerifyRequestSchema, FacilitatorSettleRequestSchema } from '@finai/core';
export class FacilitatorServer {
    app;
    facilitator;
    config;
    constructor(facilitator, config) {
        this.facilitator = facilitator;
        this.config = config;
        this.app = this.createApp();
        this.setupRoutes();
        this.setupMiddleware();
    }
    async start() {
        return new Promise((resolve) => {
            this.app.listen(this.config.port, this.config.host, () => {
                console.log(`Facilitator server listening at http://${this.config.host}:${this.config.port}`);
                resolve();
            });
        });
    }
    async stop() {
        await this.facilitator.close();
    }
    getApp() {
        return this.app;
    }
    createApp() {
        const app = express();
        app.use(helmet());
        app.use(cors(this.config.cors));
        app.use(express.json({ limit: '10mb' }));
        app.use(express.urlencoded({ extended: true }));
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
    setupRoutes() {
        this.app.get('/health', this.handleHealth.bind(this));
        this.app.get('/supported', this.handleSupported.bind(this));
        this.app.get('/networks/:networkId', this.handleNetworkInfo.bind(this));
        this.app.get('/schemes/:schemeId', this.handleSchemeInfo.bind(this));
        this.app.post('/verify', this.handleVerify.bind(this));
        this.app.post('/settle', this.handleSettle.bind(this));
        this.app.get('/metrics', this.handleMetrics.bind(this));
        this.app.get('/health/status', this.handleHealthStatus.bind(this));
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
        this.app.get('/stats', this.handleStats.bind(this));
        this.app.use('*', (req, res) => {
            res.status(404).json({
                success: false,
                error: 'Endpoint not found'
            });
        });
    }
    setupMiddleware() {
        this.app.use((error, req, res, next) => {
            console.error('Request error:', error);
            const response = {
                success: false,
                error: error.message || 'Internal server error',
            };
            res.status(error.statusCode || 500).json(response);
        });
    }
    async handleHealth(req, res) {
        try {
            const healthy = await this.facilitator.healthCheck();
            const response = {
                success: true,
                data: {
                    status: healthy ? 'healthy' : 'unhealthy',
                    timestamp: new Date().toISOString(),
                    version: process.env.npm_package_version || '1.0.0',
                }
            };
            res.json(response);
        }
        catch (error) {
            const response = {
                success: false,
                error: 'Health check failed'
            };
            res.status(500).json(response);
        }
    }
    handleSupported(req, res) {
        try {
            const supported = this.facilitator.getSupportedKinds();
            const response = {
                success: true,
                data: supported
            };
            res.json(response);
        }
        catch (error) {
            const response = {
                success: false,
                error: 'Failed to get supported kinds'
            };
            res.status(500).json(response);
        }
    }
    async handleVerify(req, res) {
        try {
            const validation = FacilitatorVerifyRequestSchema.safeParse(req.body);
            if (!validation.success) {
                const response = {
                    success: false,
                    error: 'Invalid request body',
                    data: validation.error.errors
                };
                res.status(400).json(response);
                return;
            }
            const { paymentPayload, paymentRequirements } = validation.data;
            const result = await this.facilitator.verifyPayment(paymentPayload, paymentRequirements);
            res.json(result);
        }
        catch (error) {
            const errorResponse = {
                isValid: false,
                invalidReason: 'internal_error'
            };
            res.status(500).json(errorResponse);
        }
    }
    async handleSettle(req, res) {
        try {
            const validation = FacilitatorSettleRequestSchema.safeParse(req.body);
            if (!validation.success) {
                const response = {
                    success: false,
                    error: 'Invalid request body',
                    data: validation.error.errors
                };
                res.status(400).json(response);
                return;
            }
            const { paymentPayload, paymentRequirements } = validation.data;
            const result = await this.facilitator.settlePayment(paymentPayload, paymentRequirements);
            res.json(result);
        }
        catch (error) {
            const errorResponse = {
                success: false,
                errorReason: 'internal_error',
                transaction: '',
                network: 'unknown'
            };
            res.status(500).json(errorResponse);
        }
    }
    handleNetworkInfo(req, res) {
        try {
            const { networkId } = req.params;
            const networkInfo = this.facilitator.getNetworkInfo(networkId);
            if (!networkInfo) {
                const response = {
                    success: false,
                    error: 'Network not found'
                };
                return res.status(404).json(response);
            }
            const response = {
                success: true,
                data: networkInfo
            };
            res.json(response);
        }
        catch (error) {
            const response = {
                success: false,
                error: 'Failed to get network information'
            };
            res.status(500).json(response);
        }
    }
    handleSchemeInfo(req, res) {
        try {
            const { schemeId } = req.params;
            const schemeInfo = this.facilitator.getSchemeInfo(schemeId);
            if (!schemeInfo) {
                const response = {
                    success: false,
                    error: 'Scheme not found'
                };
                return res.status(404).json(response);
            }
            const response = {
                success: true,
                data: schemeInfo
            };
            res.json(response);
        }
        catch (error) {
            const response = {
                success: false,
                error: 'Failed to get scheme information'
            };
            res.status(500).json(response);
        }
    }
    handleMetrics(req, res) {
        try {
            const metrics = this.facilitator.getMetrics();
            const response = {
                success: true,
                data: metrics
            };
            res.json(response);
        }
        catch (error) {
            const response = {
                success: false,
                error: 'Failed to get metrics'
            };
            res.status(500).json(response);
        }
    }
    async handleHealthStatus(req, res) {
        try {
            const healthStatus = await this.facilitator.getHealthStatus();
            const response = {
                success: true,
                data: healthStatus
            };
            res.json(response);
        }
        catch (error) {
            const response = {
                success: false,
                error: 'Failed to get health status'
            };
            res.status(500).json(response);
        }
    }
    handleGetConfig(req, res) {
        try {
            const config = this.facilitator.getConfigManager().getConfig();
            const response = {
                success: true,
                data: config
            };
            res.json(response);
        }
        catch (error) {
            const response = {
                success: false,
                error: 'Failed to get configuration'
            };
            res.status(500).json(response);
        }
    }
    async handleUpdateConfig(req, res) {
        try {
            const updates = req.body;
            const result = await this.facilitator.updateConfig(updates);
            const response = {
                success: result.success,
                data: {
                    updated: result.success,
                    errors: result.errors,
                    warnings: result.warnings,
                }
            };
            res.status(result.success ? 200 : 400).json(response);
        }
        catch (error) {
            const response = {
                success: false,
                error: 'Failed to update configuration'
            };
            res.status(500).json(response);
        }
    }
    async handleAddNetwork(req, res) {
        try {
            const { networkId } = req.params;
            const networkConfig = req.body;
            const result = await this.facilitator.updateNetwork(networkId, networkConfig);
            const response = {
                success: result.success,
                data: {
                    networkId,
                    added: result.success,
                    errors: result.errors,
                }
            };
            res.status(result.success ? 201 : 400).json(response);
        }
        catch (error) {
            const response = {
                success: false,
                error: 'Failed to add network'
            };
            res.status(500).json(response);
        }
    }
    async handleUpdateNetwork(req, res) {
        try {
            const { networkId } = req.params;
            const networkConfig = req.body;
            const result = await this.facilitator.updateNetwork(networkId, networkConfig);
            const response = {
                success: result.success,
                data: {
                    networkId,
                    updated: result.success,
                    errors: result.errors,
                }
            };
            res.status(result.success ? 200 : 400).json(response);
        }
        catch (error) {
            const response = {
                success: false,
                error: 'Failed to update network'
            };
            res.status(500).json(response);
        }
    }
    handleRemoveNetwork(req, res) {
        try {
            const { networkId } = req.params;
            const removed = this.facilitator.getConfigManager().removeNetwork(networkId);
            const response = {
                success: true,
                data: {
                    networkId,
                    removed,
                }
            };
            res.status(removed ? 200 : 404).json(response);
        }
        catch (error) {
            const response = {
                success: false,
                error: 'Failed to remove network'
            };
            res.status(500).json(response);
        }
    }
    async handleAddScheme(req, res) {
        try {
            const { schemeId } = req.params;
            const schemeConfig = req.body;
            const result = await this.facilitator.updateScheme(schemeId, schemeConfig);
            const response = {
                success: result.success,
                data: {
                    schemeId,
                    added: result.success,
                    errors: result.errors,
                }
            };
            res.status(result.success ? 201 : 400).json(response);
        }
        catch (error) {
            const response = {
                success: false,
                error: 'Failed to add scheme'
            };
            res.status(500).json(response);
        }
    }
    async handleUpdateScheme(req, res) {
        try {
            const { schemeId } = req.params;
            const schemeConfig = req.body;
            const result = await this.facilitator.updateScheme(schemeId, schemeConfig);
            const response = {
                success: result.success,
                data: {
                    schemeId,
                    updated: result.success,
                    errors: result.errors,
                }
            };
            res.status(result.success ? 200 : 400).json(response);
        }
        catch (error) {
            const response = {
                success: false,
                error: 'Failed to update scheme'
            };
            res.status(500).json(response);
        }
    }
    handleRemoveScheme(req, res) {
        try {
            const { schemeId } = req.params;
            const removed = this.facilitator.getConfigManager().removeScheme(schemeId);
            const response = {
                success: true,
                data: {
                    schemeId,
                    removed,
                }
            };
            res.status(removed ? 200 : 404).json(response);
        }
        catch (error) {
            const response = {
                success: false,
                error: 'Failed to remove scheme'
            };
            res.status(500).json(response);
        }
    }
    async handleSaveConfig(req, res) {
        try {
            const { filePath } = req.body || {};
            const result = await this.facilitator.saveConfig(filePath);
            const response = {
                success: result.success,
                data: {
                    saved: result.success,
                    filePath,
                    error: result.error,
                }
            };
            res.status(result.success ? 200 : 500).json(response);
        }
        catch (error) {
            const response = {
                success: false,
                error: 'Failed to save configuration'
            };
            res.status(500).json(response);
        }
    }
    async handleLoadConfig(req, res) {
        try {
            const { filePath } = req.body || {};
            const result = await this.facilitator.loadConfig(filePath);
            const response = {
                success: result.success,
                data: {
                    loaded: result.success,
                    errors: result.errors,
                    warnings: result.warnings,
                }
            };
            res.status(result.success ? 200 : 400).json(response);
        }
        catch (error) {
            const response = {
                success: false,
                error: 'Failed to load configuration'
            };
            res.status(500).json(response);
        }
    }
    handleStats(req, res) {
        try {
            const stats = this.facilitator.getPoolStats();
            const response = {
                success: true,
                data: stats
            };
            res.json(response);
        }
        catch (error) {
            const response = {
                success: false,
                error: 'Failed to get statistics'
            };
            res.status(500).json(response);
        }
    }
}
export async function createFacilitatorServer(facilitator, serverConfig) {
    const server = new FacilitatorServer(facilitator, serverConfig);
    await server.start();
    return server;
}
//# sourceMappingURL=server.js.map