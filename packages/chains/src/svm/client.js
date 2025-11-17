import { Connection, Keypair, PublicKey, Transaction as SolanaTransaction, sendAndConfirmTransaction, SystemProgram, ComputeBudgetProgram, } from '@solana/web3.js';
import { getAssociatedTokenAddress, createAssociatedTokenAccountInstruction } from '@solana/spl-token';
import { ChainError, ERROR_CODES } from '@finai/core';
export class SVMClient {
    connection;
    wallet;
    chainInfo;
    constructor(chainInfo, providerConfig, privateKey) {
        this.chainInfo = chainInfo;
        this.connection = new Connection(providerConfig.rpcUrl, {
            commitment: 'confirmed',
            confirmTransactionInitialTimeout: providerConfig.timeout,
        });
        if (privateKey) {
            try {
                const { decode } = require('bs58');
                const secretKey = decode(privateKey);
                this.wallet = Keypair.fromSecretKey(secretKey);
            }
            catch {
                this.wallet = Keypair.fromSecretKey(Buffer.from(privateKey, 'hex'));
            }
        }
    }
    async getChainInfo() {
        return this.chainInfo;
    }
    async getBlockNumber() {
        try {
            const slot = await this.connection.getSlot();
            return slot;
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, `Failed to get slot number for chain ${this.chainInfo.id}`, { chainId: this.chainInfo.id }, false, undefined, error);
        }
    }
    async getBalance(address, token) {
        try {
            const publicKey = new PublicKey(address);
            if (token && token !== '11111111111111111111111111111112') {
                const tokenPublicKey = new PublicKey(token);
                const associatedTokenAccount = await getAssociatedTokenAddress(tokenPublicKey, publicKey);
                try {
                    const accountInfo = await this.connection.getAccountInfo(associatedTokenAccount);
                    if (!accountInfo) {
                        return 0n;
                    }
                    const data = accountInfo.data;
                    const amount = data.readBigUInt64LE(64);
                    return amount;
                }
                catch {
                    return 0n;
                }
            }
            else {
                const balance = await this.connection.getBalance(publicKey);
                return BigInt(balance);
            }
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_INVALID_ADDRESS, `Failed to get balance for address ${address} on chain ${this.chainInfo.id}`, { chainId: this.chainInfo.id, address, token }, false, undefined, error);
        }
    }
    async estimateGas(tx) {
        try {
            const transaction = tx;
            const simulation = await this.connection.simulateTransaction(transaction);
            if (simulation.value.err) {
                throw new Error(`Transaction simulation failed: ${simulation.value.err}`);
            }
            return BigInt(200_000);
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_GAS_TOO_LOW, `Failed to estimate compute units for transaction on chain ${this.chainInfo.id}`, { chainId: this.chainInfo.id }, false, undefined, error);
        }
    }
    async sendTransaction(tx) {
        if (!this.wallet) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'Wallet not configured. Cannot send transactions.', { chainId: this.chainInfo.id }, false);
        }
        try {
            const transaction = tx;
            const signature = await sendAndConfirmTransaction(this.connection, transaction, [this.wallet], {
                commitment: 'confirmed',
                skipPreflight: false,
            });
            return signature;
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_TRANSACTION_FAILED, `Failed to send transaction on chain ${this.chainInfo.id}`, { chainId: this.chainInfo.id }, false, undefined, error);
        }
    }
    async waitForTransaction(hash, confirmations = 1) {
        try {
            const confirmation = await this.connection.confirmTransaction({
                signature: hash,
                commitment: 'confirmed',
            });
            if (confirmation.value.err) {
                throw new Error(`Transaction failed: ${confirmation.value.err}`);
            }
            const txInfo = await this.connection.getTransaction(hash, {
                commitment: 'confirmed',
            });
            if (!txInfo) {
                throw new Error('Transaction not found');
            }
            return {
                transactionHash: hash,
                blockNumber: txInfo.slot.toString(),
                blockHash: txInfo.transaction.message.recentBlockhash,
                status: confirmation.value.err ? 0 : 1,
                gasUsed: txInfo.meta?.computeUnitsConsumed?.toString() || '0',
                logs: txInfo.meta?.logMessages || [],
            };
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_TRANSACTION_NOT_FOUND, `Failed to wait for transaction ${hash} on chain ${this.chainInfo.id}`, { chainId: this.chainInfo.id, transactionHash: hash }, false, undefined, error);
        }
    }
    async getTransaction(hash) {
        try {
            const txInfo = await this.connection.getTransaction(hash, {
                commitment: 'confirmed',
            });
            if (!txInfo)
                return null;
            const message = txInfo.transaction.message;
            const instructions = message.instructions;
            let to;
            let value = '0';
            if (instructions.length === 1) {
                const ix = instructions[0];
                if (ix.programId.equals(SystemProgram.programId)) {
                    const data = ix.data;
                    if (data.length >= 12) {
                        const lamports = data.readBigUInt64LE(4);
                        value = lamports.toString();
                        if (ix.keys.length > 1) {
                            to = ix.keys[1].pubkey.toBase58();
                        }
                    }
                }
            }
            return {
                hash,
                from: message.accountKeys[0].toBase58(),
                to,
                value,
                data: instructions[0]?.data?.toString('hex'),
            };
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_TRANSACTION_NOT_FOUND, `Failed to get transaction ${hash} on chain ${this.chainInfo.id}`, { chainId: this.chainInfo.id, transactionHash: hash }, false, undefined, error);
        }
    }
    isValidAddress(address) {
        try {
            new PublicKey(address);
            return true;
        }
        catch {
            return false;
        }
    }
    getConnection() {
        return this.connection;
    }
    getWallet() {
        return this.wallet;
    }
    hasWallet() {
        return !!this.wallet;
    }
    async getAddress() {
        if (!this.wallet) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'No wallet configured for signing operations', { chainId: this.chainInfo.id }, false, undefined, undefined);
        }
        return this.wallet.publicKey.toBase58();
    }
    async signMessage(message) {
        if (!this.wallet) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'No wallet configured for signing operations', { chainId: this.chainInfo.id }, false, undefined, undefined);
        }
        const { signMessage } = await import('@solana/web3.js');
        const messageBytes = new TextEncoder().encode(message);
        const signature = signMessage(messageBytes, this.wallet);
        return Buffer.from(signature).toString('base64');
    }
    async signTransaction(tx) {
        if (!this.wallet) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'No wallet configured for signing operations', { chainId: this.chainInfo.id }, false, undefined, undefined);
        }
        if (!(tx instanceof SolanaTransaction)) {
            throw new ChainError(ERROR_CODES.CHAIN_INVALID_TRANSACTION, 'Invalid transaction format for SVM', { chainId: this.chainInfo.id }, false, undefined, undefined);
        }
        tx.sign(this.wallet);
        return tx;
    }
    async signTypedData(domain, types, value) {
        if (!this.wallet) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'No wallet configured for signing operations', { chainId: this.chainInfo.id }, false, undefined, undefined);
        }
        const dataString = JSON.stringify({ domain, types, message: value });
        return this.signMessage(dataString);
    }
    createSOLTransferInstruction(from, to, amount) {
        return SystemProgram.transfer({
            fromPubkey: new PublicKey(from),
            toPubkey: new PublicKey(to),
            lamports: amount,
        });
    }
    async createAssociatedTokenAccountInstruction(tokenAddress, owner, payer) {
        const tokenPublicKey = new PublicKey(tokenAddress);
        const ownerPublicKey = new PublicKey(owner);
        const payerPublicKey = new PublicKey(payer);
        const associatedTokenAccount = await getAssociatedTokenAddress(tokenPublicKey, ownerPublicKey);
        return createAssociatedTokenAccountInstruction(payerPublicKey, associatedTokenAccount, ownerPublicKey, tokenPublicKey);
    }
    createComputeBudgetInstruction(computeUnits = 200_000, priorityFee) {
        const instructions = [];
        instructions.push(ComputeBudgetProgram.setComputeUnitLimit({
            units: computeUnits,
        }));
        if (priorityFee) {
            instructions.push(ComputeBudgetProgram.setComputeUnitPrice({
                microLamports: priorityFee,
            }));
        }
        return instructions;
    }
}
//# sourceMappingURL=client.js.map