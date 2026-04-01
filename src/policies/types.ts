export type PolicyType = "role-based" | "time-based" | "delegation" | "threshold" | "composite";

export interface PolicyEvaluation {
  allowed: boolean;
  policyId: string;
  policyType: PolicyType;
  reason: string;
  evaluatedAt: number;
}

export interface Policy {
  id: string;
  type: PolicyType;
  name: string;
  description: string;
  evaluate(context: PolicyContext): Promise<PolicyEvaluation>;
  toAccessControlConditions(): any[];
}

export interface PolicyContext {
  agentId: string;
  agentAddress: string;
  action: string;
  resource: string;
  timestamp: number;
  metadata?: Record<string, any>;
}
