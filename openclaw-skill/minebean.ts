// openclaw-skill/minebean.ts
import "dotenv/config";
import {
  getMinerStatus,
  getPnLSnapshot,
  setAutoMinerConfig,
  stopAutoMiner,
  claimETH,
  claimBEAN,
} from "../src/minebean.js";

/**
 * Get current miner status and PnL
 */
export async function status() {
  const [s, pnl] = await Promise.all([getMinerStatus(), getPnLSnapshot()]);
  return {
    round: s.currentRoundId,
    autominer: s.autominer?.active
      ? `active, ${s.autominer.roundsRemaining} rounds left`
      : "inactive",
    pendingETH: s.rewards.pendingETHFormatted,
    pendingBEAN: s.rewards.pendingBEAN.netFormatted,
    totalValueETH: pnl.totalValueETH,
    beanpot: s.roundInfo.beanpotPoolFormatted,
    beanPriceETH: pnl.beanPriceNative,
  };
}

/**
 * Start AutoMiner
 * @param budgetEth - total ETH to spend (e.g. "0.01")
 * @param rounds - number of rounds (e.g. 50)
 */
export async function start(budgetEth = "0.004", rounds = 50) {
  await setAutoMinerConfig({
    strategyId: 1,
    numRounds: BigInt(rounds),
    numBlocks: 0,
    blockMask: 0,
    totalBudgetEth: budgetEth,
  });
  return `AutoMiner started: ${rounds} rounds, ${budgetEth} ETH budget`;
}

/**
 * Stop AutoMiner and refund remaining deposit
 */
export async function stop() {
  await stopAutoMiner();
  return "AutoMiner stopped and remaining deposit refunded.";
}

/**
 * Claim pending ETH rewards
 */
export async function claim_eth() {
  await claimETH();
  return "ETH claimed.";
}

/**
 * Claim pending BEAN rewards
 */
export async function claim_bean() {
  await claimBEAN();
  return "BEAN claimed.";
}

/**
 * Get PnL snapshot
 */
export async function pnl() {
  return getPnLSnapshot();
}
