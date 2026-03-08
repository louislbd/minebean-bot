// src/agent-loop.ts
import "dotenv/config";
import * as fs from "fs";

import {
  getMinerStatus,
  getPnLSnapshot,
  stopAutoMiner,
  claimETH,
  claimBEAN,
  setAutoMinerConfig,
} from "./minebean.js";
import { formatEther } from "viem";
import { publicClient, minerAddress } from "./client.js";

// ─── Config ───────────────────────────────────────────────────────────────────

const POLL_INTERVAL_MS = 90_000;
const LOG_FILE = "./pnl-log.jsonl";
const LOCK_FILE = "./agent.lock";
const PENDING_CONFIG_FILE = "./pending-config.json";

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

// Win detection thresholds
const BIG_ETH_WIN_THRESHOLD = 0.002;
const BEANPOT_WIN_THRESHOLD = 5.0;

const MAX_DRAWDOWN_ETH = 0.01;
const CLAIM_ETH_THRESHOLD_ETH = 0.005;
const CLAIM_BEAN_THRESHOLD = 2.0;
const RESTART_ROUNDS = 100n;
const RESTART_BUDGET_ETH = "0.02";

// Missed round alert: warn if executor skipped this many rounds in a row
const MISSED_ROUND_ALERT_THRESHOLD = 3;

// ─── State ───────────────────────────────────────────────────────────────────

let baselineETH = 0;
let baselineBEAN = 0;
let roundCount = 0;
let stopped = false;
let initialized = false;
let prevPendingETH = 0;
let prevPendingBEAN = 0;
let lastRoundsExecuted = -1;
let lastSeenRoundId = -1;
let missedRoundStreak = 0;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function log(msg: string) {
  const line = `[${new Date().toISOString()}] ${msg}`;
  console.log(line);
  fs.appendFileSync(LOG_FILE, line + "\n");
}

async function sendTelegram(text: string) {
  try {
    const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text, parse_mode: "HTML" }),
    });
    log(`Telegram alert sent: ${text.slice(0, 80)}`);
  } catch (err) {
    log(`Failed to send Telegram alert: ${(err as Error).message}`);
  }
}

function logPnL(snap: Awaited<ReturnType<typeof getPnLSnapshot>>) {
  fs.appendFileSync(LOG_FILE, JSON.stringify({ ...snap, roundCount }) + "\n");
}

function computeDrawdown(snap: Awaited<ReturnType<typeof getPnLSnapshot>>): number {
  const totalNow = parseFloat(snap.totalValueETH);
  const baseline = baselineETH + baselineBEAN * parseFloat(snap.beanPriceNative);
  return baseline - totalNow;
}

// ─── Pending config ───────────────────────────────────────────────────────────

type PendingConfig = { totalBudgetEth: string; numRounds: number };

function readPendingConfig(): PendingConfig | null {
  try {
    if (fs.existsSync(PENDING_CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(PENDING_CONFIG_FILE, "utf8"));
    }
  } catch {}
  return null;
}

function clearPendingConfig() {
  try { fs.unlinkSync(PENDING_CONFIG_FILE); } catch {}
}

// ─── Missed round detection ───────────────────────────────────────────────────

function checkMissedRounds(roundsExecuted: number, currentRoundId: number): number {
  if (lastRoundsExecuted === -1 || lastSeenRoundId === -1) return 0;

  const roundsElapsed = currentRoundId - lastSeenRoundId;
  const roundsGained = roundsExecuted - lastRoundsExecuted;

  // If the chain advanced but we didn't execute, that's a miss
  if (roundsElapsed > 0 && roundsGained === 0) {
    return roundsElapsed;
  }
  return 0;
}

// ─── Main tick ────────────────────────────────────────────────────────────────

