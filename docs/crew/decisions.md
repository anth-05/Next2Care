# Decisions: Next2Care Planning v1

Genisis (Chief), 2026-12-02. Inputs: `brief.md`, `research.md`, `customer-voice.md`, `legal/checks/2026-12-02-gate1-3.md`.
Owner answers (2026-12-02): Render free tier for now, MongoDB Atlas not set up yet, no e-mail yet (in-app + copyable links).

## D1. Product stance: "opdrachten", not "roosters" (Wet DBA)
Decision: all wording and flows follow the Legal do/don't list (gate 3, B-DBA-1..9). The zzp'er always takes the last step: Next2Care **offers** ("Aanbieden"), the zzp'er **accepts**. A sign-up becomes final via **"Plaatsing bevestigen"** by Next2Care.
Rejected: direct assignment by Next2Care (prototype). Reason: strongest gezag signal (legal R3).
Risk: a little more friction for urgent gaps. Mitigation: offers notify immediately; urgent flag.
Change my mind: lawyer confirms the contract model makes direct booking safe.

## D2. Architecture
- Next.js 15 App Router, TypeScript, Server Components + Server Actions; no separate REST API except `/api/health` and `/api/me/export`.
- MongoDB (Atlas M0, EU) via Mongoose. One service layer `src/server/` holds every business rule and every access check; UI never touches models directly.
- Auth: own email + password. bcryptjs cost 12. Sessions = random 32-byte token, SHA-256 hash stored in `sessions`, httpOnly Secure SameSite=Lax cookie, 30-day sliding expiry, revoke on password change/deactivate. No JWT (revocation matters).
- Invites + password reset: single-use tokens (hashed), invite 7 days, reset 1 hour. Delivered as a **copyable link** shown to the admin (owner chose no e-mail). Mail sending sits behind `src/server/mail.ts` with provider `none` (logs) so Resend/SMTP can be added by env var later.
- Live updates: client polls `router.refresh()` every 20 s while the tab is visible and on focus. Rejected: SSE/change streams (Render free tier sleeps; polling is robust and cheap at this scale).
- Login rate limit in Mongo (`loginAttempts`): 5 failures per email per 15 min → 15 min lockout; generic error text.
- Security headers + CSP without third-party origins (next.config). Fonts self-hosted via `@fontsource` packages (legal A-1). No analytics.
- i18n: Dutch default, English via cookie `lang` and an NL | EN switch in every header. Rejected `/en/` URL prefix: the app is behind login and noindex, so hreflang has no value; documented deviation from the house standard.
- House standards kept: back-to-top button on long pages, footer "Aangedreven door Branch" → https://branch.nu, Next2Care colophon (KvK 94831912, info@next2care.nl).
- Tests: Vitest. Pure rule tests run anywhere; integration tests (real MongoDB) run in GitHub Actions with a `mongo:7` service container on every push. Reason: the MongoDB download host is blocked in the build sandbox.
- Hosting: Render web service (free tier for now, Frankfurt) in `render.yaml` next to the existing `next2care-demo` static site.

## D3. Data model (collections)
- `users`: email (unique, lowercase), passwordHash, name, role `admin|planner|zzp`, institution (planner), zzpProfile (zzp), active, lang, termsAcceptedVersion/At, lastLoginAt, notifyPrefs.
- `sessions`, `tokens` (type invite|reset, hash, user, expiresAt, usedAt), `loginAttempts`.
- `institutions`: name, city, maxRate (optional, per institution, ACM), departments[{ name, address, arrivalInfo, contactName, contactPhone }].
- `zzpProfiles`: name, functions[], ownRate, kvkNumber, phone, unavailable[] (ISO dates), checks { bigNumber, bigResult, bigCheckedAt, bigCheckedBy, vogSeenAt, vogIssueDate, vogCheckedBy, kvkCheckedAt, wtzaCheckedAt }, deletionRequestedAt.
- `shifts` (UI word: opdracht): institution, department, date, start, end, breakMin, function, rate (offered €/h, optional), urgent, notes (short, no instructions), status `open|offered|placed|cancelled`, signups[{ zzp, status pending|confirmed|declined|withdrawn, rate, at }], offer { zzp, at, expiresAt } , placement { zzp, agreedRate, confirmedBy, at }, hours { start, end, breakMin, submittedAt, status submitted|approved|returned, returnNote, decidedBy, decidedAt, invoicedAt, paidAt }, cancel { by, reasonCode, at }.
- `notifications`, `auditLogs`, `settings` (retention last run, config).
- Money as integer cents. Dates as `YYYY-MM-DD` strings in Europe/Amsterdam; times `HH:MM`; overnight allowed.

