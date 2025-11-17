export declare function generateRequestId(): string;
export declare function generatePaymentId(): string;
export declare function validatePaymentAmount(amount: string): boolean;
export declare function formatPaymentAmount(amount: string, decimals?: number): string;
export declare function isNetworkSupported(network: string, supportedNetworks: string[]): boolean;
export declare function getCurrentTimestamp(): number;
export declare function isPaymentExpired(validUntil: number): boolean;
export declare function calculatePaymentTimeout(maxTimeoutSeconds: number): number;
export declare function createPaymentCacheKey(payload: any, requirements: any): string;
export declare function safeJsonParse<T = any>(json: string, defaultValue: T): T;
export declare function safeBase64Decode(base64: string): string | null;
export declare function safeBase64Encode(data: string): string;
//# sourceMappingURL=utils.d.ts.map