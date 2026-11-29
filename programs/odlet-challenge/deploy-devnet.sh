#!/usr/bin/env bash
# Deploys (or upgrades) odlet-challenge on Solana devnet. Needs about 1 devnet SOL in the deployer
# wallet: roughly 0.45 stays as program rent, the rest covers the temporary upload buffer.
set -euo pipefail
cd "$(dirname "$0")"

PROGRAM_KEY="${ODLET_PROGRAM_KEYPAIR:-$HOME/.config/solana/odlet-challenge-program.json}"
DEPLOYER_KEY="${ODLET_DEPLOYER_KEYPAIR:-$HOME/.config/solana/odlet-devnet-deployer.json}"
EXPECTED_ID="8Zw8GwoPRrBr9FHLhptTAHriKFG6H3EE3Tbr2GfdL24d"

[ "$(solana-keygen pubkey "$PROGRAM_KEY")" = "$EXPECTED_ID" ] || { echo "Program keypair does not match $EXPECTED_ID"; exit 1; }
DEPLOYER="$(solana-keygen pubkey "$DEPLOYER_KEY")"
echo "Deployer $DEPLOYER: $(solana balance -u devnet "$DEPLOYER")"
echo "If that is under 1 SOL, fund it at https://faucet.solana.com (devnet), then run this again."

[ -f target/deploy/odlet_challenge.so ] || cargo build-sbf
solana program deploy target/deploy/odlet_challenge.so -u devnet -k "$DEPLOYER_KEY" --program-id "$PROGRAM_KEY"
solana program show -u devnet "$EXPECTED_ID"
