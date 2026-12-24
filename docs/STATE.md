# ODLET — Current State

Product name: **ODLET** (Odlet in running text), formerly RONRIKU; site https://odlet.xyz (odlet.fun also owned). Code identifiers, the `Ronriku` Unity folders/namespaces and the `@ronriku/core` package keep the old name internally.

Updated: 2026-12-24 (see the dated blocks below; details in `docs/POLISH_PLAN.md`). Plan and contracts: `docs/PLAN_V2.md` (platform) and `docs/PLAN_V3.md` (arcade adventure, music).

## 2026-12-24: release branch (`release/2026-12-24`)

Plan and results: `docs/RELEASE_PLAN.md`.

- Brought in the unpushed 2026-11-03 commit (arcade rules in `@ronriku/core`, proof audit); its migration is now `20261224000011_arcade_audit`.
- Migration `20261224000012_market_gate`: the market is closed in the database too (`app_flags.market_open`, see `deploy/prod/README.md` to open it), and a blocked player can no longer read who blocked them.
- Arcade proofs carry a rules version (`B1:v2h0|`, `LevelModes.RulesVersion` = `ARCADE_RULES_VERSION`). Raise both when the same input would replay differently. Unversioned Battle/Boss proofs that do not replay are `unverifiable`: older builds drew cards from another pool.
- `deploy/prod`: per-IP limits of GoTrue and the site now work (`GOTRUE_RATE_LIMIT_HEADER`, `TRUSTED_PROXY`). `deploy/up.sh` refuses a public deploy on the Supabase CLI's default keys.
- Client: uploaded level time is capped at one hour, and a local proof is dropped when the server has more stars.
- Profile schema 3 (`serverUserId`, `serverUserFromPage`): progress of a signed-out or deleted website account is dropped, never uploaded to the next guest. The site needs a WebGL build from this branch for it.
- Production already ran migrations up to 010 on 2026-12-24 (it sells tier 6 figures). Store builds from before the forge compute another shelf, so 5 of 6 shop figures fail there with `UNKNOWN_ITEM` until new Android/iOS builds ship.

## 2026-11-03: arcade rules in `@ronriku/core`, proof audit (branch `odlet-polish`)

- `packages/core/src/arcade`: Battle, Rune Hand, Ice Dash, Beat Crawl, challenges, level configs and heat, checked against `fixtures/arcade.json` exported from C# (scripted runs on all 60 levels at every heat). No C# gameplay changed, so no `rulesVersion` bump. The chess engine stays in C#: a big card is judged by answer 1 = solved.
- `verifyArcadeProof` replays a proof to `verified`, `rejected` or `unverifiable` (legacy clears with no input). **Verified means consistent, not honest**: big-card "solved", Battle swings, Crawl beats, think times and heat are client-reported, so a careful forgery still passes. A Crawl with too few beats gets the flag `crawl_few_beats`.
- `backend/scripts/audit-arcade.ts` (`pnpm audit:arcade`, `--dry-run`) replays stored proofs into `arcade_audit` (migration 011). It never changes shards, stars or progress. It is not in cron.
- Tests: core 429, backend unit 4 (`pnpm test:unit`, stubbed DB). **Not run then:** the migration, `tests/arcade-audit.test.ts` and pgTAP, because this machine has no working Docker or Supabase CLI yet. Proof formats in the fixtures are copied from the screens; no proof from a real device has gone through the verifier yet.
- To ship: `supabase db push` (migration 011), run `pnpm audit:arcade --dry-run` first and read the rejection reasons, since a false rejection would point at a port bug.
- Machine: the old D: drive is now E:. `client/Library` points at `E:\unity-cache\RONRIKU\Library`. Use the editor in `C:\Program Files\Unity\Hub\Editor\6000.6.5f1-x86_64` through `UNITY_EDITOR`: the sibling `6000.6.5f1` that `scripts/unity-test.ps1` defaults to has no platform support. Android builds still need NDK and JDK paths (`ODLET_ANDROID_*`).
- EditMode 94/94 on that editor.

## 2026-11-29: Character Forge (branch `daily-blink`)

- Figures can now be forged from 38 hand-drawn MagicaVoxel parts that repaint the base 5×5×10 figure under rules taken from the generated figures (same silhouette, slot cells, face positions, symmetry, palette roles). They are RF1 figures stored as tier 6; no rig or new animation. Shop rules version 2 sells four forged characters a day from day 90. Details: `docs/CHARACTER_FORGE.md`.
- UI: shop is one stage (swipe moves the figure, scenery fades to the next one), scattered map nodes, Daily screen plays a Shadow puzzle on the game board, Boss Raids title and timer bigger without the subtitle.
- Tests: EditMode 98, PlayMode 8, core 357, web 144. Backend tests not run (no local Supabase images); migration 010 is untested against Postgres.

