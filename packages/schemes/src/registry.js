import { ExactEVMScheme } from './exact/evm';
import { ExactSVMScheme } from './exact/svm';
import { ExactPermitEVMScheme } from './exact-permit/evm';
export class PaymentSchemeRegistry {
    handlers = new Map();
    constructor() {
        this.registerDefaultSchemes();
    }
    registerScheme(handlerOrScheme, handler) {
        if (typeof handlerOrScheme === 'string') {
            this.handlers.set(handlerOrScheme, handler);
        }
        else {
            this.handlers.set(handlerOrScheme.scheme, handlerOrScheme);
        }
    }
    getSchemeHandler(scheme) {
        return this.handlers.get(scheme);
    }
    getAllSchemes(returnNames) {
        if (returnNames) {
            return Array.from(this.handlers.keys());
        }
        return Array.from(this.handlers.values());
    }
    findSuitableSchemes(requirements, chainType, tokenStandard) {
        const suitableSchemes = [];
        for (const handler of this.handlers.values()) {
            if (handler.supportedChainTypes.includes(chainType) &&
                handler.supportedTokenStandards.includes(tokenStandard) &&
                handler.supportedNetworks.includes(requirements.network)) {
                suitableSchemes.push(handler);
            }
        }
        return suitableSchemes;
    }
    isSchemeSupported(scheme, network, tokenStandard) {
        const handler = this.handlers.get(scheme);
        if (!handler)
            return false;
        return (handler.supportedNetworks.includes(network) &&
            handler.supportedTokenStandards.includes(tokenStandard));
    }
    supportsNetwork(scheme, network) {
        const handler = this.handlers.get(scheme);
        if (!handler)
            return false;
        return handler.supportedNetworks.includes(network);
    }
    getSupportedSchemes(network, tokenStandard) {
        const supportedSchemes = [];
        for (const [scheme, handler] of this.handlers) {
            if (handler.supportedNetworks.includes(network) &&
                handler.supportedTokenStandards.includes(tokenStandard)) {
                supportedSchemes.push(scheme);
            }
        }
        return supportedSchemes;
    }
    getSchemesWithCapabilities(capabilities) {
        return this.getAllSchemes().filter(handler => capabilities.every(cap => handler.capabilities.includes(cap)));
    }
    removeScheme(scheme) {
        this.handlers.delete(scheme);
    }
    clearSchemes() {
        this.handlers.clear();
    }
    getStatistics() {
        const stats = {
            totalSchemes: this.handlers.size,
            schemesByChainType: {},
            schemesByTokenStandard: {},
            capabilities: {},
        };
        for (const handler of this.handlers.values()) {
            for (const chainType of handler.supportedChainTypes) {
                stats.schemesByChainType[chainType] =
                    (stats.schemesByChainType[chainType] || 0) + 1;
            }
            for (const tokenStandard of handler.supportedTokenStandards) {
                stats.schemesByTokenStandard[tokenStandard] =
                    (stats.schemesByTokenStandard[tokenStandard] || 0) + 1;
            }
            for (const capability of handler.capabilities) {
                stats.capabilities[capability] =
                    (stats.capabilities[capability] || 0) + 1;
            }
        }
        return stats;
    }
    registerDefaultSchemes() {
        this.registerScheme(new ExactEVMScheme());
        this.registerScheme(new ExactSVMScheme());
        this.registerScheme(new ExactPermitEVMScheme());
    }
}
//# sourceMappingURL=registry.js.map