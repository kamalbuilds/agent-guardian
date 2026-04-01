import dotenv from 'dotenv';
dotenv.config();

import {
  createAddressPolicy,
  createTokenGatePolicy,
  createNFTGatePolicy,
  createTimeLockPolicy,
  createExpirationPolicy,
  createMultiAgentPolicy,
  createAgentQuorumPolicy,
  PolicyEngine,
} from '../src';

async function main() {
  console.log('Agent Guardian: Policy Demo\n');
  console.log('='.repeat(60));

  const engine = new PolicyEngine();

  // 1. Address Policy
  console.log('\n1. ADDRESS POLICY');
  const addressPolicy = createAddressPolicy([
    '0x1111111111111111111111111111111111111111',
    '0x2222222222222222222222222222222222222222',
  ]);
  console.log('  Name:', addressPolicy.metadata.name);
  console.log('  Description:', addressPolicy.metadata.description);
  console.log('  Conditions:', addressPolicy.conditions.length);
  console.log('  Valid:', engine.validate(addressPolicy).valid);

  // 2. Token Gate Policy
  console.log('\n2. TOKEN GATE POLICY');
  const tokenPolicy = createTokenGatePolicy(
    '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', // USDC
    '1000000', // 1 USDC (6 decimals)
    'ethereum'
  );
  console.log('  Name:', tokenPolicy.metadata.name);
  console.log('  Description:', tokenPolicy.metadata.description);
  console.log('  Valid:', engine.validate(tokenPolicy).valid);

  // 3. NFT Gate Policy
  console.log('\n3. NFT GATE POLICY');
  const nftPolicy = createNFTGatePolicy(
    '0xBC4CA0EdA7647A8aB7C2061c2E118A18a936f13D' // BAYC
  );
  console.log('  Name:', nftPolicy.metadata.name);
  console.log('  Description:', nftPolicy.metadata.description);

  // 4. Time Lock Policy
  console.log('\n4. TIME LOCK POLICY');
  const now = Math.floor(Date.now() / 1000);
  const timeLockPolicy = createTimeLockPolicy(now, now + 86400); // 24h window
  console.log('  Name:', timeLockPolicy.metadata.name);
  console.log('  Description:', timeLockPolicy.metadata.description);
  console.log('  Valid:', engine.validate(timeLockPolicy).valid);

  // 5. Expiration Policy
  console.log('\n5. EXPIRATION POLICY');
  const expPolicy = createExpirationPolicy(now + 604800); // 1 week
  console.log('  Name:', expPolicy.metadata.name);
  console.log('  Description:', expPolicy.metadata.description);

  // 6. Multi-Agent Policy
  console.log('\n6. MULTI-AGENT POLICY');
  const multiPolicy = createMultiAgentPolicy([
    '0xAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
    '0xBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB',
    '0xCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC',
  ]);
  console.log('  Name:', multiPolicy.metadata.name);
  console.log('  Description:', multiPolicy.metadata.description);

  // 7. Agent Quorum Policy
  console.log('\n7. AGENT QUORUM POLICY');
  const quorumPolicy = createAgentQuorumPolicy(
    ['0xAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', '0xBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB'],
    '0xDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD',
    '100'
  );
  console.log('  Name:', quorumPolicy.metadata.name);
  console.log('  Description:', quorumPolicy.metadata.description);

  // 8. Composite Policies
  console.log('\n' + '='.repeat(60));
  console.log('\n8. COMPOSITE POLICY (Address AND Token Gate)');
  const compositeAnd = engine.combineWithAnd([addressPolicy, tokenPolicy]);
  console.log('  Name:', compositeAnd.metadata.name);
  console.log('  Description:', compositeAnd.metadata.description);
  console.log('  Total conditions:', compositeAnd.conditions.length);
  console.log('  Valid:', engine.validate(compositeAnd).valid);

  console.log('\n9. COMPOSITE POLICY (Time Lock AND Multi-Agent)');
  const compositeComplex = engine.combineWithAnd([timeLockPolicy, multiPolicy]);
  console.log('  Name:', compositeComplex.metadata.name);
  console.log('  Total conditions:', compositeComplex.conditions.length);
  console.log('  Valid:', engine.validate(compositeComplex).valid);

  console.log('\n' + '='.repeat(60));
  console.log('\nAll policies created and validated successfully.');
}

main().catch(console.error);
