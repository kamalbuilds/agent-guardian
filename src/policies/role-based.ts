import { Policy, PolicyContext, PolicyEvaluation, PolicyType } from "./types.js";

export interface Role {
  name: string;
  permissions: string[];
  allowedResources: string[];
}

export class RoleBasedPolicy implements Policy {
  readonly id: string;
  readonly type: PolicyType = "role-based";
  readonly name: string;
  readonly description: string;
  private roles: Map<string, Role> = new Map();
  private agentRoles: Map<string, string[]> = new Map();

  constructor(id: string, name: string, description: string) {
    this.id = id;
    this.name = name;
    this.description = description;
  }

  addRole(role: Role): void {
    this.roles.set(role.name, role);
  }

  assignRole(agentAddress: string, roleName: string): void {
    if (!this.roles.has(roleName)) throw new Error(`Role not found: ${roleName}`);
    const current = this.agentRoles.get(agentAddress.toLowerCase()) || [];
    if (!current.includes(roleName)) {
      current.push(roleName);
      this.agentRoles.set(agentAddress.toLowerCase(), current);
    }
  }

  revokeRole(agentAddress: string, roleName: string): void {
    const current = this.agentRoles.get(agentAddress.toLowerCase()) || [];
    this.agentRoles.set(agentAddress.toLowerCase(), current.filter(r => r !== roleName));
  }

  async evaluate(context: PolicyContext): Promise<PolicyEvaluation> {
    const roles = this.agentRoles.get(context.agentAddress.toLowerCase()) || [];

    for (const roleName of roles) {
      const role = this.roles.get(roleName);
      if (!role) continue;

      const hasPermission = role.permissions.includes(context.action) || role.permissions.includes("*");
      if (!hasPermission) continue;

      const resourceAllowed = role.allowedResources.some(pattern => {
        if (pattern === "*") return true;
        const regex = new RegExp("^" + pattern.replace(/\*/g, ".*") + "$");
        return regex.test(context.resource);
      });

      if (resourceAllowed) {
        return {
          allowed: true,
          policyId: this.id,
          policyType: this.type,
          reason: `Agent has role '${roleName}' with permission '${context.action}' on resource '${context.resource}'`,
          evaluatedAt: Date.now(),
        };
      }
    }

    return {
      allowed: false,
      policyId: this.id,
      policyType: this.type,
      reason: `No matching role found for agent ${context.agentAddress} with action '${context.action}' on resource '${context.resource}'`,
      evaluatedAt: Date.now(),
    };
  }

  toAccessControlConditions(): any[] {
    return [
      {
        contractAddress: "",
        standardContractType: "",
        chain: "baseSepolia",
        method: "hasRole",
        parameters: [":userAddress"],
        returnValueTest: {
          comparator: "=",
          value: "true",
        },
        functionName: "hasRole",
        functionAbi: {
          name: "hasRole",
          inputs: [{ name: "agent", type: "address" }],
          outputs: [{ name: "", type: "bool" }],
          stateMutability: "view",
          type: "function",
        },
      },
    ];
  }
}
