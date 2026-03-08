# minebean-bot

**Autonomous AI agent for 24/7 mining on [MineBean](https://minebean.com) — Base Mainnet.**

---

## 🚀 Overview

minebean-bot is an autonomous on-chain agent that mines ETH and BEAN rewards on the MineBean protocol continuously, without human intervention.

Main features include:
- Real-time grid monitoring via SSE (Server-Sent Events)
- EV-positive block selection strategy (least-crowded blocks)
- Automatic ETH and BEAN reward claiming
- BEAN auto-staking for compound yield
- Claude AI integration for adaptive decision-making
- OpenClaw-compatible `SKILL.md` skill spec

---

## 🛠️ Technologies

- **Runtime:** Node.js, TypeScript
- **Blockchain:** ethers.js v6, Base Mainnet (Chain ID 8453)
- **AI:** Anthropic Claude API (claude-haiku)
- **Protocol:** MineBean GridMining, AutoMiner, Staking contracts
- **Real-time:** SSE stream (`/api/events/rounds`)

---

## 📦 Project Structure

```bash
.
├── openclaw-skill/
│   └── minebean.ts
├── src/
│   ├── agent.ts          # Main loop — SSE listener, round logic
│   ├── contracts.ts      # ABI definitions + contract instances
│   ├── strategy.ts       # EV calculation, block picking
│   ├── claims.ts         # claimETH, claimBEAN, stake, compound
│   └── types.ts          # TypeScript interfaces for API responses
├── .env.example
├── .gitignore
├── README.md
└── package.json
