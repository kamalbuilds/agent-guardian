import dotenv from 'dotenv';
dotenv.config();

import {
  createSignerFromKey,
  createAddressPolicy,
  PolicyEngine,
  encryptForAgent,
  decryptAsAgent,
  getSessionSigs,
  getPrivateKey,
  disconnectLitClient,
} from '../src';

async function main() {
  console.log('Agent Guardian: Encrypt/Decrypt Demo\n');

  const signer = createSignerFromKey(getPrivateKey());
  const address = await signer.getAddress();
  console.log('Signer address:', address);

  // Create address-based policy
  const policy = createAddressPolicy([address]);
  const engine = new PolicyEngine();
  const validation = engine.validate(policy);
  console.log('Policy valid:', validation.valid);

  // Get session signatures
  console.log('\nObtaining session signatures...');
  const sessionSigs = await getSessionSigs(signer);

  // Encrypt data
  const secretData = JSON.stringify({
    agentInstruction: 'Transfer 0.1 ETH to treasury',
    priority: 'high',
    timestamp: Date.now(),
  });

  console.log('\nEncrypting data...');
  const encrypted = await encryptForAgent(
    secretData,
    engine.toAccessControlConditions(policy)
  );
  console.log('Ciphertext length:', encrypted.ciphertext.length);
  console.log('Hash:', encrypted.dataToEncryptHash);

  // Decrypt data
  console.log('\nDecrypting data...');
  const decrypted = await decryptAsAgent(
    encrypted.ciphertext,
    encrypted.dataToEncryptHash,
    encrypted.conditions,
    sessionSigs
  );
  console.log('Decrypted:', decrypted);
  console.log('Match:', decrypted === secretData);

  await disconnectLitClient();
  console.log('\nDone.');
}

main().catch(console.error);
