// src/abis.ts
export const erc20Abi = [
  {
    type: "function",
    stateMutability: "view",
    name: "balanceOf",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
];

export const gridMiningAbi = [
  {
    type: "function",
    stateMutability: "view",
    name: "currentRoundId",
    inputs: [],
    outputs: [{ name: "", type: "uint64" }],
  },
  {
    type: "function",
    stateMutability: "view",
    name: "getCurrentRoundInfo",
    inputs: [],
    outputs: [
      { name: "roundId", type: "uint64" },
      { name: "startTime", type: "uint64" },
      { name: "endTime", type: "uint64" },
      { name: "totalDeployed", type: "uint256" },
      { name: "timeRemaining", type: "uint64" },
      { name: "isActive", type: "bool" },
    ],
  },
  {
    type: "function",
    stateMutability: "view",
    name: "getTotalPendingRewards",
    inputs: [{ name: "user", type: "address" }],
    outputs: [
      { name: "pendingEth", type: "uint256" },
      { name: "unroastedBean", type: "uint256" },
      { name: "roastedBean", type: "uint256" },
      { name: "lastClaimedRound", type: "uint64" },
    ],
  },
  {
    type: "function",
    stateMutability: "view",
    name: "getPendingBEAN",
    inputs: [{ name: "user", type: "address" }],
    outputs: [
      { name: "gross", type: "uint256" },
      { name: "fee", type: "uint256" },
      { name: "net", type: "uint256" },
    ],
  },
  {
    type: "function",
    stateMutability: "view",
    name: "beanpotPool",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    stateMutability: "nonpayable",
    name: "claimETH",
    inputs: [],
    outputs: [],
  },
  {
    type: "function",
    stateMutability: "nonpayable",
    name: "claimBEAN",
    inputs: [],
    outputs: [],
  },
];

export const autominerAbi = [
  {
    type: "function",
    stateMutability: "nonpayable",
    name: "setConfig",
    inputs: [
      { name: "strategyId", type: "uint8" },
      { name: "numRounds", type: "uint256" },
      { name: "numBlocks", type: "uint8" },
      { name: "blockMask", type: "uint32" },
    ],
    outputs: [],
  },
  {
    type: "function",
    stateMutability: "nonpayable",
    name: "stop",
    inputs: [],
    outputs: [],
  },
  {
    type: "function",
    stateMutability: "view",
    name: "getUserState",
    inputs: [{ name: "user", type: "address" }],
    outputs: [
      { name: "strategyId", type: "uint8" },
      { name: "numRounds", type: "uint256" },
      { name: "numBlocks", type: "uint8" },
      { name: "blockMask", type: "uint32" },
      { name: "deposit", type: "uint256" },
      { name: "flatFee", type: "uint256" },
      { name: "percentageFee", type: "uint256" },
      { name: "active", type: "bool" },
      { name: "roundsExecuted", type: "uint256" },
      { name: "roundsRemaining", type: "uint256" },
      { name: "costPerRound", type: "uint256" },
      { name: "refundable", type: "uint256" },
    ],
  },
  {
    type: "function",
    stateMutability: "view",
    name: "getConfigProgress",
    inputs: [{ name: "user", type: "address" }],
    outputs: [
      { name: "active", type: "bool" },
      { name: "numRounds", type: "uint256" },
      { name: "roundsExecuted", type: "uint256" },
      { name: "roundsRemaining", type: "uint256" },
      { name: "percentComplete", type: "uint8" },
    ],
  },
];
