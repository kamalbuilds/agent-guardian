import { describe, it, expect } from 'vitest';

// Integration tests requiring Lit network and wallet
describe.skipIf(!process.env.PRIVATE_KEY)('Encryption Integration', () => {
  it('encrypts and decrypts data with address policy', async () => {
    const { getLitClient, disconnectLitClient } = await import('../src/client');
    const { createAddressPolicy } = await import('../src/policies/address-policy');
    const { PolicyEngine } = await import('../src/policies/engine');
    const { encryptForAgent } = await import('../src/encryption/encrypt');
    const { decryptAsAgent } = await import('../src/encryption/decrypt');
    const { getSessionSigs } = await import('../src/utils/session');
    const { createSignerFromKey } = await import('../src/identity/agent-keypair');
    const { getPrivateKey } = await import('../src/config');

    const signer = createSignerFromKey(getPrivateKey());
    const address = await signer.getAddress();

    // Create policy allowing our address
    const policy = createAddressPolicy([address]);
    const engine = new PolicyEngine();

    // Get session signatures
    const sessionSigs = await getSessionSigs(signer);

    // Encrypt
    const secretData = 'Agent Guardian secret payload: ' + Date.now();
    const encrypted = await encryptForAgent(
      secretData,
      engine.toAccessControlConditions(policy)
    );

    expect(encrypted.ciphertext).toBeTruthy();
    expect(encrypted.dataToEncryptHash).toBeTruthy();

    // Decrypt
    const decrypted = await decryptAsAgent(
      encrypted.ciphertext,
      encrypted.dataToEncryptHash,
      encrypted.conditions,
      sessionSigs
    );

    expect(decrypted).toBe(secretData);

    await disconnectLitClient();
  }, 120000);
});
