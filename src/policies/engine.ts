import { Policy, PolicyContext, PolicyEvaluation } from "./types.js";

export type CompositionMode = "any" | "all" | "priority";

export interface PolicyEngineConfig {
  mode: CompositionMode;
  policies: Policy[];
}

export class PolicyEngine {
  private policies: Map<string, Policy> = new Map();
  private mode: CompositionMode;

  constructor(config: PolicyEngineConfig) {
    this.mode = config.mode;
    for (const policy of config.policies) {
      this.policies.set(policy.id, policy);
    }
  }

  addPolicy(policy: Policy): void {
    this.policies.set(policy.id, policy);
  }

  removePolicy(policyId: string): boolean {
    return this.policies.delete(policyId);
  }

  getPolicy(policyId: string): Policy | undefined {
    return this.policies.get(policyId);
  }

  listPolicies(): Policy[] {
    return Array.from(this.policies.values());
  }

  async evaluate(context: PolicyContext): Promise<{
    allowed: boolean;
    evaluations: PolicyEvaluation[];
    mode: CompositionMode;
  }> {
    const evaluations: PolicyEvaluation[] = [];

    for (const policy of this.policies.values()) {
      const result = await policy.evaluate(context);
      evaluations.push(result);
    }

    let allowed: boolean;

    switch (this.mode) {
      case "any":
        allowed = evaluations.some(e => e.allowed);
        break;
      case "all":
        allowed = evaluations.length > 0 && evaluations.every(e => e.allowed);
        break;
      case "priority":
        const first = evaluations[0];
        allowed = first ? first.allowed : false;
        break;
      default:
        allowed = false;
    }

    return { allowed, evaluations, mode: this.mode };
  }

  toAccessControlConditions(): any[] {
    const allConditions: any[] = [];
    const policyList = Array.from(this.policies.values());

    for (let i = 0; i < policyList.length; i++) {
      const conditions = policyList[i].toAccessControlConditions();
      if (conditions.length > 0) {
        if (allConditions.length > 0) {
          allConditions.push({ operator: this.mode === "all" ? "and" : "or" });
        }
        allConditions.push(...conditions);
      }
    }

    return allConditions;
  }
}
