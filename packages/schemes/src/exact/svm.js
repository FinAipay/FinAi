import { SVMClient } from '@finai/chains';
import { ChainError, ERROR_CODES } from '@finai/core';
export class ExactSVMScheme {
    scheme = 'exact';
    supportedChainTypes = ['svm'];
    supportedNetworks = ['solana', 'solana-devnet', 'solana-testnet', 'solana-mainnet-beta'];
    supportedTokenStandards = ['native', 'spl'];
    capabilities = ['verification', 'settlement'];
    async createPayload(requirements, signer, options) {
        try {
            const { createSigner } = await import('@finai/chains');
            const signerInstance = await createSigner(requirements.network, await signer.getAddress());
            const { SVMClient } = await import('@finai/chains');
            if (!(signerInstance instanceof SVMClient)) {
                throw new Error('Invalid signer type for SVM scheme');
            }
            const client = signerInstance;
            const amount = BigInt(requirements.maxAmountRequired);
            const feePayer = options?.feePayer || (await signer.getAddress());
            if (requirements.asset === '11111111111111111111111111111112') {
                const { SystemProgram, Transaction, PublicKey } = await import('@solana/web3.js');
                const svmClient = client;
                const connection = svmClient.getConnection();
                const wallet = svmClient.getWallet();
                const transaction = new Transaction();
                transaction.add(SystemProgram.transfer({
                    fromPubkey: wallet.publicKey,
                    toPubkey: new PublicKey(requirements.payTo),
                    lamports: amount,
                }));
                transaction.add(...svmClient.createComputeBudgetInstruction());
                transaction.feePayer = new PublicKey(feePayer);
                const { blockhash } = await connection.getLatestBlockhash('confirmed');
                transaction.recentBlockhash = blockhash;
                transaction.sign(wallet);
                const serialized = transaction.serialize({ requireAllSignatures: false });
                const base64Transaction = Buffer.from(serialized).toString('base64');
                return {
                    x402Version: 1,
                    scheme: 'exact',
                    network: requirements.network,
                    payload: {
                        transaction: base64Transaction,
                    },
                };
            }
            else {
                const { PublicKey, Transaction } = await import('@solana/web3.js');
                const svmClient = client;
                const connection = svmClient.getConnection();
                const wallet = svmClient.getWallet();
                const mint = new PublicKey(requirements.asset);
                const fromAta = await this.findAssociatedTokenAddress(wallet.publicKey, mint);
                const toAta = await this.findAssociatedTokenAddress(new PublicKey(requirements.payTo), mint);
                const { getTransferInstruction } = await import('@solana/spl-token');
                const transferIx = getTransferInstruction(fromAta, toAta, wallet.publicKey, amount);
                const transaction = new Transaction();
                transaction.add(transferIx);
                transaction.add(...svmClient.createComputeBudgetInstruction());
                transaction.feePayer = new PublicKey(feePayer);
                const { blockhash } = await connection.getLatestBlockhash('confirmed');
                transaction.recentBlockhash = blockhash;
                transaction.sign(wallet);
                const serialized = transaction.serialize({ requireAllSignatures: false });
                const base64Transaction = Buffer.from(serialized).toString('base64');
                return {
                    x402Version: 1,
                    scheme: 'exact',
                    network: requirements.network,
                    payload: {
                        transaction: base64Transaction,
                    },
                };
            }
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_TRANSACTION_FAILED, 'Failed to create SVM payment', { requirements, options }, false, error);
        }
    }
    async findAssociatedTokenAddress(owner, mint) {
        const { getAssociatedTokenAddress } = await import('@solana/spl-token');
        return await getAssociatedTokenAddress(mint, owner);
    }
    async verify(payload, requirements, client, _signer) {
        try {
            if (!(client instanceof SVMClient)) {
                return {
                    isValid: false,
                    invalidReason: 'invalid_client_type'
                };
            }
            const svmPayload = payload;
            const { Transaction } = await import('@solana/web3.js');
            const transactionBuffer = Buffer.from(svmPayload.transaction, 'base64');
            const transaction = Transaction.from(transactionBuffer);
            if (!transaction.instructions.length) {
                return {
                    isValid: false,
                    invalidReason: 'missing_instructions'
                };
            }
            const expectedFeePayer = requirements.extra?.feePayer;
            if (expectedFeePayer && transaction.feePayer?.toBase58() !== expectedFeePayer) {
                return {
                    isValid: false,
                    invalidReason: 'invalid_fee_payer'
                };
            }
            if (requirements.asset === '11111111111111111111111111111112') {
                const transferIx = transaction.instructions[0];
                if (!transferIx) {
                    return {
                        isValid: false,
                        invalidReason: 'missing_transfer_instruction'
                    };
                }
                const lamports = this.extractLamportsFromSOLTransfer(transferIx);
                if (lamports !== BigInt(requirements.maxAmountRequired)) {
                    return {
                        isValid: false,
                        invalidReason: 'amount_mismatch'
                    };
                }
                const recipient = this.extractRecipientFromSOLTransfer(transferIx, transaction);
                if (recipient !== requirements.payTo) {
                    return {
                        isValid: false,
                        invalidReason: 'recipient_mismatch'
                    };
                }
            }
            else {
            }
            const hasPartialSignature = transaction.signatures.some(sig => sig.signature !== null);
            if (!hasPartialSignature) {
                return {
                    isValid: false,
                    invalidReason: 'missing_client_signature'
                };
            }
            return {
                isValid: true
            };
        }
        catch (error) {
            return {
                isValid: false,
                invalidReason: 'verification_error',
            };
        }
    }
    extractLamportsFromSOLTransfer(instruction) {
        try {
            const data = instruction.data;
            if (data.length >= 10) {
                return data.readBigUInt64LE(2);
            }
        }
        catch {
        }
        return 0n;
    }
    extractRecipientFromSOLTransfer(instruction, transaction) {
        try {
            if (instruction.accounts && instruction.accounts.length >= 2) {
                const recipientIndex = instruction.accounts[1];
                return transaction.accountKeys[recipientIndex].toBase58();
            }
        }
        catch {
        }
        return '';
    }
    async settle(payload, requirements, client, facilitatorSigner) {
        try {
            if (!(client instanceof SVMClient)) {
                return {
                    success: false,
                    errorReason: 'invalid_client_type',
                    transaction: '',
                    network: requirements.network
                };
            }
            if (!client.hasWallet()) {
                return {
                    success: false,
                    errorReason: 'wallet_not_configured',
                    transaction: '',
                    network: requirements.network
                };
            }
            const svmPayload = payload;
            const { Transaction } = await import('@solana/web3.js');
            const transactionBuffer = Buffer.from(svmPayload.transaction, 'base64');
            const transaction = Transaction.from(transactionBuffer);
            const svmClient = client;
            const connection = svmClient.getConnection();
            const expectedFeePayer = requirements.extra?.feePayer;
            if (expectedFeePayer) {
                if (transaction.feePayer?.toBase58() !== expectedFeePayer) {
                    return {
                        success: false,
                        errorReason: 'invalid_fee_payer',
                        transaction: '',
                        network: requirements.network
                    };
                }
                const facilitatorWallet = svmClient.getWallet();
                transaction.sign(facilitatorWallet);
            }
            const { sendAndConfirmTransaction } = await import('@solana/web3.js');
            const txHash = await sendAndConfirmTransaction(connection, transaction, transaction.signatures.map((sig, index) => {
                if (sig.signature) {
                    return transaction.signatures.find(s => s.signature)?.publicKey === facilitatorWallet.publicKey
                        ? facilitatorWallet
                        : svmClient.getWallet();
                }
                return null;
            }).filter(Boolean), { commitment: 'confirmed' });
            const payer = this.extractPayerFromTransaction(transaction);
            return {
                success: true,
                transaction: txHash,
                network: requirements.network,
                payer: payer,
            };
        }
        catch (error) {
            console.error('SVM settlement error:', error);
            return {
                success: false,
                errorReason: 'internal_error',
                transaction: '',
                network: requirements.network,
            };
        }
    }
    extractPayerFromTransaction(transaction) {
        try {
            const firstIx = transaction.instructions[0];
            if (firstIx && firstIx.accounts && firstIx.accounts.length > 0) {
                const senderIndex = firstIx.accounts[0];
                return transaction.accountKeys[senderIndex].toBase58();
            }
        }
        catch {
        }
        return '';
    }
    async estimateCost(payload, requirements, client) {
        try {
            if (!(client instanceof SVMClient)) {
                throw new Error('Invalid client type');
            }
            let computeUnits;
            if (requirements.asset === '11111111111111111111111111111112') {
                computeUnits = 5000n;
            }
            else {
                computeUnits = 65000n;
            }
            const priorityFee = 20000n;
            const totalCost = computeUnits * priorityFee;
            return {
                gasLimit: computeUnits.toString(),
                gasPrice: priorityFee.toString(),
                totalCost: totalCost.toString(),
                currency: 'micro-lamports',
            };
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'Failed to estimate cost for exact SVM payment', { metadata: { requirements, payload } }, undefined, error);
        }
    }
    validateRequirements(requirements) {
        if (requirements.scheme !== 'exact') {
            return Promise.resolve({
                isValid: false,
                invalidReason: 'wrong_scheme'
            });
        }
        if (!this.supportedNetworks.includes(requirements.network)) {
            return Promise.resolve({
                isValid: false,
                invalidReason: 'unsupported_network'
            });
        }
        try {
            const amount = BigInt(requirements.maxAmountRequired);
            if (amount <= 0n) {
                return Promise.resolve({
                    isValid: false,
                    invalidReason: 'invalid_amount'
                });
            }
        }
        catch {
            return Promise.resolve({
                isValid: false,
                invalidReason: 'invalid_amount_format'
            });
        }
        return Promise.resolve({ isValid: true });
    }
}
//# sourceMappingURL=svm.js.map