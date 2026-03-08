// src/status.ts
import "dotenv/config";
import { getMinerStatus, getPnLSnapshot } from "./minebean.js";

(async () => {
  const [s, pnl] = await Promise.all([getMinerStatus(), getPnLSnapshot()]);
  console.log("Address:       ", s.address);
  console.log("Round:         ", s.currentRoundId);
  console.log("Beanpot:       ", s.roundInfo.beanpotPoolFormatted, "BEAN");
  console.log("Pending ETH:   ", s.rewards.pendingETHFormatted);
  console.log("Pending BEAN:  ", s.rewards.pendingBEAN.netFormatted);
  console.log("BEAN balance:  ", s.beanBalance);
  console.log("TotalValueETH: ", pnl.totalValueETH);
  console.log("AutoMiner:     ", s.autominer ?? "inactive");
})();
