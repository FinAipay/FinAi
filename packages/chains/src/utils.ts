/**
 * Chain utilities for FinAI
 */

/**
 * Get blockchain explorer URL for a transaction hash
 * @param network Network identifier
 * @param txHash Transaction hash
 * @returns Explorer URL or transaction hash if network not supported
 */
export function getExplorerUrl(network: string, txHash: string): string {
  const explorers: Record<string, string> = {
    // EVM networks
    'ethereum': `https://etherscan.io/tx/${txHash}`,
    'bsc': `https://bscscan.com/tx/${txHash}`,
    'polygon': `https://polygonscan.com/tx/${txHash}`,
    'arbitrum': `https://arbiscan.io/tx/${txHash}`,
    'base': `https://basescan.org/tx/${txHash}`,
    'base-sepolia': `https://sepolia.basescan.org/tx/${txHash}`,
    'optimism': `https://optimistic.etherscan.io/tx/${txHash}`,
    'avalanche': `https://snowtrace.io/tx/${txHash}`,

    // Test networks
    'polygon-mumbai': `https://mumbai.polygonscan.com/tx/${txHash}`,
    'arbitrum-goerli': `https://goerli.arbiscan.io/tx/${txHash}`,
    'optimism-goerli': `https://goerli-optimism.etherscan.io/tx/${txHash}`,

    // SVM networks
    'solana': `https://explorer.solana.com/tx/${txHash}`,
    'solana-devnet': `https://explorer.solana.com/tx/${txHash}?cluster=devnet`,
    'solana-testnet': `https://explorer.solana.com/tx/${txHash}?cluster=testnet`,
    'solana-mainnet-beta': `https://explorer.solana.com/tx/${txHash}`,
  };

  return explorers[network] || txHash;
}
