import { randomBytes } from 'crypto';
export function generateRequestId() {
    return `req_${randomBytes(8).toString('hex')}`;
}
export function generatePaymentId() {
    return `pay_${randomBytes(16).toString('hex')}`;
}
export function validatePaymentAmount(amount) {
    try {
        const num = BigInt(amount);
        return num > 0n;
    }
    catch {
        return false;
    }
}
export function formatPaymentAmount(amount, decimals = 18) {
    try {
        const num = BigInt(amount);
        const divisor = BigInt(10 ** decimals);
        const integerPart = num / divisor;
        const fractionalPart = num % divisor;
        if (fractionalPart === 0n) {
            return integerPart.toString();
        }
        const fractionalStr = fractionalPart.toString().padStart(decimals, '0');
        const trimmedFractional = fractionalStr.replace(/0+$/, '');
        return trimmedFractional ? `${integerPart}.${trimmedFractional}` : integerPart.toString();
    }
    catch {
        return amount;
    }
}
export function isNetworkSupported(network, supportedNetworks) {
    return supportedNetworks.length === 0 || supportedNetworks.includes(network);
}
export function getCurrentTimestamp() {
    return Math.floor(Date.now() / 1000);
}
export function isPaymentExpired(validUntil) {
    return getCurrentTimestamp() > validUntil;
}
export function calculatePaymentTimeout(maxTimeoutSeconds) {
    return getCurrentTimestamp() + maxTimeoutSeconds;
}
export function createPaymentCacheKey(payload, requirements) {
    const data = JSON.stringify({
        x402Version: payload.x402Version,
        scheme: payload.scheme,
        network: payload.network,
        amount: requirements.maxAmountRequired,
        asset: requirements.asset,
        payTo: requirements.payTo,
    });
    let hash = 0;
    for (let i = 0; i < data.length; i++) {
        const char = data.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return `payment:${Math.abs(hash)}`;
}
export function safeJsonParse(json, defaultValue) {
    try {
        return JSON.parse(json);
    }
    catch {
        return defaultValue;
    }
}
export function safeBase64Decode(base64) {
    try {
        return Buffer.from(base64, 'base64').toString('utf-8');
    }
    catch {
        return null;
    }
}
export function safeBase64Encode(data) {
    try {
        return Buffer.from(data, 'utf-8').toString('base64');
    }
    catch {
        return '';
    }
}
//# sourceMappingURL=utils.js.map