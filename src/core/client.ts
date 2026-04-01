import { LitNodeClient } from "@lit-protocol/lit-node-client";
import { LIT_NETWORK } from "@lit-protocol/constants";

export interface AgentGuardianConfig {
  network?: string; // defaults to NagaTest
  debug?: boolean;
}

export class AgentGuardianClient {
  private litClient: LitNodeClient;
  private connected: boolean = false;

  constructor(config: AgentGuardianConfig = {}) {
    this.litClient = new LitNodeClient({
      litNetwork: (config.network || LIT_NETWORK.NagaTest) as any,
      debug: config.debug ?? false,
    } as any);
  }

  async connect(): Promise<void> {
    if (this.connected) return;
    await this.litClient.connect();
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    if (!this.connected) return;
    this.litClient.disconnect();
    this.connected = false;
  }

  getLitClient(): LitNodeClient {
    if (!this.connected) throw new Error("AgentGuardianClient not connected. Call connect() first.");
    return this.litClient;
  }

  isConnected(): boolean {
    return this.connected;
  }
}
