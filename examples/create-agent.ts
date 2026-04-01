import dotenv from 'dotenv';
dotenv.config();

import {
  createAgentIdentity,
  createSignerFromKey,
  AgentRegistry,
  getPrivateKey,
  disconnectLitClient,
} from '../src';

async function main() {
  console.log('Agent Guardian: Creating a new agent identity...\n');

  const privateKey = getPrivateKey();
  const signer = createSignerFromKey(privateKey);
  const address = await signer.getAddress();
  console.log('Signer address:', address);

  // Create agent identity (mints PKP on Lit DatilTest)
  const agentId = `agent-${Date.now()}`;
  console.log(`\nMinting PKP for agent: ${agentId}...`);
  const identity = await createAgentIdentity(agentId, signer);

  console.log('\nAgent identity created:');
  console.log('  Agent ID:', identity.agentId);
  console.log('  PKP Public Key:', identity.pkpPublicKey);
  console.log('  PKP ETH Address:', identity.pkpEthAddress);
  console.log('  PKP Token ID:', identity.pkpTokenId);

  // Register in local registry
  const registry = new AgentRegistry();
  registry.registerAgent(identity);
  console.log('\nAgent registered in local registry.');
  console.log('Total agents:', registry.listAgents().length);

  await disconnectLitClient();
  console.log('\nDone.');
}

main().catch(console.error);
