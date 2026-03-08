#!/bin/bash
# Keepalive wrapper for minebean agent loop
# Auto-restarts on crash with a 10s cooldown

cd /Users/louislbd/minebean-bot

while true; do
  echo "[$(date -u +%FT%TZ)] Starting agent loop..."
  npm run agent
  EXIT_CODE=$?
  echo "[$(date -u +%FT%TZ)] Agent exited with code $EXIT_CODE. Restarting in 10s..."
  sleep 10
done
