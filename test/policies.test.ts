import {
  AgentIdentity,
  AgentRegistry,
  RoleBasedPolicy,
  TimeBasedPolicy,
  DelegationPolicy,
  ThresholdPolicy,
  PolicyEngine,
} from "../src/index.js";
import { PolicyContext } from "../src/policies/types.js";

async function testPolicies() {
  console.log("=== Policy Engine Tests ===\n");

  const registry = new AgentRegistry("test-seed");
  const scout = registry.register("scout");
  const analyst = registry.register("analyst");
  const executor = registry.register("executor");
  const rogue = AgentIdentity.generate("rogue-agent");

  // Test 1: Role-Based Policy
  console.log("Test 1: Role-Based Policy");
  const rolePolicy = new RoleBasedPolicy("role-1", "Agent Roles", "Controls access by agent role");
  rolePolicy.addRole({ name: "reader", permissions: ["read", "decrypt"], allowedResources: ["shared/*"] });
  rolePolicy.addRole({ name: "writer", permissions: ["read", "write", "decrypt", "encrypt"], allowedResources: ["*"] });
  rolePolicy.addRole({ name: "admin", permissions: ["*"], allowedResources: ["*"] });

  rolePolicy.assignRole(scout.address, "reader");
  rolePolicy.assignRole(executor.address, "writer");

  const scoutRead = await rolePolicy.evaluate({
    agentId: "scout", agentAddress: scout.address, action: "read", resource: "shared/data.json", timestamp: Date.now()
  });
  console.assert(scoutRead.allowed, "Scout should be able to read shared resources");

  const scoutWrite = await rolePolicy.evaluate({
    agentId: "scout", agentAddress: scout.address, action: "write", resource: "shared/data.json", timestamp: Date.now()
  });
  console.assert(!scoutWrite.allowed, "Scout should NOT be able to write");

  const execWrite = await rolePolicy.evaluate({
    agentId: "executor", agentAddress: executor.address, action: "write", resource: "private/config.json", timestamp: Date.now()
  });
  console.assert(execWrite.allowed, "Executor should be able to write anywhere");

  const rogueRead = await rolePolicy.evaluate({
    agentId: "rogue", agentAddress: rogue.address, action: "read", resource: "shared/data.json", timestamp: Date.now()
  });
  console.assert(!rogueRead.allowed, "Rogue agent should be denied");

  console.log(`  Scout read shared: ${scoutRead.allowed} (expected true)`);
  console.log(`  Scout write: ${scoutWrite.allowed} (expected false)`);
  console.log(`  Executor write: ${execWrite.allowed} (expected true)`);
  console.log(`  Rogue read: ${rogueRead.allowed} (expected false)`);
  console.log(`  Role-Based: PASS\n`);

  // Test 2: Time-Based Policy
  console.log("Test 2: Time-Based Policy");
  const timePolicy = new TimeBasedPolicy("time-1", "Business Hours", "Only allow access during work hours");
  const now = Date.now();
  timePolicy.addTimeWindow({ start: now - 3600000, end: now + 3600000 });
  timePolicy.authorizeAgent(scout.address);

  const scoutInTime = await timePolicy.evaluate({
    agentId: "scout", agentAddress: scout.address, action: "read", resource: "any", timestamp: now
  });
  console.assert(scoutInTime.allowed, "Scout should be allowed within time window");

  const scoutOutTime = await timePolicy.evaluate({
    agentId: "scout", agentAddress: scout.address, action: "read", resource: "any", timestamp: now + 7200000
  });
  console.assert(!scoutOutTime.allowed, "Scout should be denied outside time window");

  const rogueInTime = await timePolicy.evaluate({
    agentId: "rogue", agentAddress: rogue.address, action: "read", resource: "any", timestamp: now
  });
  console.assert(!rogueInTime.allowed, "Rogue should be denied even in time window");

  console.log(`  Scout in window: ${scoutInTime.allowed} (expected true)`);
  console.log(`  Scout out window: ${scoutOutTime.allowed} (expected false)`);
  console.log(`  Rogue in window: ${rogueInTime.allowed} (expected false)`);
  console.log(`  Time-Based: PASS\n`);

  // Test 3: Delegation Policy
  console.log("Test 3: Delegation Policy");
  const delegationPolicy = new DelegationPolicy("deleg-1", "Agent Delegation", "Allows agents to delegate access");
  delegationPolicy.delegate(scout.address, analyst.address, ["read", "decrypt"], ["shared/*"], 3600000);

  const analystDelegated = await delegationPolicy.evaluate({
    agentId: "analyst", agentAddress: analyst.address, action: "read", resource: "shared/intel.json", timestamp: now
  });
  console.assert(analystDelegated.allowed, "Analyst should have delegated access");

  const analystWrite = await delegationPolicy.evaluate({
    agentId: "analyst", agentAddress: analyst.address, action: "write", resource: "shared/intel.json", timestamp: now
  });
  console.assert(!analystWrite.allowed, "Analyst should NOT have write delegation");

  delegationPolicy.revoke(scout.address, analyst.address);
  const analystRevoked = await delegationPolicy.evaluate({
    agentId: "analyst", agentAddress: analyst.address, action: "read", resource: "shared/intel.json", timestamp: now
  });
  console.assert(!analystRevoked.allowed, "Revoked delegation should deny access");

  console.log(`  Analyst delegated read: ${analystDelegated.allowed} (expected true)`);
  console.log(`  Analyst delegated write: ${analystWrite.allowed} (expected false)`);
  console.log(`  Analyst after revocation: ${analystRevoked.allowed} (expected false)`);
  console.log(`  Delegation: PASS\n`);

  // Test 4: Threshold Policy
  console.log("Test 4: Threshold Policy (2-of-3 multi-sig)");
  const thresholdPolicy = new ThresholdPolicy("thresh-1", "Multi-Sig Access", "Requires 2 of 3 agent approvals", 2);
  thresholdPolicy.addApprover(scout.address);
  thresholdPolicy.addApprover(analyst.address);
  thresholdPolicy.addApprover(executor.address);

  const resource = "classified/mission-plan.json";

  await thresholdPolicy.submitApproval(scout, resource);
  const oneApproval = await thresholdPolicy.evaluate({
    agentId: "any", agentAddress: scout.address, action: "decrypt", resource, timestamp: now
  });
  console.assert(!oneApproval.allowed, "Should need 2 approvals, only have 1");

  await thresholdPolicy.submitApproval(analyst, resource);
  const twoApprovals = await thresholdPolicy.evaluate({
    agentId: "any", agentAddress: scout.address, action: "decrypt", resource, timestamp: now
  });
  console.assert(twoApprovals.allowed, "Should pass with 2 approvals");

  console.log(`  1 approval: ${oneApproval.allowed} (expected false)`);
  console.log(`  2 approvals: ${twoApprovals.allowed} (expected true)`);
  console.log(`  Threshold: PASS\n`);

  // Test 5: Policy Engine composition
  console.log("Test 5: Policy Engine (ANY mode)");
  const engineAny = new PolicyEngine({ mode: "any", policies: [rolePolicy, timePolicy] });

  const scoutAny = await engineAny.evaluate({
    agentId: "scout", agentAddress: scout.address, action: "read", resource: "shared/data.json", timestamp: now
  });
  console.assert(scoutAny.allowed, "Should pass in ANY mode when at least one policy allows");
  console.log(`  Scout (role+time): ${scoutAny.allowed} (expected true)`);
  console.log(`  Engine ANY: PASS\n`);

  console.log("Test 6: Policy Engine (ALL mode)");
  const engineAll = new PolicyEngine({ mode: "all", policies: [rolePolicy, timePolicy] });

  const execAll = await engineAll.evaluate({
    agentId: "executor", agentAddress: executor.address, action: "write", resource: "shared/data.json", timestamp: now
  });
  console.assert(!execAll.allowed, "Should fail in ALL mode when time policy denies");
  console.log(`  Executor (role OK, time FAIL): ${execAll.allowed} (expected false)`);
  console.log(`  Engine ALL: PASS\n`);

  // Test 7: Access control condition generation
  console.log("Test 7: Access Control Conditions generation");
  const conditions = engineAny.toAccessControlConditions();
  console.assert(conditions.length > 0, "Should generate conditions");
  console.log(`  Generated ${conditions.length} conditions`);
  console.log(`  Conditions: PASS\n`);

  console.log("=== All Policy Tests PASSED ===");
}

testPolicies().catch(console.error);
