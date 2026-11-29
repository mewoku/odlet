# ODLET

**Odlet** ([odlet.xyz](https://odlet.xyz)) is a pixel-art reasoning game for Android / Solana Seeker and the browser. Walk an adventure map of voxel monsters you defeat with puzzles, play the three-trial DAILY (Pattern → Shadow → Link), raid weekly bosses, and collect MagicaVoxel-style voxel figures bought with in-game shards.

- **Client**: Unity 6000.6 (Android + WebGL), UI Toolkit, pixelated 3D voxel renderer, offline-first.
- **Backend**: Supabase (Postgres + RLS + RPCs); the server replays submitted answers instead of trusting "solved" flags.
- **Core**: `packages/core`, a bit-for-bit TypeScript port of the C# domain (puzzles, figures, levels, shop, bosses).
- **Website**: `web/`, Next.js site with the WebGL game, marketplace, leaderboards, friends, devnet SOL raid entry and a Daily challenge Blink.

Status, verification and open items: [docs/STATE.md](docs/STATE.md). Architecture and contracts: [docs/PLAN_V2.md](docs/PLAN_V2.md). Risks: [docs/RISKS.md](docs/RISKS.md).

## Dev3pack Global Hackathon (27–29 November 2026)

Odlet is an existing project. This section separates what was built before the hackathon from what was built during it.

**Before** (up to commit `bdf1175`, 2 November 2026; also entered in Colosseum's Crypto World's Fair): the Unity game, the Supabase backend, the TypeScript core, the website, wallet linking and the devnet SOL payment flow.

**During:** a Daily challenge as a Solana Action (Blink).

- `GET/POST /api/actions/daily` and `/actions.json` ([Solana Actions](https://solana.com/docs/advanced/actions)).
- `/challenge`: our own page that renders the card, connects a wallet and signs.
- "Challenge with a Blink" on the Daily result at `/daily/play`.
- A small native Rust program, [`programs/odlet-challenge`](programs/odlet-challenge/README.md). Accepting creates the player's record for that day (one per wallet per day). The player pays the fee and about 0.001 SOL rent on **devnet**; the server holds no keys.
- **Program ID (reserved for devnet):** `8Zw8GwoPRrBr9FHLhptTAHriKFG6H3EE3Tbr2GfdL24d`. Not deployed yet: the deployer wallet needs devnet SOL. The program is tested with `cargo test` and against a local validator.
- The score on the card is read from the server leaderboard, never from the link. The on-chain copy is written by the signer and not verified.
- Code: `programs/odlet-challenge/`, `web/src/lib/actions.ts`, `web/src/lib/solana/challengeProgram.ts`, `web/src/lib/server/challengeTx.ts`, `web/src/app/api/actions/`, `web/src/app/actions.json/`, `web/src/app/challenge/`, `web/src/components/challenge/`. Tests: `cargo test` in the program, `web/src/lib/actions.test.ts`, `web/src/lib/challengeProgram.local.test.ts` (local validator).

Try it: <https://odlet.io/challenge> (wallet on devnet). The live site currently runs an earlier version of the Blink that signs a devnet memo; the program-backed version in this source goes live once the program is deployed.

Live status: odlet.io runs the 29 October build plus the Blink. The marketplace and SOL raid entry are closed there ("coming soon"), and the 2 November removal of NFT minting is in this source but not yet deployed.

## Fresh clone

Requirements: Unity **6000.6.5f1** with Android + WebGL modules, Node 24, pnpm 9, Docker Desktop.

```bash
pnpm install
pnpm build:core                      # web consumes @ronriku/core from dist/

# Backend (local)
cd backend
npx supabase start
npx supabase db reset
pnpm publish:content                 # answer keys, shop shelf, bosses — required after every reset
cd ..

# Website
cp web/.env.example web/.env.local   # fill from `npx supabase status -o env` (in backend/)
pnpm --filter web create-mint-authority   # server mint authority (needs no SOL) + payment recipient into web/.env.local
```

Unity (open `client/`):

1. Menu **RONRIKU → Setup Fonts** (once; creates static pixel-font atlases).
2. **RONRIKU → Build WebGL (Website)** → `web/public/unity/` (git-ignored).
3. **RONRIKU → Build Android (Release)** → `Builds/Android/ODLET.apk`. Set `RONRIKU_KEYSTORE`, `RONRIKU_KEYSTORE_PASS`, `RONRIKU_KEY_ALIAS`, `RONRIKU_KEY_PASS` for a store-signed build; otherwise it is debug-signed.

```bash
pnpm --filter web build && pnpm --filter web start    # http://localhost:3000, game at /play
```

On a phone, `adb reverse tcp:54321 tcp:54321` lets the APK reach the local backend.

Self-hosting (Docker: Next.js + Caddy + Supabase on one origin, local or a VPS): [deploy/README.md](deploy/README.md).

SOL payments (raid entry on devnet) go to `NEXT_PUBLIC_PAYMENT_RECIPIENT`. Each payment is one transaction the server prepares and partially signs (payment + memo); the buyer's wallet signs, pays the fee, and sends it. Figures are game items, not NFTs: every rarity, Legendary included, is bought with shards.

## Tests

```bash
pnpm test:core                                 # 352 fixture tests vs C# exports
(cd backend && pnpm test && npx supabase test db)   # integration + pgTAP
pnpm --filter web test                         # web unit tests
```

Unity (editor open, via the Unity CLI): `unity command run_tests --mode EditMode`; PlayMode categories `Uncategorized`, `Online` (needs local backend) and `Capture` (writes `docs/evidence/`).

## License

Code: MIT (see [LICENSE](LICENSE)). Fonts: SIL OFL 1.1. Third-party notices: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
