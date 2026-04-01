// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title AgentPolicyRegistry
 * @notice On-chain registry for agent roles, delegations, and policy state
 * Used by Lit Protocol access control conditions to verify agent authorization
 */
contract AgentPolicyRegistry {
    address public owner;

    mapping(bytes32 => mapping(address => bool)) public agentRoles;
    mapping(address => bool) public registeredAgents;

    struct DelegationRecord {
        address from;
        address to;
        uint256 expiresAt;
        bool revoked;
    }
    mapping(bytes32 => DelegationRecord) public delegations;
    mapping(address => bytes32[]) public agentDelegations;

    mapping(bytes32 => mapping(address => bool)) public approvals;
    mapping(bytes32 => uint256) public approvalCounts;

    event AgentRegistered(address indexed agent, string agentId);
    event RoleAssigned(address indexed agent, bytes32 indexed roleHash, string roleName);
    event RoleRevoked(address indexed agent, bytes32 indexed roleHash, string roleName);
    event DelegationCreated(bytes32 indexed delegationHash, address indexed from, address indexed to, uint256 expiresAt);
    event DelegationRevoked(bytes32 indexed delegationHash);
    event ApprovalSubmitted(bytes32 indexed resourceHash, address indexed approver);

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function registerAgent(address agent, string calldata agentId) external onlyOwner {
        registeredAgents[agent] = true;
        emit AgentRegistered(agent, agentId);
    }

    function assignRole(address agent, string calldata roleName) external onlyOwner {
        require(registeredAgents[agent], "Agent not registered");
        bytes32 roleHash = keccak256(abi.encodePacked(roleName));
        agentRoles[roleHash][agent] = true;
        emit RoleAssigned(agent, roleHash, roleName);
    }

    function revokeRole(address agent, string calldata roleName) external onlyOwner {
        bytes32 roleHash = keccak256(abi.encodePacked(roleName));
        agentRoles[roleHash][agent] = false;
        emit RoleRevoked(agent, roleHash, roleName);
    }

    function hasRole(address agent, string calldata roleName) external view returns (bool) {
        bytes32 roleHash = keccak256(abi.encodePacked(roleName));
        return agentRoles[roleHash][agent];
    }

    function createDelegation(address to, uint256 expiresAt) external {
        require(registeredAgents[msg.sender], "Delegator not registered");
        require(registeredAgents[to], "Delegatee not registered");
        require(expiresAt > block.timestamp, "Expiry must be in future");

        bytes32 hash = keccak256(abi.encodePacked(msg.sender, to, expiresAt, block.timestamp));
        delegations[hash] = DelegationRecord(msg.sender, to, expiresAt, false);
        agentDelegations[to].push(hash);

        emit DelegationCreated(hash, msg.sender, to, expiresAt);
    }

    function revokeDelegation(bytes32 delegationHash) external {
        require(delegations[delegationHash].from == msg.sender, "Not delegator");
        delegations[delegationHash].revoked = true;
        emit DelegationRevoked(delegationHash);
    }

    function isDelegated(address agent) external view returns (bool) {
        bytes32[] memory hashes = agentDelegations[agent];
        for (uint i = 0; i < hashes.length; i++) {
            DelegationRecord memory d = delegations[hashes[i]];
            if (!d.revoked && d.expiresAt > block.timestamp) {
                return true;
            }
        }
        return false;
    }

    function submitApproval(bytes32 resourceHash) external {
        require(registeredAgents[msg.sender], "Not registered agent");
        require(!approvals[resourceHash][msg.sender], "Already approved");

        approvals[resourceHash][msg.sender] = true;
        approvalCounts[resourceHash]++;

        emit ApprovalSubmitted(resourceHash, msg.sender);
    }

    function getApprovalCount(bytes32 resourceHash) external view returns (uint256) {
        return approvalCounts[resourceHash];
    }

    function isRegistered(address agent) external view returns (bool) {
        return registeredAgents[agent];
    }
}
