import { createPublicClient, createWalletClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { ChainError, ERROR_CODES } from '@finai/core';
export class EVMClient {
    publicClient;
    walletClient;
    chainInfo;
    constructor(chainInfo, providerConfig, privateKey) {
        this.chainInfo = chainInfo;
        const viemChain = {
            id: chainInfo.chainId,
            name: chainInfo.name,
            nativeCurrency: chainInfo.nativeCurrency,
            rpcUrls: {
                default: { http: [providerConfig.rpcUrl] },
                public: { http: [providerConfig.rpcUrl] },
            },
            blockExplorers: chainInfo.blockExplorerUrl ? {
                default: { name: 'Explorer', url: chainInfo.blockExplorerUrl }
            } : undefined,
            testnet: chainInfo.testnet,
        };
        this.publicClient = createPublicClient({
            chain: viemChain,
            transport: http(providerConfig.rpcUrl, {
                timeout: providerConfig.timeout,
            }),
        });
        if (privateKey) {
            const account = privateKeyToAccount(privateKey);
            this.walletClient = createWalletClient({
                chain: viemChain,
                transport: http(providerConfig.rpcUrl, {
                    timeout: providerConfig.timeout,
                }),
                account,
            });
        }
    }
    async getChainInfo() {
        return this.chainInfo;
    }
    async getBlockNumber() {
        try {
            const blockNumber = await this.publicClient.getBlockNumber();
            return Number(blockNumber);
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, `Failed to get block number for chain ${this.chainInfo.id}`, { chainId: this.chainInfo.id }, this.chainInfo.id, error);
        }
    }
    async getBalance(address, token) {
        try {
            if (token && token !== '0x0000000000000000000000000000000000000000') {
                const balance = await this.publicClient.readContract({
                    address: token,
                    abi: [
                        {
                            inputs: [{ name: 'account', type: 'address' }],
                            name: 'balanceOf',
                            outputs: [{ name: '', type: 'uint256' }],
                            stateMutability: 'view',
                            type: 'function',
                        },
                    ],
                    functionName: 'balanceOf',
                    args: [address],
                });
                return balance;
            }
            else {
                const balance = await this.publicClient.getBalance({
                    address: address,
                });
                return balance;
            }
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_INVALID_ADDRESS, `Failed to get balance for address ${address} on chain ${this.chainInfo.id}`, { chainId: this.chainInfo.id, address, token }, this.chainInfo.id, error);
        }
    }
    async estimateGas(tx) {
        try {
            const gasEstimate = await this.publicClient.estimateGas(tx);
            return gasEstimate;
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_GAS_TOO_LOW, `Failed to estimate gas for transaction on chain ${this.chainInfo.id}`, { chainId: this.chainInfo.id, tx }, this.chainInfo.id, error);
        }
    }
    async sendTransaction(tx) {
        if (!this.walletClient) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'Wallet client not configured. Cannot send transactions.', { chainId: this.chainInfo.id }, this.chainInfo.id);
        }
        try {
            const hash = await this.walletClient.sendTransaction(tx);
            return hash;
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_TRANSACTION_FAILED, `Failed to send transaction on chain ${this.chainInfo.id}`, { chainId: this.chainInfo.id, tx }, this.chainInfo.id, error);
        }
    }
    async waitForTransaction(hash, confirmations = 1) {
        try {
            const receipt = await this.publicClient.waitForTransactionReceipt({
                hash: hash,
                confirmations,
            });
            return {
                transactionHash: receipt.transactionHash,
                blockNumber: receipt.blockNumber.toString(),
                blockHash: receipt.blockHash,
                status: receipt.status === 'success' ? 1 : 0,
                gasUsed: receipt.gasUsed.toString(),
                effectiveGasPrice: receipt.effectiveGasPrice?.toString(),
                logs: receipt.logs,
            };
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_TRANSACTION_NOT_FOUND, `Failed to wait for transaction ${hash} on chain ${this.chainInfo.id}`, { chainId: this.chainInfo.id, transactionHash: hash, confirmations }, this.chainInfo.id, error);
        }
    }
    async getTransaction(hash) {
        try {
            const tx = await this.publicClient.getTransaction({
                hash: hash,
            });
            if (!tx)
                return null;
            return {
                hash: tx.hash,
                from: tx.from,
                to: tx.to || undefined,
                value: tx.value.toString(),
                data: tx.input,
                gasLimit: tx.gas?.toString(),
                gasPrice: tx.gasPrice?.toString(),
                maxFeePerGas: tx.maxFeePerGas?.toString(),
                maxPriorityFeePerGas: tx.maxPriorityFeePerGas?.toString(),
                nonce: tx.nonce,
            };
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_TRANSACTION_NOT_FOUND, `Failed to get transaction ${hash} on chain ${this.chainInfo.id}`, { chainId: this.chainInfo.id, transactionHash: hash }, this.chainInfo.id, error);
        }
    }
    isValidAddress(address) {
        return /^0x[a-fA-F0-9]{40}$/.test(address);
    }
    getPublicClient() {
        return this.publicClient;
    }
    getWalletClient() {
        return this.walletClient;
    }
    hasWallet() {
        return !!this.walletClient;
    }
    async getAddress() {
        if (!this.walletClient) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'No wallet configured for signing operations', { chainId: this.chainInfo.id }, this.chainInfo.id);
        }
        return this.walletClient.account.address;
    }
    async signMessage(message) {
        if (!this.walletClient) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'No wallet configured for signing operations', { chainId: this.chainInfo.id }, this.chainInfo.id);
        }
        return await this.walletClient.signMessage({ message });
    }
    async signTransaction(tx) {
        if (!this.walletClient) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'No wallet configured for signing operations', { chainId: this.chainInfo.id }, this.chainInfo.id);
        }
        return await this.walletClient.signTransaction(tx);
    }
    async signTypedData(domain, types, value) {
        if (!this.walletClient) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'No wallet configured for signing operations', { chainId: this.chainInfo.id }, this.chainInfo.id);
        }
        const primaryType = Object.keys(types).find(key => key !== 'EIP712Domain');
        return await this.walletClient.signTypedData({
            domain,
            types,
            primaryType: primaryType,
            message: value
        });
    }
}
//# sourceMappingURL=client.js.map