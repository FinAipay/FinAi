export function getExplorerUrl(network, txHash) {
    const explorers = {
        'ethereum': `https://etherscan.io/tx/${txHash}`,
        'bsc': `https://bscscan.com/tx/${txHash}`,
        'polygon': `https://polygonscan.com/tx/${txHash}`,
        'arbitrum': `https://arbiscan.io/tx/${txHash}`,
        'base': `https://basescan.org/tx/${txHash}`,
        'base-sepolia': `https://sepolia.basescan.org/tx/${txHash}`,
        'optimism': `https://optimistic.etherscan.io/tx/${txHash}`,
        'avalanche': `https://snowtrace.io/tx/${txHash}`,
        'polygon-mumbai': `https://mumbai.polygonscan.com/tx/${txHash}`,
        'arbitrum-goerli': `https://goerli.arbiscan.io/tx/${txHash}`,
        'optimism-goerli': `https://goerli-optimism.etherscan.io/tx/${txHash}`,
        'solana': `https://explorer.solana.com/tx/${txHash}`,
        'solana-devnet': `https://explorer.solana.com/tx/${txHash}?cluster=devnet`,
        'solana-testnet': `https://explorer.solana.com/tx/${txHash}?cluster=testnet`,
        'solana-mainnet-beta': `https://explorer.solana.com/tx/${txHash}`,
    };
    return explorers[network] || txHash;
}
//# sourceMappingURL=utils.js.map