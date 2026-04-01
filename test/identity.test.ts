import { AgentIdentity, AgentRegistry } from "../src/index.js";

async function testIdentity() {
  console.log("=== Agent Identity Tests ===\n");

  // Test 1: Deterministic identity from seed
  console.log("Test 1: Deterministic identity from seed");
  const id1 = AgentIdentity.fromSeed("test-seed-phrase", "scout-agent");
  const id2 = AgentIdentity.fromSeed("test-seed-phrase", "scout-agent");
  console.assert(id1.address === id2.address, "Same seed+agentId should produce same address");
  console.assert(id1.publicKey === id2.publicKey, "Same seed+agentId should produce same publicKey");
  console.log(`  Scout agent address: ${id1.address}`);
  console.log(`  Deterministic: PASS\n`);

  // Test 2: Different agents get different keys
  console.log("Test 2: Different agents get different keys");
  const analyst = AgentIdentity.fromSeed("test-seed-phrase", "analyst-agent");
  console.assert(id1.address !== analyst.address, "Different agentIds should produce different addresses");
  console.log(`  Scout:   ${id1.address}`);
  console.log(`  Analyst: ${analyst.address}`);
  console.log(`  Different keys: PASS\n`);

  // Test 3: Real signing and verification
  console.log("Test 3: Real signing and verification");
  const message = "Hello from agent scout at " + Date.now();
  const signature = await id1.sign(message);
  console.assert(signature.startsWith("0x"), "Signature should be hex");
  console.assert(signature.length === 132, "Signature should be 65 bytes (132 hex chars with 0x)");
  const verified = AgentIdentity.verify(message, signature, id1.address);
  console.assert(verified, "Signature should verify");
  console.log(`  Message: ${message}`);
  console.log(`  Signature: ${signature.slice(0, 20)}...`);
  console.log(`  Verified: ${verified}`);
  console.log(`  Signing: PASS\n`);

  // Test 4: Cross-agent verification fails
  console.log("Test 4: Cross-agent verification fails");
  const crossVerify = AgentIdentity.verify(message, signature, analyst.address);
  console.assert(!crossVerify, "Signature should NOT verify with wrong address");
  console.log(`  Cross-verify with analyst address: ${crossVerify}`);
  console.log(`  Cross-agent rejection: PASS\n`);

  // Test 5: Registry
  console.log("Test 5: Agent Registry");
  const registry = new AgentRegistry("production-seed");
  const scout = registry.register("scout", { role: "reconnaissance" });
  const exec = registry.register("executor", { role: "execution" });
  registry.register("analyst", { role: "analysis" });

  console.assert(registry.size() === 3, "Registry should have 3 agents");
  console.assert(registry.has("scout"), "Registry should have scout");

  const scoutMsg = "scout reporting in";
  const scoutSig = await scout.sign(scoutMsg);
  const foundAgent = registry.verifySignature(scoutMsg, scoutSig);
  console.assert(foundAgent === "scout", "Should identify scout from signature");
  console.log(`  Registered: ${registry.size()} agents`);
  console.log(`  Signature lookup: ${foundAgent}`);
  console.log(`  Registry: PASS\n`);

  // Test 6: Random identity generation
  console.log("Test 6: Random identity generation");
  const random1 = AgentIdentity.generate("random-agent-1");
  const random2 = AgentIdentity.generate("random-agent-2");
  console.assert(random1.address !== random2.address, "Random agents should have different addresses");
  console.log(`  Random 1: ${random1.address}`);
  console.log(`  Random 2: ${random2.address}`);
  console.log(`  Random generation: PASS\n`);

  console.log("=== All Identity Tests PASSED ===");
}

testIdentity().catch(console.error);
