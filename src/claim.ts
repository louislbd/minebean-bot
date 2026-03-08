// src/claim.ts
import "dotenv/config";
import { claimETH } from "./minebean.js";

(async () => {
  console.log("Claiming ETH rewards...");
  await claimETH();
  console.log("Done.");
})();
