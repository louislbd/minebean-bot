import "dotenv/config";
import { stopAutoMiner } from "./minebean.js";

(async () => {
  await stopAutoMiner();
})();
