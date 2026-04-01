import { Policy, PolicyContext, PolicyEvaluation, PolicyType } from "./types.js";
import { AgentIdentity } from "../core/identity.js";

export interface Approval {
  agentAddress: string;
  signature: string;
  timestamp: number;
}

export class ThresholdPolicy implements Policy {
  readonly id: string;
  readonly type: PolicyType = "threshold";
  readonly name: string;
  readonly description: string;
  private requiredApprovals: number;
  private authorizedApprovers: Set<string> = new Set();
  private approvals: Map<string, Approval[]> = new Map();

  constructor(id: string, name: string, description: string, requiredApprovals: number) {
    this.id = id;
    this.name = name;
    this.description = description;
    this.requiredApprovals = requiredApprovals;
  }

  addApprover(agentAddress: string): void {
    this.authorizedApprovers.add(agentAddress.toLowerCase());
  }

  removeApprover(agentAddress: string): void {
    this.authorizedApprovers.delete(agentAddress.toLowerCase());
  }

  async submitApproval(agent: AgentIdentity, resource: string): Promise<Approval> {
    const addr = agent.address.toLowerCase();
    if (!this.authorizedApprovers.has(addr)) {
      throw new Error(`Agent ${addr} is not an authorized approver`);
    }

    const message = `approve:${this.id}:${resource}:${Date.now()}`;
    const signature = await agent.sign(message);

    const approval: Approval = {
      agentAddress: addr,
      signature,
      timestamp: Date.now(),
    };

    const existing = this.approvals.get(resource) || [];
    const filtered = existing.filter(a => a.agentAddress !== addr);
    filtered.push(approval);
    this.approvals.set(resource, filtered);

    return approval;
  }

  getApprovalCount(resource: string): number {
    return (this.approvals.get(resource) || []).length;
  }

  async evaluate(context: PolicyContext): Promise<PolicyEvaluation> {
    const approvals = this.approvals.get(context.resource) || [];
    const validApprovals = approvals.filter(a => this.authorizedApprovers.has(a.agentAddress));

    if (validApprovals.length >= this.requiredApprovals) {
      return {
        allowed: true,
        policyId: this.id,
        policyType: this.type,
        reason: `Threshold met: ${validApprovals.length}/${this.requiredApprovals} approvals for resource '${context.resource}'`,
        evaluatedAt: Date.now(),
      };
    }

    return {
      allowed: false,
      policyId: this.id,
      policyType: this.type,
      reason: `Threshold not met: ${validApprovals.length}/${this.requiredApprovals} approvals for resource '${context.resource}'`,
      evaluatedAt: Date.now(),
    };
  }

  toAccessControlConditions(): any[] {
    return [
      {
        contractAddress: "",
        standardContractType: "",
        chain: "baseSepolia",
        method: "getApprovalCount",
        parameters: [":userAddress"],
        returnValueTest: {
          comparator: ">=",
          value: this.requiredApprovals.toString(),
        },
        functionName: "getApprovalCount",
        functionAbi: {
          name: "getApprovalCount",
          inputs: [{ name: "resource", type: "address" }],
          outputs: [{ name: "", type: "uint256" }],
          stateMutability: "view",
          type: "function",
        },
      },
    ];
  }
}
