// src/client.ts
import { createPublicClient, createWalletClient, http } from "viem";
import { base } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";
import { BASE_RPC_URL, PRIVATE_KEY } from "./config.js";

if (!BASE_RPC_URL) throw new Error("BASE_RPC_URL missing in .env");
if (!PRIVATE_KEY) throw new Error("PRIVATE_KEY missing in .env");

const account = privateKeyToAccount(PRIVATE_KEY as `0x${string}`);

export const publicClient = createPublicClient({
  chain: base,
  transport: http(BASE_RPC_URL),
});

export const walletClient = createWalletClient({
  account,
  chain: base,
  transport: http(BASE_RPC_URL),
});

export const minerAddress = account.address;
