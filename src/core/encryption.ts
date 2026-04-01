import { AgentGuardianClient } from "./client.js";
import { AgentIdentity } from "./identity.js";
import { PolicyEngine } from "../policies/engine.js";
import { PolicyContext } from "../policies/types.js";

export interface EncryptedPayload {
  ciphertext: string;
  dataToEncryptHash: string;
  accessControlConditions: any[];
  metadata: {
    encryptedBy: string;
    encryptedAt: number;
    resource: string;
  };
}

export async function encryptForAgents(
  client: AgentGuardianClient,
  data: string | Uint8Array,
  policyEngine: PolicyEngine,
  encryptingAgent: AgentIdentity,
  resource: string
): Promise<EncryptedPayload> {
  const litClient = client.getLitClient();
  const accessControlConditions = policyEngine.toAccessControlConditions();

  if (accessControlConditions.length === 0) {
    throw new Error("No access control conditions generated from policies. Add at least one policy.");
  }

  const dataToEncrypt = typeof data === "string"
    ? new TextEncoder().encode(data)
    : data;

  const { ciphertext, dataToEncryptHash } = await litClient.encrypt({
    accessControlConditions: accessControlConditions as any,
    dataToEncrypt,
  });

  return {
    ciphertext,
    dataToEncryptHash,
    accessControlConditions,
    metadata: {
      encryptedBy: encryptingAgent.address,
      encryptedAt: Date.now(),
      resource,
    },
  };
}

export async function decryptForAgent(
  client: AgentGuardianClient,
  payload: EncryptedPayload,
  requestingAgent: AgentIdentity,
  policyEngine: PolicyEngine,
  sessionSigs: Record<string, any>,
  action: string = "decrypt"
): Promise<Uint8Array> {
  const context: PolicyContext = {
    agentId: requestingAgent.agentId,
    agentAddress: requestingAgent.address,
    action,
    resource: payload.metadata.resource,
    timestamp: Date.now(),
  };

  const evaluation = await policyEngine.evaluate(context);
  if (!evaluation.allowed) {
    const reasons = evaluation.evaluations.map(e => e.reason).join("; ");
    throw new Error(`Policy evaluation failed: ${reasons}`);
  }

  const litClient = client.getLitClient();

  const { decryptedData } = await litClient.decrypt({
    accessControlConditions: payload.accessControlConditions as any,
    ciphertext: payload.ciphertext,
    dataToEncryptHash: payload.dataToEncryptHash,
    sessionSigs: sessionSigs as any,
    chain: "baseSepolia",
  });

  return decryptedData;
}
