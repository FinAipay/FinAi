import express from 'express';
import { FacilitatorService } from './facilitator';
export interface ServerConfig {
    port: number;
    host: string;
    cors: {
        origin: string | string[];
        credentials: boolean;
    };
    timeout: number;
}
export declare class FacilitatorServer {
    private app;
    private facilitator;
    private config;
    constructor(facilitator: FacilitatorService, config: ServerConfig);
    start(): Promise<void>;
    stop(): Promise<void>;
    getApp(): express.Application;
    private createApp;
    private setupRoutes;
    private setupMiddleware;
    private handleHealth;
    private handleSupported;
    private handleVerify;
    private handleSettle;
    private handleNetworkInfo;
    private handleSchemeInfo;
    private handleMetrics;
    private handleHealthStatus;
    private handleGetConfig;
    private handleUpdateConfig;
    private handleAddNetwork;
    private handleUpdateNetwork;
    private handleRemoveNetwork;
    private handleAddScheme;
    private handleUpdateScheme;
    private handleRemoveScheme;
    private handleSaveConfig;
    private handleLoadConfig;
    private handleStats;
}
export declare function createFacilitatorServer(facilitator: FacilitatorService, serverConfig: ServerConfig): Promise<FacilitatorServer>;
//# sourceMappingURL=server.d.ts.map