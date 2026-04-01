import { AgentIdentity, AgentIdentityInfo } from "./identity.js";

export class AgentRegistry {
  private agents: Map<string, AgentIdentity> = new Map();
  private seed: string;

  constructor(seed: string) {
    this.seed = seed;
  }

  register(agentId: string, metadata: Record<string, string> = {}): AgentIdentity {
    if (this.agents.has(agentId)) {
      return this.agents.get(agentId)!;
    }
    const identity = AgentIdentity.fromSeed(this.seed, agentId, metadata);
    this.agents.set(agentId, identity);
    return identity;
  }

  registerWithKey(agentId: string, privateKey: string, metadata: Record<string, string> = {}): AgentIdentity {
    const identity = AgentIdentity.fromPrivateKey(privateKey, agentId, metadata);
    this.agents.set(agentId, identity);
    return identity;
  }

  get(agentId: string): AgentIdentity | undefined {
    return this.agents.get(agentId);
  }

  getOrThrow(agentId: string): AgentIdentity {
    const agent = this.agents.get(agentId);
    if (!agent) throw new Error(`Agent not found: ${agentId}`);
    return agent;
  }

  has(agentId: string): boolean {
    return this.agents.has(agentId);
  }

  remove(agentId: string): boolean {
    return this.agents.delete(agentId);
  }

  listAgents(): AgentIdentityInfo[] {
    return Array.from(this.agents.values()).map(a => a.getInfo());
  }

  size(): number {
    return this.agents.size;
  }

  verifySignature(message: string, signature: string): string | null {
    for (const [agentId, identity] of this.agents) {
      if (AgentIdentity.verify(message, signature, identity.address)) {
        return agentId;
      }
    }
    return null;
  }
}
