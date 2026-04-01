import { describe, it, expect } from 'vitest';
import { AgentIdentity } from '../src/core/identity.js';
import { AgentRegistry } from '../src/core/registry.js';
import { RoleBasedPolicy } from '../src/policies/role-based.js';
import { TimeBasedPolicy } from '../src/policies/time-based.js';
import { DelegationPolicy } from '../src/policies/delegation.js';
import { ThresholdPolicy } from '../src/policies/threshold.js';
import { PolicyEngine } from '../src/policies/engine.js';

const registry = new AgentRegistry('test-seed');
const scout = registry.register('scout');
const analyst = registry.register('analyst');
const executor = registry.register('executor');
const rogue = AgentIdentity.generate('rogue-agent');
const now = Date.now();

describe('RoleBasedPolicy', () => {
  const policy = new RoleBasedPolicy('role-1', 'Agent Roles', 'Controls access by role');
  policy.addRole({ name: 'reader', permissions: ['read', 'decrypt'], allowedResources: ['shared/*'] });
  policy.addRole({ name: 'writer', permissions: ['read', 'write', 'decrypt', 'encrypt'], allowedResources: ['*'] });
  policy.assignRole(scout.address, 'reader');
  policy.assignRole(executor.address, 'writer');

  it('allows reader to read shared resources', async () => {
    const result = await policy.evaluate({ agentId: 'scout', agentAddress: scout.address, action: 'read', resource: 'shared/data.json', timestamp: now });
    expect(result.allowed).toBe(true);
  });

  it('denies reader write access', async () => {
    const result = await policy.evaluate({ agentId: 'scout', agentAddress: scout.address, action: 'write', resource: 'shared/data.json', timestamp: now });
    expect(result.allowed).toBe(false);
  });

  it('allows writer to write anywhere', async () => {
    const result = await policy.evaluate({ agentId: 'executor', agentAddress: executor.address, action: 'write', resource: 'private/config.json', timestamp: now });
    expect(result.allowed).toBe(true);
  });

  it('denies rogue agent', async () => {
    const result = await policy.evaluate({ agentId: 'rogue', agentAddress: rogue.address, action: 'read', resource: 'shared/data.json', timestamp: now });
    expect(result.allowed).toBe(false);
  });
});

describe('TimeBasedPolicy', () => {
  const policy = new TimeBasedPolicy('time-1', 'Business Hours', 'Time-restricted access');
  policy.addTimeWindow({ start: now - 3600000, end: now + 3600000 });
  policy.authorizeAgent(scout.address);

  it('allows authorized agent within time window', async () => {
    const result = await policy.evaluate({ agentId: 'scout', agentAddress: scout.address, action: 'read', resource: 'any', timestamp: now });
    expect(result.allowed).toBe(true);
  });

  it('denies authorized agent outside time window', async () => {
    const result = await policy.evaluate({ agentId: 'scout', agentAddress: scout.address, action: 'read', resource: 'any', timestamp: now + 7200000 });
    expect(result.allowed).toBe(false);
  });

  it('denies unauthorized agent even in time window', async () => {
    const result = await policy.evaluate({ agentId: 'rogue', agentAddress: rogue.address, action: 'read', resource: 'any', timestamp: now });
    expect(result.allowed).toBe(false);
  });
});

describe('DelegationPolicy', () => {
  it('allows delegated access and denies after revocation', async () => {
    const policy = new DelegationPolicy('deleg-1', 'Delegation', 'Agent delegation');
    policy.delegate(scout.address, analyst.address, ['read', 'decrypt'], ['shared/*'], 3600000);

    const readResult = await policy.evaluate({ agentId: 'analyst', agentAddress: analyst.address, action: 'read', resource: 'shared/intel.json', timestamp: now });
    expect(readResult.allowed).toBe(true);

    const writeResult = await policy.evaluate({ agentId: 'analyst', agentAddress: analyst.address, action: 'write', resource: 'shared/intel.json', timestamp: now });
    expect(writeResult.allowed).toBe(false);

    policy.revoke(scout.address, analyst.address);
    const revokedResult = await policy.evaluate({ agentId: 'analyst', agentAddress: analyst.address, action: 'read', resource: 'shared/intel.json', timestamp: now });
    expect(revokedResult.allowed).toBe(false);
  });
});

describe('ThresholdPolicy', () => {
  it('requires minimum approvals (2-of-3)', async () => {
    const policy = new ThresholdPolicy('thresh-1', 'Multi-Sig', '2 of 3 approvals', 2);
    policy.addApprover(scout.address);
    policy.addApprover(analyst.address);
    policy.addApprover(executor.address);

    const resource = 'classified/mission-plan.json';

    await policy.submitApproval(scout, resource);
    const oneResult = await policy.evaluate({ agentId: 'any', agentAddress: scout.address, action: 'decrypt', resource, timestamp: now });
    expect(oneResult.allowed).toBe(false);

    await policy.submitApproval(analyst, resource);
    const twoResult = await policy.evaluate({ agentId: 'any', agentAddress: scout.address, action: 'decrypt', resource, timestamp: now });
    expect(twoResult.allowed).toBe(true);
  });
});

describe('PolicyEngine', () => {
  const rolePolicy = new RoleBasedPolicy('role-e', 'Roles', 'Role policy');
  rolePolicy.addRole({ name: 'reader', permissions: ['read'], allowedResources: ['shared/*'] });
  rolePolicy.assignRole(scout.address, 'reader');

  const timePolicy = new TimeBasedPolicy('time-e', 'Time', 'Time policy');
  timePolicy.addTimeWindow({ start: now - 3600000, end: now + 3600000 });
  timePolicy.authorizeAgent(scout.address);

  it('ANY mode passes when at least one policy allows', async () => {
    const engine = new PolicyEngine({ mode: 'any', policies: [rolePolicy, timePolicy] });
    const result = await engine.evaluate({ agentId: 'scout', agentAddress: scout.address, action: 'read', resource: 'shared/data.json', timestamp: now });
    expect(result.allowed).toBe(true);
  });

  it('ALL mode fails when any policy denies', async () => {
    const engine = new PolicyEngine({ mode: 'all', policies: [rolePolicy, timePolicy] });
    const result = await engine.evaluate({ agentId: 'executor', agentAddress: executor.address, action: 'write', resource: 'shared/data.json', timestamp: now });
    expect(result.allowed).toBe(false);
  });

  it('generates access control conditions', () => {
    const engine = new PolicyEngine({ mode: 'any', policies: [rolePolicy, timePolicy] });
    const conditions = engine.toAccessControlConditions();
    expect(conditions.length).toBeGreaterThan(0);
  });
});
