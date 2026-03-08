import "dotenv/config";
import * as fs from "fs";
import { setAutoMinerConfig } from "./minebean.js";
import { getMinerStatus } from "./minebean.js";

const PENDING_CONFIG_FILE = "./pending-config.json";
const BUDGET = "0.02";
const ROUNDS = 100;

(async () => {
  const status = await getMinerStatus();

  if (status.autominer?.active) {
    // Cycle in progress — queue the config for next natural cycle end
    const pending = { totalBudgetEth: BUDGET, numRounds: ROUNDS };
    fs.writeFileSync(PENDING_CONFIG_FILE, JSON.stringify(pending, null, 2));
    console.log(
      `AutoMiner is active (${status.autominer.roundsRemaining} rounds left). ` +
      `Config queued for next cycle end: ${BUDGET} ETH / ${ROUNDS} rounds.`
    );
  } else {
    // No active cycle —> start immediately
    await setAutoMinerConfig({
      strategyId: 1,
      numRounds: BigInt(ROUNDS),
      numBlocks: 0,
      blockMask: 0,
      totalBudgetEth: BUDGET,
    });
    console.log(`AutoMiner started: ${BUDGET} ETH / ${ROUNDS} rounds.`);
  }
})();
