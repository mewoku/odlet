# ODLET

**A pixel-art reasoning game.** Walk a map of voxel monsters you beat with puzzles, play one Daily a day, raid weekly
bosses and collect little voxel figures. Android / Solana Seeker and the browser.

**Play:** [odlet.xyz](https://odlet.xyz) · **Status:** [docs/STATE.md](docs/STATE.md) · **Design:** [docs/PLAN_V2.md](docs/PLAN_V2.md), [docs/PLAN_V3.md](docs/PLAN_V3.md), [brand.md](brand.md)

<p>
  <img src="docs/media/map.png" width="200" alt="Adventure map, Grove world">
  <img src="docs/media/daily.png" width="200" alt="Daily screen playing a Shadow puzzle">
  <img src="docs/media/shop.png" width="200" alt="Figure shop">
  <img src="docs/media/bosses.png" width="200" alt="Boss raids">
</p>

## The game

| Tab | What you do |
|---|---|
| **PLAY** | Five worlds (Lab, Prism, Ember, Grove, Frost) of 12 levels each. Every level is an arcade mode: battles decided by puzzle cards (the first big card of each fight is a CHECKMATE from a real game), a Balatro-style rune hand, ice dash and a beat crawl. A boss closes each world. |
| **DAILY** | One run a day, the same for everyone: Pattern, Shadow, Link. Rated, with a streak and a shareable result. |
| **BOSSES** | Three weekly raids of chained trials against the clock. |
| **SHOP** | Six figures a day, bought with shards. Swipe through them on their own scenery. |
| **ME** | Avatar, collection, rating, friends and leaderboards when online, settings. |

The server replays every submitted answer and never trusts a "solved" flag. Shards, rating and ownership are
server-authoritative; the game plays offline and syncs when it can.

## Figures

Every figure is a little voxel person in a 3×3, 4×4 or 5×5 tier, twice as tall, with a 15-colour palette
(`RF1` encoding, [PLAN_V2 §5](docs/PLAN_V2.md)). They come from two places:

- **Generated**: `FigureGenerator` rolls skin, outfit, hair, headwear, eyes and accessories from a seed.
- **Forged**: parts drawn in MagicaVoxel and checked against rules taken from the generated figures (same silhouette,
  fixed cells per slot, the generator's face positions, mirror symmetry, palette roles). Five themed sets and six
  hand-picked Legendaries. See [tools/figure-forge](tools/figure-forge/README.md) and
  [docs/CHARACTER_FORGE.md](docs/CHARACTER_FORGE.md).

<img src="docs/media/figures.png" width="640" alt="Generated figures (top) and forged figures (bottom)">

## Repository

| Path | What |
|---|---|
| `client/` | Unity 6000.6.5f1 game (UI Toolkit, pixelated 3D voxel renderer). Code in `Assets/Ronriku/Scripts/{Domain,Application,Infrastructure,Presentation,Composition}` |
| `packages/core` | `@ronriku/core`: bit-for-bit TypeScript port of the C# domain, checked against fixtures exported from C# |
| `backend/` | Supabase: migrations, RPCs, the `wallet-link` edge function, the content publisher, vitest and pgTAP tests |
| `web/` | Next.js 15 site: the WebGL game at `/play`, web Daily, market, ranks, friends, devnet SOL raid entry, Daily Blink |
| `programs/odlet-challenge` | Native Rust Solana program behind the Daily challenge Blink |
| `tools/figure-forge` | Validates MagicaVoxel parts and generates the forged-figure catalogue |
| `tools/mate-puzzles` | Mines, verifies and generates the CHECKMATE puzzle bank |
| `deploy/` | Docker self-hosting; `deploy/prod` is the live stack |
| `store/`, `marketing/` | Store listings and release checklist; Remotion video |

The domain (`Domain/`) is Unity-free deterministic C#. Any change to puzzle, figure, level, shop or boss logic is mirrored
in `packages/core` and the fixtures are regenerated. Product name ODLET, formerly RONRIKU: code identifiers keep the old
name.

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

Live status: the site runs the 29 November build (this source), including the Blink. The marketplace and SOL raid entry stay closed there ("coming soon").

## Fresh clone

Requirements: Unity **6000.6.5f1** with Android + WebGL modules, Node 24, pnpm 9, Docker Desktop.

```bash
pnpm install
pnpm build:core                      # web and backend consume @ronriku/core from dist/
```

Backend (local Supabase):

```bash
cd backend
npx supabase start
npx supabase db reset
pnpm publish:content                 # answer keys, shop shelf, bosses; required after every reset
```

Website:

```bash
cp web/.env.example web/.env.local   # fill from `npx supabase status -o env` (in backend/)
pnpm --filter web build && pnpm --filter web start    # http://localhost:3000, game at /play
```

Unity: open `client/`, then in the **RONRIKU** menu:

1. **Setup Fonts** (once).
2. **Build WebGL (Website)**, writes `web/public/unity/` (git-ignored).
3. **Build Android (Release)**, writes `Builds/Android/ODLET.apk`. Set `RONRIKU_KEYSTORE`, `RONRIKU_KEYSTORE_PASS`,
   `RONRIKU_KEY_ALIAS` and `RONRIKU_KEY_PASS` for a store-signed build; otherwise it is debug-signed.

On a phone, `adb reverse tcp:54321 tcp:54321` lets the APK reach the local backend.

## Tests

```bash
pnpm test:core                                       # fixture tests against the C# exports
(cd backend && pnpm test && npx supabase test db)    # integration + pgTAP (needs the local backend)
pnpm --filter web test                               # web unit tests
node tools/figure-forge/forge.mjs --check            # figure parts follow the rules, catalogue up to date
```

Unity: `unity command run_tests --mode EditMode` with the editor open, or `scripts/unity-test.ps1`. PlayMode categories
`Uncategorized`, `Online` (needs the local backend) and `Capture` (writes `docs/evidence/`).

## Deploy

- Live stack (shared server, one gateway port behind host nginx and Cloudflare): [deploy/prod/README.md](deploy/prod/README.md).
- Self-hosting with Docker (Next.js + Caddy + Supabase on one origin, local or a VPS): [deploy/README.md](deploy/README.md).

SOL payments (raid entry on devnet) go to `NEXT_PUBLIC_PAYMENT_RECIPIENT`. Each payment is one transaction the server
prepares and partially signs; the buyer's wallet signs, pays the fee and sends it. Figures are game items, not NFTs: every
rarity, Legendary included, is bought with shards.

## License

Code: MIT (see [LICENSE](LICENSE)). Fonts: SIL OFL 1.1. Third-party notices: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
