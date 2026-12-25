# Odlet privacy policy

Updated: 24 December 2026. Web version: `/privacy` on the Odlet site (source
`web/src/app/privacy/page.tsx`); keep both in sync. Store listings need the **public HTTPS URL** of the web
page: `https://odlet.xyz/privacy`.

Odlet is a puzzle game. It needs very little about you: to play you give no email, no real name, no
phone number and no location. There are no ads and no analytics or tracking SDKs in the app or on the website.

## In short

- The Android app works fully offline. Progress is saved on your device.
- When it can reach our server, the app creates an **anonymous account** (a random ID) so your progress,
  rating and figures are kept and ranked.
- A Solana **wallet address** is only stored if you choose to link a wallet on the website. We never see
  or store private keys or seed phrases.
- Your **email address** is only stored if you join the launch waitlist on the website's home page. It is
  not linked to your game account.
- We do not sell data, show ads, or share data with advertisers or data brokers.

## Stored on your device

- Your local profile: progress, stars, times, streak, shards, figures, settings.
- A session token for the anonymous account, when online.
- Website: the browser keeps the sign-in session, today's Daily result, the sound setting and a short list of paid-but-unconfirmed purchases.

Uninstalling the app or clearing its storage deletes this data.

## Stored on our server (when online)

- **Account:** random user ID from anonymous sign-in (Supabase Auth). No email or password.
- **Profile:** handle and display name (generated; changeable), avatar figure, rating, shards, streak,
  completed-daily count.
- **Game results:** level stars and best times, daily and boss results, and a compact record of answers
  and moves that the server replays to verify results.
- **Social and shop:** friend requests, owned figures, marketplace listings, shard/SOL transaction ledger.
- **Waitlist (website, optional):** the email address, the form it came from and the date; used to tell
  you when Odlet launches.
- **Wallet (website, optional):** the public address linked by signing a one-time message, and purchase
  transaction signatures.

## Public to other players

Handle, display name, avatar figure, rating and streak (leaderboards, profile pages); friends see each
other. Blockchain activity (wallet address, devnet transactions) is public by nature and cannot
be deleted by us.

## Technical data

- The server sees IP addresses and request details, used only to deliver the service, rate-limit abuse
  and keep it secure. Rate limits are held in memory.
- Android permissions: `INTERNET`, `VIBRATE`. The motion sensor (parallax) is read on-device only.
- Unity Analytics, Unity crash reporting, Unity Ads and all third-party analytics are off.

## Processors

- Hosting provider running the server and database (Supabase, self-hosted or hosted).
- Cloudflare Turnstile (website home page): checks that waitlist sign-ups come from people; it receives your
  IP address and browser details under Cloudflare's privacy policy.
- Website wallet features only: your wallet app and a Solana RPC provider (they receive transactions and
  your IP under their own policies). Payments run on Solana **devnet** (no real money).

## Retention and deletion

Account data is kept while the account exists. To delete the account and everything linked to it, tap
ME → SETTINGS → DELETE ACCOUNT in the app, use https://odlet.xyz/delete-account, or email
**hello@odlet.xyz** with your player handle (ME tab; email requests within 30 days). Uninstall to
remove local data. On-chain data cannot be removed. Waitlist addresses are separate from accounts: to leave
the list, email us from that address. You may also request a copy or correction of your
data and complain to your data protection authority.

## Children

Not directed at children under 13; we do not knowingly collect their data and delete it on request.

## Changes and contact

Changes are posted on this page with a new date. Contact: **hello@odlet.xyz**.

---

### Owner notes (not part of the policy)

- `hello@odlet.xyz` is a **placeholder**: create that mailbox (or change it here) before launch, and set
  `NEXT_PUBLIC_CONTACT_EMAIL` (web) / `CONTACT_EMAIL` (deploy/.env; `.env.example` already has it)
  so the web page shows it. Without it the page says "the support contact listed on our app store page".
- Account deletion (2026-09-29): in-app ME → SETTINGS → DELETE ACCOUNT (two taps) and the web page
  `/delete-account` both call `delete_my_account()` (migration `20260929000006`), which deletes the
  caller's `auth.users` row; profile, progress, results, friendships, listings and transactions cascade,
  owned `figures` and past `listings.buyer_id` are set to null. For email requests, run
  `delete from auth.users where id = '<uuid>';` with the id from
  `select id from public.profiles where handle = '<handle>';`.
  Play Console "Data deletion" URL: https://odlet.xyz/delete-account (live once the site is redeployed).
- Verified against the code on 2026-09-26: `Infrastructure/Analytics/IAnalyticsService.cs` is a local
  logger that drops events in release builds; `ProjectSettings/UnityConnectSettings.asset` has Analytics,
  Crash Reporting, Ads and Performance Reporting disabled; the built APK requests only INTERNET, VIBRATE
  and Android's own `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`; the website has no analytics package.
- If you later add crash reporting (e.g. Sentry) or analytics, update both versions and the Play Data
  Safety form.

### Google Play Data Safety answers (for later)

| Data type | Collected | Shared | Purpose | Optional |
|---|---|---|---|---|
| User IDs (random account ID) | Yes | No | App functionality, fraud prevention | Required when online |
| App activity: in-app actions (results, progress) | Yes | No | App functionality | Required when online |
| Other user-generated content (handle) | Yes | No | App functionality | Yes (auto-generated otherwise) |
| Financial info / location / contacts / device IDs / email | No | — | — | — |

Encrypted in transit: **yes only once the backend is HTTPS** (today's local build uses http via adb
reverse). Users can request deletion: yes (in app, https://odlet.xyz/delete-account, or email).
