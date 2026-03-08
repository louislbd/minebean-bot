// src/minebean.ts
import { publicClient, walletClient, minerAddress } from "./client.js";
import {
  GRID_MINING_ADDRESS,
  BEAN_TOKEN_ADDRESS,
  AUTOMINER_ADDRESS,
} from "./config.js";
import { erc20Abi, gridMiningAbi, autominerAbi } from "./abis.js";
import { parseEther, formatEther } from "viem";

const API = "https://api.minebean.com";

// ─── Types ───────────────────────────────────────────────────────────────────

export type AutoMinerState = {
  active: boolean;
  strategyId: number;
  numRounds: number;
  numBlocks: number;
  blockMask: number;
  deposit: string;        // formatted ETH
  flatFee: string;        // formatted ETH
  percentageFee: string;
  roundsExecuted: number;
  roundsRemaining: number;
  costPerRound: string;   // formatted ETH
  refundable: string;     // formatted ETH
  percentComplete: number;
};

export type MinerStatus = {
  address: `0x${string}`;
  currentRoundId: number;
  roundInfo: {
    startTime: number;
    endTime: number;
    totalDeployedFormatted: string;
    timeRemaining: number;
    isActive: boolean;
    beanpotPoolFormatted: string;
  };
  rewards: {
    pendingETHFormatted: string;
    pendingBEAN: {
      unroastedFormatted: string;
      roastedFormatted: string;
      netFormatted: string;
    };
  };
  beanBalance: string;    // formatted BEAN
  autominer: AutoMinerState | null;
};

export type PnLSnapshot = {
  timestamp: number;
  roundId: number;
  pendingETH: string;
  pendingBEANNet: string;
  beanPriceNative: string;   // BEAN in ETH
  totalValueETH: string;     // pendingETH + pendingBEAN * price
};

// ─── API helpers ─────────────────────────────────────────────────────────────

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`);
  if (!res.ok) throw new Error(`API ${path} → ${res.status}`);
  return res.json() as Promise<T>;
}

// ─── Read functions ───────────────────────────────────────────────────────────

export async function getMinerStatus(): Promise<MinerStatus> {
  const [roundRaw, rewardsRaw, priceRaw, autominerRaw, beanBal] =
    await Promise.all([
      apiGet<any>(`/api/round/current?user=${minerAddress}`),
      apiGet<any>(`/api/user/${minerAddress}/rewards`),
      apiGet<any>("/api/price"),
      apiGet<any>(`/api/automine/${minerAddress}`),
      publicClient.readContract({
        address: BEAN_TOKEN_ADDRESS,
        abi: erc20Abi as any,
        functionName: "balanceOf",
        args: [minerAddress],
      } as any),
    ]);

  // API nests config under autominerRaw.config
  const cfg = autominerRaw?.config;
  const autominer: AutoMinerState | null = cfg?.active
    ? {
        active: cfg.active,
        strategyId: cfg.strategyId,
        numRounds: cfg.numRounds,
        numBlocks: cfg.numBlocks,
        blockMask: cfg.selectedBlockMask ?? 0,
        deposit: cfg.depositAmountFormatted ?? "0",
        flatFee: cfg.executorFlatFeeFormatted ?? "0",
        percentageFee: cfg.executorFeeBps?.toString() ?? "0",
        roundsExecuted: cfg.roundsExecuted,
        roundsRemaining: autominerRaw.roundsRemaining,
        costPerRound: autominerRaw.costPerRoundFormatted ?? "0",
        refundable: autominerRaw.totalRefundableFormatted ?? "0",
        percentComplete: cfg.numRounds > 0
          ? Math.round((cfg.roundsExecuted / cfg.numRounds) * 100)
          : 0,
      }
    : null;

  return {
    address: minerAddress,
    currentRoundId: Number(roundRaw.roundId),
    roundInfo: {
      startTime: roundRaw.startTime,
      endTime: roundRaw.endTime,
      totalDeployedFormatted: roundRaw.totalDeployedFormatted,
      timeRemaining: roundRaw.timeRemaining ?? 0,
      isActive: !roundRaw.settled,
      beanpotPoolFormatted: roundRaw.beanpotPoolFormatted,
    },
    rewards: {
      pendingETHFormatted: rewardsRaw.pendingETHFormatted,
      pendingBEAN: {
        unroastedFormatted: rewardsRaw.pendingBEAN?.unroastedFormatted ?? "0",
        roastedFormatted: rewardsRaw.pendingBEAN?.roastedFormatted ?? "0",
        netFormatted: rewardsRaw.pendingBEAN?.netFormatted ?? "0",
      },
    },
    beanBalance: formatEther(beanBal as bigint),
    autominer,
  };
}

export async function getPnLSnapshot(): Promise<PnLSnapshot> {
  const [rewardsRaw, priceRaw, roundRaw] = await Promise.all([
    apiGet<any>(`/api/user/${minerAddress}/rewards`),
    apiGet<any>("/api/price"),
    apiGet<any>("/api/round/current"),
  ]);

  const pendingETH = parseFloat(rewardsRaw.pendingETHFormatted ?? "0");
  const pendingBEANNet = parseFloat(rewardsRaw.pendingBEAN?.netFormatted ?? "0");
  const beanPriceNative = parseFloat(priceRaw.bean?.priceNative ?? "0");
  const totalValueETH = pendingETH + pendingBEANNet * beanPriceNative;

  return {
    timestamp: Date.now(),
    roundId: Number(roundRaw.roundId),
    pendingETH: pendingETH.toFixed(6),
    pendingBEANNet: pendingBEANNet.toFixed(4),
    beanPriceNative: beanPriceNative.toFixed(8),
    totalValueETH: totalValueETH.toFixed(6),
  };
}

// ─── Write functions ──────────────────────────────────────────────────────────

export type AutoMinerConfig = {
  strategyId: number;      // 0=random, 1=all, 2=select
  numRounds: bigint;
  numBlocks: number;       // for strategy 0 only
  blockMask: number;       // for strategy 2 only
  totalBudgetEth: string;
};

export async function setAutoMinerConfig(config: AutoMinerConfig) {
  const { strategyId, numRounds, numBlocks, blockMask, totalBudgetEth } = config;
  const value = parseEther(totalBudgetEth);

  const hash = await walletClient.writeContract({
    address: AUTOMINER_ADDRESS,
    abi: autominerAbi as any,
    functionName: "setConfig",
    args: [strategyId, numRounds, numBlocks, blockMask],
    value,
  } as any);

  console.log("setConfig tx:", hash);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  console.log("setConfig status:", receipt.status);
  return receipt;
}

export async function stopAutoMiner() {
  const hash = await walletClient.writeContract({
    address: AUTOMINER_ADDRESS,
    abi: autominerAbi as any,
    functionName: "stop",
    args: [],
  } as any);

  console.log("stop tx:", hash);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  console.log("stop status:", receipt.status);
  return receipt;
}

export async function claimETH() {
  const hash = await walletClient.writeContract({
    address: GRID_MINING_ADDRESS,
    abi: gridMiningAbi as any,
    functionName: "claimETH",
    args: [],
  } as any);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  console.log("claimETH status:", receipt.status);
  return receipt;
}

export async function claimBEAN() {
  const hash = await walletClient.writeContract({
    address: GRID_MINING_ADDRESS,
    abi: gridMiningAbi as any,
    functionName: "claimBEAN",
    args: [],
  } as any);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  console.log("claimBEAN status:", receipt.status);
  return receipt;
}
