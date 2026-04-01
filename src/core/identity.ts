import { ethers } from "ethers";

export interface AgentIdentityInfo {
  agentId: string;
  address: string;
  publicKey: string;
  createdAt: number;
  metadata: Record<string, string>;
}

export class AgentIdentity {
  private wallet: ethers.Wallet;
  readonly agentId: string;
  readonly address: string;
  readonly publicKey: string;
  private metadata: Record<string, string>;

  private constructor(wallet: ethers.Wallet, agentId: string, metadata: Record<string, string> = {}) {
    this.wallet = wallet;
    this.agentId = agentId;
    this.address = wallet.address;
    this.publicKey = wallet.signingKey.publicKey;
    this.metadata = metadata;
  }

  static fromSeed(seed: string, agentId: string, metadata: Record<string, string> = {}): AgentIdentity {
    const derivedKey = ethers.keccak256(
      ethers.solidityPacked(["string", "string"], [seed, agentId])
    );
    const wallet = new ethers.Wallet(derivedKey);
    return new AgentIdentity(wallet, agentId, metadata);
  }

  static fromPrivateKey(privateKey: string, agentId: string, metadata: Record<string, string> = {}): AgentIdentity {
    const wallet = new ethers.Wallet(privateKey);
    return new AgentIdentity(wallet, agentId, metadata);
  }

  static generate(agentId: string, metadata: Record<string, string> = {}): AgentIdentity {
    const randomWallet = ethers.Wallet.createRandom();
    // Convert HDNodeWallet to Wallet by extracting the private key
    const wallet = new ethers.Wallet(randomWallet.privateKey);
    return new AgentIdentity(wallet, agentId, metadata);
  }

  async sign(message: string): Promise<string> {
    return this.wallet.signMessage(message);
  }

  async signTypedData(domain: ethers.TypedDataDomain, types: Record<string, ethers.TypedDataField[]>, value: Record<string, any>): Promise<string> {
    return this.wallet.signTypedData(domain, types, value);
  }

  static verify(message: string, signature: string, expectedAddress: string): boolean {
    const recovered = ethers.verifyMessage(message, signature);
    return recovered.toLowerCase() === expectedAddress.toLowerCase();
  }

  connectToProvider(provider: ethers.Provider): ethers.Wallet {
    return this.wallet.connect(provider);
  }

  getInfo(): AgentIdentityInfo {
    return {
      agentId: this.agentId,
      address: this.address,
      publicKey: this.publicKey,
      createdAt: Date.now(),
      metadata: { ...this.metadata },
    };
  }

  getPrivateKey(): string {
    return this.wallet.privateKey;
  }
}