async function tick() {
  if (stopped) return;

  const walletBalance = await publicClient.getBalance({ address: minerAddress });
  const balanceEth = parseFloat(formatEther(walletBalance));
  log(`Wallet balance: ${balanceEth.toFixed(6)} ETH`);

  if (balanceEth < 0.005) {
    log(`ALERT: Wallet balance too low (${balanceEth.toFixed(6)} ETH). Pausing until funded.`);
    await sendTelegram(`⚠️ <b>Low Wallet Balance</b>\nOnly ${balanceEth.toFixed(6)} ETH remaining.\nMiner paused — please top up to resume.`);
    return;
  }

  roundCount++;
  log(`--- Tick #${roundCount} ---`);

  try {
    const [status, snap] = await Promise.all([
      getMinerStatus(),
      getPnLSnapshot(),
    ]);

    if (!initialized) {
      baselineETH = parseFloat(snap.pendingETH);
      baselineBEAN = parseFloat(snap.pendingBEANNet);
      prevPendingETH = baselineETH;
      prevPendingBEAN = baselineBEAN;
      initialized = true;
      log(`Baseline set → ETH: ${baselineETH}, BEAN: ${baselineBEAN}`);
    }

    logPnL(snap);

    const autominer = status.autominer;
    log(
      `Round ${status.currentRoundId} | ` +
      `PendingETH: ${snap.pendingETH} | ` +
      `BEAN net: ${snap.pendingBEANNet} | ` +
      `TotalValueETH: ${snap.totalValueETH} | ` +
      `Beanpot: ${status.roundInfo.beanpotPoolFormatted} BEAN | ` +
      `AutoMiner: ${autominer?.active ? `active (${autominer.roundsRemaining} rounds left, ${autominer.roundsExecuted} executed)` : "inactive"}`
    );

    // ── 1. Missed round detection ──────────────────────────────────────────
    if (autominer?.active) {
      const missed = checkMissedRounds(autominer.roundsExecuted, status.currentRoundId);
      if (missed > 0) {
        missedRoundStreak += missed;
        log(`WARN: Executor missed ~${missed} round(s). Streak: ${missedRoundStreak}`);
        if (missedRoundStreak >= MISSED_ROUND_ALERT_THRESHOLD) {
          await sendTelegram(
            `⚠️ <b>Missed Rounds Detected</b>\n` +
            `Executor skipped ~${missedRoundStreak} rounds in a row.\n` +
            `Last executed: round ${lastSeenRoundId} | Current: ${status.currentRoundId}\n` +
            `RoundsExecuted: ${autominer.roundsExecuted} (was ${lastRoundsExecuted})`
          );
          missedRoundStreak = 0; // reset after alerting
        }
      } else {
        missedRoundStreak = 0;
      }
      lastRoundsExecuted = autominer.roundsExecuted;
      lastSeenRoundId = status.currentRoundId;
    }

    // ── 2. Drawdown guard ──────────────────────────────────────────────────
    const drawdown = computeDrawdown(snap);
    if (drawdown > MAX_DRAWDOWN_ETH) {
      log(`ALERT: Drawdown ${drawdown.toFixed(6)} ETH > limit ${MAX_DRAWDOWN_ETH} ETH. Stopping AutoMiner.`);
      if (autominer?.active) await stopAutoMiner();
      await sendTelegram(
        `⚠️ <b>AutoMiner Stopped</b>\nDrawdown ${drawdown.toFixed(6)} ETH exceeded limit of ${MAX_DRAWDOWN_ETH} ETH.\nMiner halted. Please review.`
      );
      stopped = true;
      return;
    }

    // ── 3. Claim ETH ───────────────────────────────────────────────────────
    const pendingETH = parseFloat(snap.pendingETH);
    if (pendingETH >= CLAIM_ETH_THRESHOLD_ETH) {
      log(`Claiming ETH: ${snap.pendingETH}...`);
      await claimETH();
    }

    // ── 4. Claim BEAN ──────────────────────────────────────────────────────
    const pendingBEAN = parseFloat(snap.pendingBEANNet);
    if (pendingBEAN >= CLAIM_BEAN_THRESHOLD) {
      log(`Claiming BEAN: ${snap.pendingBEANNet}...`);
      await claimBEAN();
    }

    // ── 5. Win detection ──────────────────────────────────────────────────
    const curETH = parseFloat(snap.pendingETH);
    const curBEAN = parseFloat(snap.pendingBEANNet);
    const ethGain = curETH - prevPendingETH;
    const beanGain = curBEAN - prevPendingBEAN;

    if (ethGain >= BIG_ETH_WIN_THRESHOLD) {
      const msg = `⛏️ <b>Big ETH Win!</b>\n+${ethGain.toFixed(6)} ETH in one round\nPending: ${snap.pendingETH} ETH\nRound: ${status.currentRoundId}`;
      log(`BIG ETH WIN detected: +${ethGain.toFixed(6)} ETH`);
      await sendTelegram(msg);
    }

    if (beanGain >= BEANPOT_WIN_THRESHOLD) {
      const msg = `🫘 <b>Beanpot Jackpot!</b>\n+${beanGain.toFixed(2)} BEAN won!\nPending BEAN: ${snap.pendingBEANNet}\nRound: ${status.currentRoundId}`;
      log(`BEANPOT WIN detected: +${beanGain.toFixed(2)} BEAN`);
      await sendTelegram(msg);
    }

    prevPendingETH = curETH;
    prevPendingBEAN = curBEAN;

    // ── 6. Restart AutoMiner if exhausted (apply pending config if any) ────
    if (!autominer?.active) {
      const pending = readPendingConfig();
      const budget = pending?.totalBudgetEth ?? RESTART_BUDGET_ETH;
      const rounds = BigInt(pending?.numRounds ?? Number(RESTART_ROUNDS));

      if (pending) {
        log(`Applying pending config: budget=${budget} ETH, rounds=${rounds}`);
        clearPendingConfig();
        await sendTelegram(`🔄 <b>New config applied</b>\nBudget: ${budget} ETH | Rounds: ${rounds}`);
      }

      log(`AutoMiner inactive → restarting with ${budget} ETH / ${rounds} rounds...`);
      try {
        await setAutoMinerConfig({
          strategyId: 1,
          numRounds: rounds,
          numBlocks: 0,
          blockMask: 0,
          totalBudgetEth: budget,
        });
        log("AutoMiner restarted.");
        lastRoundsExecuted = 0;
      } catch (restartErr) {
        const msg = (restartErr as Error).message ?? "";
        if (msg.includes("ConfigAlreadyActive") || msg.includes("0x20e19f98")) {
          log("AutoMiner config already active on-chain — waiting for API to sync.");
        } else {
          throw restartErr;
        }
      }
    }
  } catch (err) {
    log(`ERROR: ${(err as Error).message}`);
  }
}

// ─── Lock file ────────────────────────────────────────────────────────────────

function acquireLock(): boolean {
  try {
    fs.writeFileSync(LOCK_FILE, String(process.pid), { flag: "wx" });
    return true;
  } catch {
    try {
      const existingPid = parseInt(fs.readFileSync(LOCK_FILE, "utf8").trim(), 10);
      process.kill(existingPid, 0);
      log(`LOCK: Another agent is already running (PID ${existingPid}). Exiting.`);
      return false;
    } catch {
      log(`LOCK: Stale lock detected. Taking over.`);
      fs.writeFileSync(LOCK_FILE, String(process.pid));
      return true;
    }
  }
}

function releaseLock() {
  try { fs.unlinkSync(LOCK_FILE); } catch {}
}

process.on("exit", releaseLock);
process.on("SIGINT", () => { releaseLock(); process.exit(0); });
process.on("SIGTERM", () => { releaseLock(); process.exit(0); });

// ─── Entry point ──────────────────────────────────────────────────────────────

if (!acquireLock()) process.exit(1);

log("Agent loop starting...");
tick();
setInterval(tick, POLL_INTERVAL_MS);
