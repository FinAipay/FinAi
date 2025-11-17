import { EVMClient } from './client';
export interface PermitData {
    owner: string;
    spender: string;
    value: bigint;
    deadline: number;
    v: number;
    r: string;
    s: string;
}
export interface TransferWithAuthorizationData {
    from: string;
    to: string;
    value: bigint;
    validAfter: number;
    validBefore: number;
    nonce: string;
}
export interface PermitDomain {
    name: string;
    version: string;
    chainId: number;
    verifyingContract: string;
}
export declare class ERCPermitHandler {
    private client;
    constructor(client: EVMClient);
    supportsEIP2612(tokenAddress: string): Promise<boolean>;
    supportsEIP3009(tokenAddress: string, routerAddress: string): Promise<boolean>;
    getDomainSeparator(tokenAddress: string): Promise<string>;
    getNonce(tokenAddress: string, owner: string): Promise<bigint>;
    getTokenName(tokenAddress: string): Promise<string>;
    getTokenVersion(tokenAddress: string): Promise<string>;
    createPermitData(tokenAddress: string, owner: string, spender: string, value: bigint, deadline: number): Promise<{
        domain: PermitDomain;
        types: any;
        message: any;
    }>;
    executePermit(tokenAddress: string, owner: string, spender: string, value: bigint, deadline: number, v: number, r: string, s: string): Promise<string>;
    executeTransferWithAuthorization(routerAddress: string, tokenAddress: string, from: string, to: string, value: bigint, validAfter: number, validBefore: number, nonce: string, v: number, r: string, s: string): Promise<string>;
}
//# sourceMappingURL=permit.d.ts.map