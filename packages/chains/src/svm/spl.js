import { PublicKey, sendAndConfirmTransaction, } from '@solana/web3.js';
import { getAssociatedTokenAddress, createAssociatedTokenAccountInstruction, createTransferInstruction, TOKEN_PROGRAM_ID, AccountLayout, AccountLayout as TokenAccountLayout, } from '@solana/spl-token';
import { ChainError, ERROR_CODES } from '@finai/core';
export class SPLHandler {
    client;
    constructor(client) {
        this.client = client;
    }
    async getBalance(tokenAddress, address, tokenProgram = TOKEN_PROGRAM_ID) {
        try {
            const connection = this.client.getConnection();
            const tokenPublicKey = new PublicKey(tokenAddress);
            const ownerPublicKey = new PublicKey(address);
            const associatedTokenAccount = await getAssociatedTokenAddress(tokenPublicKey, ownerPublicKey, false, tokenProgram);
            const accountInfo = await connection.getAccountInfo(associatedTokenAccount);
            if (!accountInfo) {
                return 0n;
            }
            const accountData = AccountLayout.decode(accountInfo.data);
            return accountData.amount;
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, `Failed to get SPL token balance for ${address}`, { tokenAddress, address }, false, undefined, error);
        }
    }
    async createTransferInstruction(tokenAddress, from, to, amount, tokenProgram = TOKEN_PROGRAM_ID) {
        const connection = this.client.getConnection();
        const tokenPublicKey = new PublicKey(tokenAddress);
        const fromPublicKey = new PublicKey(from);
        const toPublicKey = new PublicKey(to);
        const instructions = [];
        const sourceATA = await getAssociatedTokenAddress(tokenPublicKey, fromPublicKey, false, tokenProgram);
        const destinationATA = await getAssociatedTokenAddress(tokenPublicKey, toPublicKey, false, tokenProgram);
        const destinationAccountInfo = await connection.getAccountInfo(destinationATA);
        if (!destinationAccountInfo) {
            instructions.push(createAssociatedTokenAccountInstruction(fromPublicKey, destinationATA, toPublicKey, tokenPublicKey, tokenProgram));
        }
        instructions.push(createTransferInstruction(sourceATA, destinationATA, fromPublicKey, amount, [], tokenProgram));
        return instructions;
    }
    async transfer(tokenAddress, to, amount, tokenProgram = TOKEN_PROGRAM_ID) {
        if (!this.client.hasWallet()) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'Wallet not configured for write operations', { tokenAddress, to, amount: amount.toString() }, false);
        }
        try {
            const connection = this.client.getConnection();
            const wallet = this.client.getWallet();
            const from = wallet.publicKey.toBase58();
            const instructions = await this.createTransferInstruction(tokenAddress, from, to, amount, tokenProgram);
            const { Transaction } = await import('@solana/web3.js');
            const transaction = new Transaction();
            const computeBudgetInstructions = this.client.createComputeBudgetInstruction();
            transaction.add(...computeBudgetInstructions);
            transaction.add(...instructions);
            const signature = await sendAndConfirmTransaction(connection, transaction, [wallet], { commitment: 'confirmed' });
            return signature;
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_TRANSACTION_FAILED, `Failed to transfer ${amount} SPL tokens to ${to}`, { tokenAddress, to, amount: amount.toString() }, false, undefined, error);
        }
    }
    async getTokenAccountInfo(tokenAddress, address) {
        try {
            const connection = this.client.getConnection();
            const tokenPublicKey = new PublicKey(tokenAddress);
            const ownerPublicKey = new PublicKey(address);
            const associatedTokenAccount = await getAssociatedTokenAddress(tokenPublicKey, ownerPublicKey);
            const accountInfo = await connection.getAccountInfo(associatedTokenAccount);
            if (!accountInfo) {
                return null;
            }
            const tokenAccountInfo = TokenAccountLayout.decode(accountInfo.data);
            return {
                address: associatedTokenAccount.toBase58(),
                mint: new PublicKey(tokenAccountInfo.mint).toBase58(),
                owner: new PublicKey(tokenAccountInfo.owner).toBase58(),
                amount: tokenAccountInfo.amount.toString(),
                delegate: tokenAccountInfo.delegateOption ? new PublicKey(tokenAccountInfo.delegate).toBase58() : null,
                delegatedAmount: tokenAccountInfo.delegatedAmount.toString(),
                isInitialized: tokenAccountInfo.state === 1,
                isFrozen: tokenAccountInfo.state === 3,
                isNative: tokenAccountInfo.isNativeOption ? true : false,
                rentExemptReserve: tokenAccountInfo.isNative ? tokenAccountInfo.rentExemptReserve?.toString() : null,
                closeAuthority: tokenAccountInfo.closeAuthorityOption ? new PublicKey(tokenAccountInfo.closeAuthority).toBase58() : null,
            };
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, `Failed to get token account info for ${address}`, { tokenAddress, address }, false, undefined, error);
        }
    }
    async createAssociatedTokenAccount(tokenAddress, owner, tokenProgram = TOKEN_PROGRAM_ID) {
        if (!this.client.hasWallet()) {
            throw new ChainError(ERROR_CODES.CHAIN_CONNECTION_FAILED, 'Wallet not configured for write operations', { tokenAddress, owner }, false);
        }
        try {
            const connection = this.client.getConnection();
            const wallet = this.client.getWallet();
            const tokenPublicKey = new PublicKey(tokenAddress);
            const ownerPublicKey = new PublicKey(owner);
            const associatedTokenAccount = await getAssociatedTokenAddress(tokenPublicKey, ownerPublicKey, false, tokenProgram);
            const instruction = createAssociatedTokenAccountInstruction(wallet.publicKey, associatedTokenAccount, ownerPublicKey, tokenPublicKey, tokenProgram);
            const { Transaction } = await import('@solana/web3.js');
            const transaction = new Transaction().add(instruction);
            const signature = await sendAndConfirmTransaction(connection, transaction, [wallet], { commitment: 'confirmed' });
            return signature;
        }
        catch (error) {
            throw new ChainError(ERROR_CODES.CHAIN_TRANSACTION_FAILED, `Failed to create associated token account for ${owner}`, { tokenAddress, owner }, false, undefined, error);
        }
    }
}
//# sourceMappingURL=spl.js.map