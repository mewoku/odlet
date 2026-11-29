# odlet-challenge

A small native Solana program (Rust, no framework). A wallet accepts an Odlet Daily challenge and the
program creates its record for that day.

**Program ID (reserved for devnet, not deployed yet):** `8Zw8GwoPRrBr9FHLhptTAHriKFG6H3EE3Tbr2GfdL24d`

## Instruction

| Part | Bytes |
|---|---|
| tag (`0` = accept) | 1 |
| day (u32 LE) | 4 |
| score (u32 LE) | 4 |
| handle length | 1 |
| handle, `[A-Za-z0-9_]` | 0–20 |

Accounts: player (signer, writable), record PDA `["challenge", player, day]` (writable), system program.

## Record (70 bytes)

`version u8 · player 32 · day u32 · score u32 · handle length u8 · handle 20 · accepted_at i64`

## Rules and limits

- One record per wallet per day (`custom error 0` on a second try).
- Day 0 and days that have not started are refused (`custom error 1`), with one day of clock slack.
- `handle` and `score` are what the challenge card showed. The signer writes them and the program does
  **not** verify them. The server leaderboard is the source of truth.
- The player pays the rent deposit (about 0.001 devnet SOL) and the fee. There is no close instruction.

## Build and test

```bash
cargo test
cargo build-sbf
```

`Cargo.lock` pins `blake3` 1.5.5 so the Solana 2.1.0 platform tools can build it.

End to end against a local validator (from the repo root, validator in its own terminal):

```bash
solana-test-validator --reset --bpf-program 8Zw8GwoPRrBr9FHLhptTAHriKFG6H3EE3Tbr2GfdL24d programs/odlet-challenge/target/deploy/odlet_challenge.so
```

```bash
LOCAL_VALIDATOR_URL=http://127.0.0.1:8899 pnpm --filter web test
```

## Deploy

```bash
programs/odlet-challenge/deploy-devnet.sh
```

The program and deployer keypairs live in `~/.config/solana/` and are never committed.