## 2026-11-02: NFT minting removed (branch `odlet-polish`)

- Figures are game items only. Legendary costs **5000 shards** (`Economy.FigurePrice`, mirrored in `@ronriku/core`); the shop no longer has a SOL-only path. Migration `20261102000009_legendary_shards` reprices already-published shelves.
- Web: removed Metaplex Core minting (Legendary-for-SOL, "Mint to wallet", `/api/figures/[id]/metadata`, `devnet-dry-run`, `@metaplex-foundation/*`). The player market is shards-only (SOL listings required a minted figure).
- Solana stays: wallet linking and devnet SOL raid entry (`/api/purchase/sol`, item `boss-entry` only). The env var keeps the name `MINT_AUTHORITY_SECRET_KEY`; it now only co-signs payment memos.
- Tests: core 352, web 124 (mint tests removed), web build OK. Unity EditMode tests not run (no editor license on this Windows account).
- To ship: `supabase db push` (migration 009), rebuild the web image, and redeploy the publisher so new shelves get shard prices.

## 2026-10-29 (branch `odlet-polish`)

| Area | Status |
|---|---|
| Web Daily | `/daily/play` plays instantly in DOM/SVG over `@ronriku/core` with the game's rules and banks to the server (`submit_daily`, replayed answers). Verified in Chrome against a local Supabase |
| One account | The site session is handed to the WebGL game (`unityBridge.ts` -> `OdletHost.jslib` -> `SupabaseClient`), so web Daily and game share rating and streak |
| Transitions | `PixelWipe` between tabs and screens, `Swirl` backgrounds, trial deal-in / solve / miss juice, `FrameGovernor` (half frame rate when idle) |
| Delivery | WebGL Brotli (about 9 MB), nginx rules for `.br` (untested on a live nginx), installable manifest, link-preview images |
| Backend | `analytics_daily_active` and `analytics_retention` views (service role only); pgTAP assertions brought up to date for `delete_my_account` |
| Tests | EditMode 94, web 148, backend 42 of 43 on a minimal local stack (the 43rd is the wallet edge function, which that stack does not run), pgTAP 8 |

Deploy checklist (the owner does these): `supabase db push` for migration `20261029000008`; copy `web/public/unity` and `deploy/prod/gateway/nginx.conf`; recreate the gateway; rebuild the web image. Publisher: Dailies run out after the last published day (`publish:content` covers about 30 days), so schedule it.

## v3 summary (arcade adventure)

| Area | Status |
|---|---|
| Adventure | Each world: Battle ×4, Rune Hand ×3 (Balatro-style), Ice Dash ×2, Beat Crawl ×2, Boss (battle → rune hand). 7 battle micro-challenges, one new per world (W5 adds Lines; Odd removed). First BIG CARD of every battle = CHECKMATE: the 25 fights walk the real-game bank easy → hard without repeats (`docs/MATE_PUZZLES.md`). Rune Hand HINT also suggests discards; balance by bot simulation (~80 % greedy win). Content audit and review: `docs/CONTENT_REPORT.md` |
| Music | Procedural chiptune: 9 tracks × 3 intensity layers, stingers, beat clock (Crawl syncs to it). Toggle in ME |
| Pattern (Daily) | Examples act out their rule (rotate/flip/slide/invert) |
| Tuning | `Resources/RonrikuTuning.asset` — Inspector knobs, linked from the RONRIKU object |
| Server | `complete_arcade_level` (layout, unlock, physical time floors, proof stored); arcade proofs not yet replay-verified |
| Tests | EditMode 87, PlayMode 9 (+Capture 3, Review 1 contact sheet → `artifacts/review`, Online 1), backend 38 |

## v2 summary

| Area | Status |
|---|---|
| Unity client (Android + WebGL) | v2 shipped: Pixel Ambient UI, 5 tabs, adventure, bosses, shop, profile, online sync |
| Backend (local Supabase) | Schema, RLS, RPCs, publisher, wallet-link; hardened after independent review |
| TypeScript core | Bit-for-bit port of the C# domain, fixture-verified |
| Website (Next.js) | 12 pages + 3 API routes, game embed, market, ranks, friends, devnet SOL flow |
| Devnet NFTs | Single-transaction purchase (buyer pays price + mint rent + fees; server mint authority only signs, needs no SOL). Unit-tested; devnet dry run passes in simulation (faucet rate-limited, no live mint yet) |
| Self-hosting | `deploy/`: Next standalone image + Caddy single origin in front of the Supabase CLI stack; `deploy/up.sh` for a VPS |

## Unity client

