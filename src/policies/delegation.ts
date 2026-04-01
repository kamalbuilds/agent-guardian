import { Policy, PolicyContext, PolicyEvaluation, PolicyType } from "./types.js";

export interface Delegation {
  from: string;
  to: string;
  permissions: string[];
  resources: string[];
  expiresAt: number;
  revoked: boolean;
}

export class DelegationPolicy implements Policy {
  readonly id: string;
  readonly type: PolicyType = "delegation";
  readonly name: string;
  readonly description: string;
  private delegations: Delegation[] = [];

  constructor(id: string, name: string, description: string) {
    this.id = id;
    this.name = name;
    this.description = description;
  }

  delegate(from: string, to: string, permissions: string[], resources: string[], durationMs: number): Delegation {
    const delegation: Delegation = {
      from: from.toLowerCase(),
      to: to.toLowerCase(),
      permissions,
      resources,
      expiresAt: Date.now() + durationMs,
      revoked: false,
    };
    this.delegations.push(delegation);
    return delegation;
  }

  revoke(from: string, to: string): number {
    let count = 0;
    for (const d of this.delegations) {
      if (d.from === from.toLowerCase() && d.to === to.toLowerCase() && !d.revoked) {
        d.revoked = true;
        count++;
      }
    }
    return count;
  }

  async evaluate(context: PolicyContext): Promise<PolicyEvaluation> {
    const now = context.timestamp || Date.now();

    const validDelegation = this.delegations.find(d => {
      if (d.revoked) return false;
      if (d.to !== context.agentAddress.toLowerCase()) return false;
      if (d.expiresAt < now) return false;

      const hasPermission = d.permissions.includes(context.action) || d.permissions.includes("*");
      if (!hasPermission) return false;

      const resourceMatch = d.resources.some(r => {
        if (r === "*") return true;
        const regex = new RegExp("^" + r.replace(/\*/g, ".*") + "$");
        return regex.test(context.resource);
      });

      return resourceMatch;
    });

    if (validDelegation) {
      return {
        allowed: true,
        policyId: this.id,
        policyType: this.type,
        reason: `Agent authorized via delegation from ${validDelegation.from}, expires ${new Date(validDelegation.expiresAt).toISOString()}`,
        evaluatedAt: now,
      };
    }

    return {
      allowed: false,
      policyId: this.id,
      policyType: this.type,
      reason: `No valid delegation found for agent ${context.agentAddress}`,
      evaluatedAt: now,
    };
  }

  toAccessControlConditions(): any[] {
    return [
      {
        contractAddress: "",
        standardContractType: "",
        chain: "baseSepolia",
        method: "isDelegated",
        parameters: [":userAddress"],
        returnValueTest: {
          comparator: "=",
          value: "true",
        },
        functionName: "isDelegated",
        functionAbi: {
          name: "isDelegated",
          inputs: [{ name: "agent", type: "address" }],
          outputs: [{ name: "", type: "bool" }],
          stateMutability: "view",
          type: "function",
        },
      },
    ];
  }
}
