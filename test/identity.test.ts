import { describe, it, expect } from 'vitest';
import { AgentIdentity } from '../src/core/identity.js';
import { AgentRegistry } from '../src/core/registry.js';

describe('AgentIdentity', () => {
  it('produces deterministic identity from seed', () => {
    const id1 = AgentIdentity.fromSeed('test-seed-phrase', 'scout-agent');
    const id2 = AgentIdentity.fromSeed('test-seed-phrase', 'scout-agent');
    expect(id1.address).toBe(id2.address);
    expect(id1.publicKey).toBe(id2.publicKey);
  });

  it('produces different keys for different agent IDs', () => {
    const scout = AgentIdentity.fromSeed('test-seed-phrase', 'scout-agent');
    const analyst = AgentIdentity.fromSeed('test-seed-phrase', 'analyst-agent');
    expect(scout.address).not.toBe(analyst.address);
  });

  it('signs messages and verifies signatures', async () => {
    const id = AgentIdentity.fromSeed('test-seed', 'signer');
    const message = 'Hello from agent at ' + Date.now();
    const signature = await id.sign(message);
    expect(signature).toMatch(/^0x/);
    expect(signature).toHaveLength(132);
    expect(AgentIdentity.verify(message, signature, id.address)).toBe(true);
  });

  it('rejects cross-agent verification', async () => {
    const agent1 = AgentIdentity.fromSeed('seed', 'agent1');
    const agent2 = AgentIdentity.fromSeed('seed', 'agent2');
    const sig = await agent1.sign('test message');
    expect(AgentIdentity.verify('test message', sig, agent2.address)).toBe(false);
  });

  it('generates random identities', () => {
    const r1 = AgentIdentity.generate('random-1');
    const r2 = AgentIdentity.generate('random-2');
    expect(r1.address).not.toBe(r2.address);
    expect(r1.address).toMatch(/^0x/);
  });
});

describe('AgentRegistry', () => {
  it('registers and tracks agents', () => {
    const registry = new AgentRegistry('prod-seed');
    registry.register('scout', { role: 'recon' });
    registry.register('executor', { role: 'exec' });
    registry.register('analyst', { role: 'analysis' });
    expect(registry.size()).toBe(3);
    expect(registry.has('scout')).toBe(true);
    expect(registry.has('unknown')).toBe(false);
  });

  it('verifies signatures and identifies agents', async () => {
    const registry = new AgentRegistry('test-seed');
    const scout = registry.register('scout');
    registry.register('analyst');
    const msg = 'scout reporting';
    const sig = await scout.sign(msg);
    expect(registry.verifySignature(msg, sig)).toBe('scout');
  });
});