## D4. Rules carried over from the prototype (all enforced server-side)
No new opdracht in the past; start = end refused; > 12 h refused; break ≥ duration refused; overlap incl. across midnight blocked for placements/offers/acceptance; unavailable day blocks sign-up and offer; cancel only before hours are submitted; cancel reason from a fixed list (B-SEC-10); idempotent actions (double submit safe); a planner only sees/changes own institution; a zzp'er only sees own data and open opdrachten matching their functions; "verpleegkundige" needs BIG result `geregistreerd` checked within 12 months before placement/offer (B-CHK-4); rate at or below €38.00 (config) shows an admin warning, never blocks (B-DBA-7).

## D5. v1 scope (from research P1/P2) and what waits
In: rate visible before sign-up + agreed rate stored; cancellation terms text shown at cancel; payment status (invoicedAt/paidAt) visible to the zzp'er; hours with break + return-with-note; BIG/VOG check fields + BIG gate; department arrival info; urgent flag; "eerder gewerkt bij deze instelling" badge for planners/admin; in-app notifications with per-type mute; own-data export (JSON) + deletion request; retention job (lazy daily run); audit log viewer (admin); CSV hours export (admin, logged); privacy + terms pages; terms acknowledgement at first login.
Out (v2 list): push/PWA, e-mail sending, 2FA TOTP for admins, invoice/self-billing generation, Nedap/Intus integration, shift swap, ratings (never public scores), automatic matching (AI Act review first).

## D6. Delivery order
1. Core (one coder, owns `src/server`, `src/models`, auth, i18n, shell, CI) → 2. Screens per role in parallel (admin / planner / zzp) on the core's service API → 3. Chief + Art director review at 1440/390, compliance + legal gate 4 → 4. Render blueprint, README, owner hand-off.

## D7. Rulings on the design review (2026-12-02)
- Visual idea "het overdrachtsbord" approved: full-width strips with a status edge, shape + label per status, mono for times and money. Teal accent darkened to #14687A (contrast).
- Distance: no geocoding service in v1 (no third parties, no zzp home location). Show address + "Route" link (opens the visitor's own maps app). Optional postcode-4 and distance → v2.
- Cancellation terms and payment term: admin-editable settings (`cancellationTerms` text with `termsVersion`, `freeCancelHours`, `paymentTermDays`). The terms version is stored on each placement. Placeholder text until owner + lawyer deliver.
- €38: the planner sees a neutral note when entering a rate at or below the threshold ("Next2Care bekijkt dit tarief met je"); the full legal warning stays admin-only.
- Opdracht note: keep, max 200 chars, hint "Alleen praktische info voor aankomst, geen werkinstructies". Arrival info lives on the department.
- LiveRefresh pauses while a dialog is open or any field has focus.
- "Uren controleren" / "Wacht op akkoord" replaces "beoordelen" (banned word).

## Top risks
1. Legal R1/R2 (Wtta, €38 presumption) sit outside the code: owner + lawyer before 31 Dec 2026.
2. Render free tier sleeps: first load ~1 min, polling stops when asleep. Upgrade before real use.
3. No e-mail: invites/resets rely on the admin copying links; acceptable for a pilot of < 30 users.
