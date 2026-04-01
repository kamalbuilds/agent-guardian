import { Policy, PolicyContext, PolicyEvaluation, PolicyType } from "./types.js";

export interface TimeWindow {
  start: number;
  end: number;
}

export class TimeBasedPolicy implements Policy {
  readonly id: string;
  readonly type: PolicyType = "time-based";
  readonly name: string;
  readonly description: string;
  private windows: TimeWindow[] = [];
  private authorizedAgents: Set<string> = new Set();

  constructor(id: string, name: string, description: string) {
    this.id = id;
    this.name = name;
    this.description = description;
  }

  addTimeWindow(window: TimeWindow): void {
    if (window.end <= window.start) throw new Error("Time window end must be after start");
    this.windows.push(window);
  }

  authorizeAgent(agentAddress: string): void {
    this.authorizedAgents.add(agentAddress.toLowerCase());
  }

  revokeAgent(agentAddress: string): void {
    this.authorizedAgents.delete(agentAddress.toLowerCase());
  }

  async evaluate(context: PolicyContext): Promise<PolicyEvaluation> {
    const now = context.timestamp || Date.now();

    if (!this.authorizedAgents.has(context.agentAddress.toLowerCase())) {
      return {
        allowed: false,
        policyId: this.id,
        policyType: this.type,
        reason: `Agent ${context.agentAddress} is not authorized in this time-based policy`,
        evaluatedAt: now,
      };
    }

    const activeWindow = this.windows.find(w => now >= w.start && now <= w.end);

    if (activeWindow) {
      return {
        allowed: true,
        policyId: this.id,
        policyType: this.type,
        reason: `Agent authorized within time window ${new Date(activeWindow.start).toISOString()} to ${new Date(activeWindow.end).toISOString()}`,
        evaluatedAt: now,
      };
    }

    return {
      allowed: false,
      policyId: this.id,
      policyType: this.type,
      reason: `Current time ${new Date(now).toISOString()} is outside all authorized time windows`,
      evaluatedAt: now,
    };
  }

  toAccessControlConditions(): any[] {
    const now = Math.floor(Date.now() / 1000);
    const activeWindow = this.windows.find(w => now >= w.start / 1000 && now <= w.end / 1000) || this.windows[0];
    if (!activeWindow) return [];

    return [
      {
        contractAddress: "",
        standardContractType: "",
        chain: "baseSepolia",
        method: "eth_getBlockByNumber",
        parameters: ["latest"],
        returnValueTest: {
          comparator: ">=",
          value: Math.floor(activeWindow.start / 1000).toString(),
          key: "timestamp",
        },
      },
      { operator: "and" },
      {
        contractAddress: "",
        standardContractType: "",
        chain: "baseSepolia",
        method: "eth_getBlockByNumber",
        parameters: ["latest"],
        returnValueTest: {
          comparator: "<=",
          value: Math.floor(activeWindow.end / 1000).toString(),
          key: "timestamp",
        },
      },
    ];
  }
}
