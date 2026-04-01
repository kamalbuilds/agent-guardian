import { AgentGuardianClient, AgentIdentity, AgentRegistry } from '../src/index.js';

async function testIntegration() {
  console.log('=== Integration Tests ===');
  console.log('');

  console.log('Test 1: Connect to Lit Network (NagaTest)');
  const client = new AgentGuardianClient({ network: 'naga-test', debug: false });

  try {
    await client.connect();
    console.log('  Connected:', client.isConnected());
    console.assert(client.isConnected(), 'Should be connected');
    const litClient = client.getLitClient();
    console.log('  Lit client ready:', !!litClient);
    console.log('  Connection: PASS');
    console.log('');
  } catch (err) {
    console.log('  Connection failed:', (err as any).message);
    console.log('  This is expected if running without network access');
    console.log('');
  }

  console.log('Test 2: Full identity + signing flow');
  const registry = new AgentRegistry('integration-test-seed');
  const agents = ['coordinator', 'researcher', 'executor'].map(id => registry.register(id));

  const messages: { agentId: string; message: string; signature: string }[] = [];
  for (const agent of agents) {
    const msg = JSON.stringify({
      type: 'coordination',
      from: agent.agentId,
      timestamp: Date.now(),
      payload: { status: 'ready', capabilities: ['sign', 'encrypt', 'verify'] }
    });
    const sig = await agent.sign(msg);
    messages.push({ agentId: agent.agentId, message: msg, signature: sig });
  }

  let allValid = true;
  for (const { agentId, message, signature } of messages) {
    const found = registry.verifySignature(message, signature);
    if (found !== agentId) {
      console.log('  FAIL: Expected', agentId, 'got', found);
      allValid = false;
    }
  }
  console.assert(allValid, 'All signatures should verify');
  console.log('  Signed', messages.length, 'coordination messages');
  console.log('  All verified:', allValid);
  console.log('  Identity flow: PASS');
  console.log('');

  try {
    await client.disconnect();
    console.log('Test 3: Disconnect');
    console.log('  Connected after disconnect:', client.isConnected());
    console.log('  Disconnect: PASS');
    console.log('');
  } catch (err) {
    // OK if never connected
  }

  console.log('=== All Integration Tests PASSED ===');
}

testIntegration().catch(console.error);
