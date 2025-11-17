import { EVMClient } from './evm';
import { SVMClient } from './svm';
import { ChainError, ERROR_CODES } from '@finai/core';
const SUPPORTED_EVM_NETWORKS = [
    'ethereum',
    'bsc',
    'polygon',
    'arbitrum',
    'base',
    'optimism',
    'avalanche',
    'base-sepolia',
    'polygon-mumbai',
    'arbitrum-goerli',
    'optimism-goerli',
];
const SUPPORTED_SVM_NETWORKS = [
    'solana',
    'solana-devnet',
    'solana-testnet',
    'solana-mainnet-beta',
];
export async function createSigner(network, privateKey, rpcUrl) {
    const isEvmNetwork = SUPPORTED_EVM_NETWORKS.includes(network) || !isNaN(parseInt(network));
    if (isEvmNetwork) {
        return createEVMSigner(network, privateKey, rpcUrl);
    }
    if (SUPPORTED_SVM_NETWORKS.includes(network)) {
        return createSVMSigner(network, privateKey, rpcUrl);
    }
    throw new ChainError(ERROR_CODES.PROTOCOL_NETWORK_NOT_SUPPORTED, `Unsupported network: ${network}. Must be a supported EVM network or a numeric chain ID.`, { network }, false, undefined, undefined);
}
async function createEVMSigner(network, privateKey, rpcUrl) {
    const chainInfo = getChainInfoFromNetwork(network);
    const providerConfig = {
        rpcUrl: rpcUrl || getDefaultRpcUrl(network),
        timeout: 30000,
        retries: 3,
    };
    const client = new EVMClient(chainInfo, providerConfig, privateKey);
    return client;
}
function getChainInfoFromNetwork(network) {
    if (network === 'base-sepolia') {
        return {
            id: 'base-sepolia',
            name: 'Base Sepolia',
            type: 'evm',
            chainId: 84532,
            testnet: true,
            nativeCurrency: {
                name: 'Sepolia Ether',
                symbol: 'ETH',
                decimals: 18,
            },
            rpcUrls: ['https://sepolia.base.org'],
            blockExplorerUrl: 'https://sepolia.basescan.org',
        };
    }
    if (network === 'ethereum' || network === '1') {
        return {
            id: 'ethereum',
            name: 'Ethereum',
            type: 'evm',
            chainId: 1,
            testnet: false,
            nativeCurrency: {
                name: 'Ether',
                symbol: 'ETH',
                decimals: 18,
            },
            rpcUrls: ['https://eth.llamarpc.com'],
            blockExplorerUrl: 'https://etherscan.io',
        };
    }
    if (network === 'bsc' || network === '56') {
        return {
            id: 'bsc',
            name: 'BNB Smart Chain',
            type: 'evm',
            chainId: 56,
            testnet: false,
            nativeCurrency: {
                name: 'BNB',
                symbol: 'BNB',
                decimals: 18,
            },
            rpcUrls: ['https://bsc.llamarpc.com'],
            blockExplorerUrl: 'https://bscscan.com',
        };
    }
    if (network === 'polygon' || network === '137') {
        return {
            id: 'polygon',
            name: 'Polygon',
            type: 'evm',
            chainId: 137,
            testnet: false,
            nativeCurrency: {
                name: 'MATIC',
                symbol: 'MATIC',
                decimals: 18,
            },
            rpcUrls: ['https://polygon.llamarpc.com'],
            blockExplorerUrl: 'https://polygonscan.com',
        };
    }
    if (network === 'arbitrum' || network === '42161') {
        return {
            id: 'arbitrum',
            name: 'Arbitrum One',
            type: 'evm',
            chainId: 42161,
            testnet: false,
            nativeCurrency: {
                name: 'Ether',
                symbol: 'ETH',
                decimals: 18,
            },
            rpcUrls: ['https://arbitrum.llamarpc.com'],
            blockExplorerUrl: 'https://arbiscan.io',
        };
    }
    if (network === 'base' || network === '8453') {
        return {
            id: 'base',
            name: 'Base',
            type: 'evm',
            chainId: 8453,
            testnet: false,
            nativeCurrency: {
                name: 'Ether',
                symbol: 'ETH',
                decimals: 18,
            },
            rpcUrls: ['https://mainnet.base.org'],
            blockExplorerUrl: 'https://basescan.org',
        };
    }
    if (network === 'optimism' || network === '10') {
        return {
            id: 'optimism',
            name: 'Optimism',
            type: 'evm',
            chainId: 10,
            testnet: false,
            nativeCurrency: {
                name: 'Ether',
                symbol: 'ETH',
                decimals: 18,
            },
            rpcUrls: ['https://optimism.llamarpc.com'],
            blockExplorerUrl: 'https://optimistic.etherscan.io',
        };
    }
    if (network === 'avalanche' || network === '43114') {
        return {
            id: 'avalanche',
            name: 'Avalanche C-Chain',
            type: 'evm',
            chainId: 43114,
            testnet: false,
            nativeCurrency: {
                name: 'Avalanche',
                symbol: 'AVAX',
                decimals: 18,
            },
            rpcUrls: ['https://avalanche.llamarpc.com'],
            blockExplorerUrl: 'https://snowtrace.io',
        };
    }
    const chainId = parseInt(network);
    if (!isNaN(chainId)) {
        return {
            id: `chain-${chainId}`,
            name: `Chain ${chainId}`,
            type: 'evm',
            chainId,
            testnet: false,
            nativeCurrency: {
                name: 'Ether',
                symbol: 'ETH',
                decimals: 18,
            },
            rpcUrls: ['https://rpc.ankr.com/eth'],
        };
    }
    throw new ChainError(ERROR_CODES.PROTOCOL_NETWORK_NOT_SUPPORTED, `Unknown network: ${network}`, { network }, false, undefined, undefined);
}
function getDefaultRpcUrl(network) {
    const rpcUrls = {
        'base-sepolia': 'https://sepolia.base.org',
        'ethereum': 'https://eth.llamarpc.com',
        'bsc': 'https://bsc.llamarpc.com',
        'polygon': 'https://polygon.llamarpc.com',
        'arbitrum': 'https://arbitrum.llamarpc.com',
        'base': 'https://mainnet.base.org',
        'optimism': 'https://optimism.llamarpc.com',
        'avalanche': 'https://avalanche.llamarpc.com',
    };
    return rpcUrls[network] || 'https://rpc.ankr.com/eth';
}
async function createSVMSigner(network, privateKey, rpcUrl) {
    const chainInfo = getSVMChainInfoFromNetwork(network);
    const providerConfig = {
        rpcUrl: rpcUrl || getSVMDefaultRpcUrl(network),
        timeout: 30000,
        retries: 3,
    };
    const client = new SVMClient(chainInfo, providerConfig, privateKey);
    return client;
}
function getSVMChainInfoFromNetwork(network) {
    if (network === 'solana' || network === 'solana-mainnet-beta') {
        return {
            id: 'solana-mainnet-beta',
            name: 'Solana Mainnet Beta',
            type: 'svm',
            nativeCurrency: {
                name: 'Solana',
                symbol: 'SOL',
                decimals: 9,
            },
            rpcUrls: ['https://api.mainnet-beta.solana.com'],
        };
    }
    if (network === 'solana-devnet') {
        return {
            id: 'solana-devnet',
            name: 'Solana Devnet',
            type: 'svm',
            testnet: true,
            nativeCurrency: {
                name: 'Solana',
                symbol: 'SOL',
                decimals: 9,
            },
            rpcUrls: ['https://api.devnet.solana.com'],
        };
    }
    if (network === 'solana-testnet') {
        return {
            id: 'solana-testnet',
            name: 'Solana Testnet',
            type: 'svm',
            testnet: true,
            nativeCurrency: {
                name: 'Solana',
                symbol: 'SOL',
                decimals: 9,
            },
            rpcUrls: ['https://api.testnet.solana.com'],
        };
    }
    throw new ChainError(ERROR_CODES.PROTOCOL_NETWORK_NOT_SUPPORTED, `Unknown SVM network: ${network}`, { network }, false, undefined, undefined);
}
function getSVMDefaultRpcUrl(network) {
    const rpcUrls = {
        'solana': 'https://api.mainnet-beta.solana.com',
        'solana-mainnet-beta': 'https://api.mainnet-beta.solana.com',
        'solana-devnet': 'https://api.devnet.solana.com',
        'solana-testnet': 'https://api.testnet.solana.com',
    };
    return rpcUrls[network] || 'https://api.mainnet-beta.solana.com';
}
//# sourceMappingURL=signer.js.map