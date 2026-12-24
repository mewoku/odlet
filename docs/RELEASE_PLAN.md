# Release plan, 2026-12-24

Branch `release/2026-12-24`, cut from `main` (`main` and `daily-blink` were the same commit, `c39900a`).

## What is live

Checked read-only on 2026-12-24: odlet.xyz answers on every route, sells tier 6 (forged) figures for today and 30 days
ahead, and has no `arcade_audit` table. So migrations up to 010 and the publisher run in production; migration 011 does not.

## Blocks the release

| # | Item | State |
|---|---|---|
| 1 | Migration 010 never run on a local Postgres with the test suite | see Results |
| 2 | Arcade proofs (STATE 1b): rules port and audit existed only as an unpushed commit | brought in as migration 011; see Results |
| 3 | Full checks on one commit: core, backend, pgTAP, web, Unity EditMode/PlayMode, WebGL | see Results |
| 4 | Independent reviews: code, security, user flow | see Results |

## Needs the owner

- Merge the pull request (`mewoku/odlet`).
- Deploy to the server (`deploy/prod/README.md`); this machine has no access to it.
- Signed Android builds (keystore passwords), Google Play / dApp Store / TestFlight submissions.
- Device pass on a phone (STATE open item 1).

## Can wait

- What a rejected arcade verdict should do. Decide after `pnpm audit:arcade --dry-run` on production data.
- Mobile Wallet Adapter inside the Unity app; merging offline progress into the server account.
- Workshop (Character Forge phase 4).

## Results

| Check | Result |
|---|---|
| Migrations on real Postgres 15.19 (1-9 with data, then 010-012 and seed) | passed, data intact |
| Core | 435 passed |
| Backend against a live stack | 48 passed; pgTAP 8 passed |
| Web tests, types, lint | 146 passed, 3 skipped; clean |
| Unity EditMode | passed, before the last account-switch change |
| Client compile for editor, web, store | no errors |
| Reviews: code, security, user flow, account fixes | confirmed findings fixed |

Still to do before the merge:

- EditMode again on the last commit, PlayMode, a fresh WebGL build, and a rebuild of the site with it.
- In the browser with a real database: delete the account, start a new guest, check that no old progress appears; phone layout of `/play`.
- Rerun `backend/tests/security.test.ts` (its seed handling changed).

Can wait: tag pending purchases with the user id; forget the connected wallet on account deletion.