- **Design**: dp layout (432×960 reference), OFL pixel fonts (Silkscreen, Pixelify Sans), dithered ambient backgrounds per palette, glowing gradient buttons, pixel icons, pixelated 3D voxel renderer (RenderTexture, point-filtered), synthesized chiptune SFX, haptics, gravity-sensor parallax, custom boot sequence (Unity splash disabled).
- **Tabs**: PLAY (5 worlds × 12 arcade levels — see PLAN_V3, walking avatar, guardian monsters, stars, world bosses, floating shard pickups capped 10/day), DAILY (Pattern → Shadow → Link), BOSSES (weekly raids, shard entry, first win pays), SHOP (daily shelf of 6 voxel figures), ME (avatar, stats, collection/equip, social when online, settings).
- **Difficulty**: Daily trials use the Standard band; arcade levels use tier 0 for W1 L1–6 and tier 1 elsewhere (no per-world ramp).
- **Online**: `Infrastructure/Online` — anonymous Supabase session over UnityWebRequest, offline-first; when connected the server is authoritative (shards, rating, streak, figures, levels) and results are submitted as answers + move/reset counts for server replay.
- **Tests**: EditMode 35, PlayMode 3 (offline), Online 1 (end-to-end vs local Supabase), Capture (screenshots at 3 aspect ratios → `docs/evidence/`).
- **Builds**: `RONRIKU/Build Android (Release)` → `Builds/Android/ODLET.apk` (~16 MB); `(Development)` → `ODLET-dev.apk`; `RONRIKU/Build WebGL (Website)` → `web/public/unity/`.

## Backend (`backend/`)

- Every table has RLS; clients have no write grants; all writes via `security definer` RPCs with pinned search_path; default privileges closed; pgTAP allowlist check.
- `scripts/publish.ts` writes private answer keys (Dailies −2…+30 days, all 60 levels, bosses), the daily shop shelf, the boss roster and the starter figure pool. **Run after every `db reset`.**
- Anti-abuse: boss reward once per boss, server-measured boss time, Daily reward needs ≥1 solve, marketplace progress gate + seller daily cap, race-safe profile locking.
- Tests: core 352, backend integration 36, pgTAP 8.

## Website (`web/`)

- Pages: `/`, `/play`, `/daily`, `/bosses`, `/market`, `/inventory`, `/u/[handle]`, `/friends`, `/leaderboard`, `/login`.
- API: figure metadata + PNG, SOL purchase: `POST /api/purchase/sol/prepare` (checks, builds one partially-signed tx: payment → `NEXT_PUBLIC_PAYMENT_RECIPIENT` + authority memo + Core create with payer/owner = buyer) → wallet signs/sends → `POST /api/purchase/sol` (verify tx, claim signature once, record ownership / enter boss).
- Tests 113, lint clean. Screenshots: `docs/evidence/web/`.

## Verified on device (Pixel 6a)

- v1.x flows (Daily, trials by tap/swipe/drag, persistence, release build 16 MB, cold start ~0.2–0.3 s).
- **v2/v3 not yet hands-on on device**: the v3 release APK is installed (2026-09-26), but the phone was locked in bedtime mode; next device pass pending.

## Open items

1. Device pass of v3 on Pixel 6a (adb reverse tcp:54321 for online): feel, music on the speaker, Crawl beat timing, frame rate on boards.
1b. Arcade proofs: decide what a rejected audit verdict does (today nothing) after a `--dry-run` on production data.
1d. Daily scores can be forged: `elapsed_ms` is client-reported (0.8 s floor per trial). Store a server start time, as raids do, before a Daily rank is worth anything.
1e. A Blink for a player ranked below 200 shows no score (`leaderboard` returns 200 rows at most).
1c. WebGL: verify music layers start (`PlayScheduled`/`timeSamples`) after the first tap.
2. Live devnet mint: fund the dry-run buyer printed by `pnpm --filter web devnet-dry-run` at faucet.solana.com and rerun it (the mint authority itself needs no SOL).
3. Seeker Mobile Wallet Adapter inside the Unity app (web already supports MWA).
4. Offline progress made before first connecting is not migrated to the server.
5. Production: HTTPS backend (disable `insecureHttpOption`; `deploy/` gives HTTPS via Caddy), non-default Supabase JWT secret (hosted or self-hosted compose instead of the CLI stack), real domain in wallet message (`WALLET_LINK_DOMAIN`). Publisher cron: installed by `deploy/up.sh`.

## Commands

```bash
pnpm install && pnpm build:core
cd backend && npx supabase start && npx supabase db reset && pnpm publish:content
pnpm test:core; (cd backend && pnpm test && npx supabase test db); pnpm --filter web test
unity command run_tests --mode EditMode --timeout 900
unity command run_tests --mode PlayMode --filter Uncategorized --filter_type category --async_tests true
unity command run_tests --mode PlayMode --filter Online --filter_type category --async_tests true
pnpm --filter web build && pnpm --filter web start   # site on :3000, game at /play
```
