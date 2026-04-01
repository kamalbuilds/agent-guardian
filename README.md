# Agent Guardian

**Agent identity and conditional decryption policies for autonomous AI agents, built on Lit Protocol.**

Agent Guardian extends Lit Protocol with a purpose-built SDK that gives AI agents cryptographic identities (via PKPs) and fine-grained access control through composable decryption policies. Agents can encrypt secrets that only authorized agents can decrypt, based on on-chain conditions like wallet address, token holdings, time windows, or multi-agent quorum.

## Track

**Existing Code** - Extends [Lit Protocol](https://litprotocol.com) (open-source decentralized key management network)

## Demo Video


## Problem

AI agents increasingly need to share sensitive data (API keys, credentials, strategy parameters) with other agents, but there's no standard way to:

1. **Give agents verifiable identities** tied to on-chain keys
2. **Encrypt data with conditional access** so only authorized agents can decrypt
3. **Compose access policies** (e.g., "agent must hold 100 USDC AND be in the allowlist AND request within business hours")

Existing solutions either use centralized key management (single point of failure) or lack the policy expressiveness needed for real multi-agent coordination.

## Solution

Agent Guardian provides:

- **PKP-based Agent Identity**: Each agent gets a Programmable Key Pair (PKP) minted on Lit Protocol's Chronicle Yellowstone network, giving it a verifiable on-chain identity
- **4 Policy Types**: Address allowlist, ERC-20 token gate, time-lock windows, and multi-agent quorum
- **Policy Engine**: Compose policies with AND/OR logic and validate them before use
- **Encryption/Decryption**: Encrypt data with access control conditions; only agents meeting ALL conditions can decrypt
- **Lit Actions**: On-chain signing, message verification, and conditional decryption via Lit's serverless functions

## Architecture

```
+------------------+     +-------------------+     +------------------+
|  Agent Identity  |     |  Policy Engine    |     |  Encryption      |
|                  |     |                   |     |                  |
|  - PKP Minting   |     |  - Address Policy |     |  - encryptFor    |
|  - Key Derivation|---->|  - Token Gate     |---->|    Agent()       |
|  - Registry      |     |  - Time Lock      |     |  - decryptAs     |
|                  |     |  - Multi-Agent    |     |    Agent()       |
+------------------+     |  - AND/OR Compose |     +------------------+
                         +-------------------+             |
                                  |                        v
                         +-------------------+     +------------------+
                         |  Lit Actions      |     |  Lit Protocol    |
                         |                   |     |  (DatilTest)     |
                         |  - Sign           |<----|                  |
                         |  - Verify+Sign    |     |  Chronicle       |
                         |  - Verify+Decrypt |     |  Yellowstone RPC |
                         +-------------------+     +------------------+
```

## Quick Start

### Installation

```bash
npm install
```

### Configuration

Create a `.env` file:

```bash
cp .env.example .env
```

Set your private key (needs Chronicle Yellowstone testnet ETH):

```
PRIVATE_KEY=0xYOUR_PRIVATE_KEY_HERE
RPC_URL=https://yellowstone-rpc.litprotocol.com
```

### Build

```bash
npm run build
```

### Run Tests

```bash
npm run test
```

26 unit tests covering all policy types, policy engine composition, registry, and encryption logic.

### Run Policy Demo

```bash
npm run demo:policies
```

## Usage Examples

### Create an Agent Identity

```typescript
import { createAgentIdentity, createSignerFromKey } from '@agent-guardian/sdk';

const signer = createSignerFromKey(process.env.PRIVATE_KEY!);
const agent = await createAgentIdentity('agent-001', signer);

console.log('Agent PKP Address:', agent.pkpEthAddress);
console.log('Agent PKP Public Key:', agent.pkpPublicKey);
```

### Encrypt Data with Access Policies

```typescript
import {
  createAddressPolicy,
  createTokenGatePolicy,
  createTimeLockPolicy,
  PolicyEngine,
  encryptForAgent,
} from '@agent-guardian/sdk';

// Only this address can decrypt
const addressPolicy = createAddressPolicy(
  [agent.pkpEthAddress],
  'ethereum'
);

// Must hold at least 100 USDC
const tokenPolicy = createTokenGatePolicy(
  '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', // USDC
  '100000000', // 100 USDC (6 decimals)
  'ethereum'
);

// Only during business hours (9 AM - 5 PM UTC)
const timePolicy = createTimeLockPolicy(9, 17);

// Compose: address AND token AND time
const engine = new PolicyEngine();
const combined = engine.combineWithAnd([addressPolicy, tokenPolicy, timePolicy]);

// Encrypt
const encrypted = await encryptForAgent(
  'Secret API key: sk-abc123',
  combined.conditions
);
```

### Decrypt as Authorized Agent

```typescript
import { decryptAsAgent, getSessionSigs } from '@agent-guardian/sdk';

const sessionSigs = await getSessionSigs(signer, agent.pkpPublicKey);

const secret = await decryptAsAgent(
  encrypted.ciphertext,
  encrypted.dataToEncryptHash,
  encrypted.conditions,
  sessionSigs
);

console.log('Decrypted:', secret); // "Secret API key: sk-abc123"
```

## Policy Types

| Policy | Description | Use Case |
|--------|-------------|----------|
| **Address Allowlist** | Only specified wallet addresses can decrypt | Restrict to known agent PKP addresses |
| **Token Gate** | Must hold minimum ERC-20 token balance | Require agents to stake tokens for access |
| **Time Lock** | Only decrypt during specified UTC hours | Business hours only, maintenance windows |
| **Multi-Agent Quorum** | Multiple agent addresses must be present | Require N-of-M agent consensus |

### Policy Composition

Policies can be combined with AND/OR logic:

```typescript
const engine = new PolicyEngine();

// All conditions must be met
const strict = engine.combineWithAnd([policy1, policy2, policy3]);

// Any condition is sufficient
const flexible = engine.combineWithOr([policy1, policy2]);

// Validate before use
const { valid, errors } = engine.validate(strict);
```

## Lit Actions

Pre-built Lit Action code for common agent operations:

| Action | Description |
|--------|-------------|
| `executeSignAction` | Sign arbitrary data with agent's PKP |
| `executeSignMessageAction` | Sign an EIP-191 message |
| `executeVerifyAndSign` | Verify a condition, then sign if valid |
| `executeVerifyAndDecrypt` | Verify agent identity, then decrypt |

## Project Structure

```
src/
├── index.ts              # Main exports
├── client.ts             # Lit Protocol client management
├── config.ts             # Network configuration
├── identity/
│   ├── agent-keypair.ts  # PKP minting and key derivation
│   └── registry.ts       # Agent registry (JSON persistence)
├── policies/
│   ├── types.ts          # Access control condition types
│   ├── address-policy.ts # Address allowlist policy
│   ├── token-gate-policy.ts # ERC-20 token gate
│   ├── time-lock-policy.ts  # UTC time window
│   ├── multi-agent-policy.ts # Multi-agent quorum
│   └── engine.ts         # Policy composition and validation
├── encryption/
│   ├── encrypt.ts        # encryptForAgent()
│   └── decrypt.ts        # decryptAsAgent()
├── actions/
│   ├── sign-action.ts    # Signing Lit Actions
│   └── verify-action.ts  # Verification Lit Actions
└── utils/
    └── session.ts        # Session signature helpers
```

## Tech Stack

- **Lit Protocol SDK v7** (DatilTest network)
- **ethers.js v5** for Ethereum interactions
- **TypeScript 5.4** with strict mode
- **Vitest** for testing
- **Chronicle Yellowstone** testnet RPC

## What Was Extended

This project extends Lit Protocol's existing open-source SDK with:

1. **Agent Identity Layer**: PKP minting abstracted into agent-friendly API (`createAgentIdentity`)
2. **Policy DSL**: 4 reusable policy constructors that generate Lit access control conditions
3. **Policy Engine**: Composition (AND/OR), validation, and serialization of complex multi-condition policies
4. **Agent-Oriented Encryption**: `encryptForAgent`/`decryptAsAgent` wrapping Lit's encrypt/decrypt with policy-aware interfaces
5. **Pre-built Lit Actions**: Ready-to-use action code for signing, verification, and conditional decryption

## License

MIT
