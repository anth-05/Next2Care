# Architecture: Next2Care Planning

Binding decisions: `docs/crew/decisions.md` (D1-D7). Legal build requirements: `docs/crew/legal/checks/2026-12-02-gate1-3.md`. Design: `docs/crew/design/`.

## Folders

| Path | What |
|---|---|
| `src/app/` | Next.js App Router pages, Server Actions (`src/app/actions/`), the two route handlers (`/api/health`, `/api/me/export`). |
| `src/components/ui/` | Small accessible primitives: `Button`, `SubmitButton`, `Field`, `TextArea`, `Select`, `Checkbox`, `FormErrorSummary`, `PasswordInput`, `Pill`, `Badge`, `Card`, `EmptyState`, `Alert`, `ToastProvider`/`useToast`, `Dialog`. |
| `src/components/shell/` | `Header` (wordmark, role chip, NL \| EN, logout), `Footer` (colophon, privacy/voorwaarden, "Aangedreven door Branch"), `BackToTop`, `LiveRefresh`. |
| `src/components/auth/`, `src/components/legal/` | Login/invite/reset/terms forms; markdown renderer for legal texts. |
| `src/i18n/` | Dictionaries and `t()`. See "i18n". |
| `src/lib/` | `db.ts` (one cached Mongo connection), `constants.ts` (codes shared by server and client). |
| `src/models/` | Mongoose schemas (D3), one file per collection, `strict: "throw"`. **Only `src/server/**` imports models.** |
| `src/server/` | All business rules and access checks. `rules.ts` (pure, no DB), `auth.ts`, `session.ts`, `actor.ts`, `audit.ts`, `notify.ts`, `validation.ts` (zod), `errors.ts`, `config.ts`, `clock.ts`, `mail.ts`, `maintenance.ts`, `services/*`. |
| `src/styles/` | `tokens.css` (ui-spec section 2, light + dark), `base.css`, `ui.css`, `shell.css`. |
| `scripts/` | `create-admin.ts`, `retention.ts`, `seed-demo.ts`, `gen-copy.mjs`. |
| `tests/unit/`, `tests/integration/` | Vitest. See "Tests". |
| `prototype/` | The static client demo (Render service `next2care-demo`). Not part of the app; do not change. |

## Request flow

Page (Server Component) → `requireUser(role)` → service function `(actor, input)` → zod validation → role + ownership check → Mongo → DTO (plain object, role-shaped) → page renders.
Mutations: client form → Server Action → service → `{ ok } | ActionError` (`toActionError(e)`), then `revalidatePath`/`router.refresh()`.

Rules every screen follows:
- Never import `@/models` in `src/app` or `src/components`. Use `@/server/services` (or the `@/server` barrel).
- Always pass the actor from `requireUser()`/`getCurrentUser()`; never build an `Actor` yourself.
- Errors are `AppError(code, messageKey, { params, fields })`. Show `t(messageKey, params)`; per-field keys are in `fields`. Codes: `unauthenticated`, `forbidden`, `not_found`, `validation`, `conflict`, `rule`, `rate_limited` (+ `internal` from `toActionError`).
- Objects outside the actor's scope return `not_found` (existence is not revealed); wrong role returns `forbidden`.

## Service API (who may call)

Every function takes `actor: Actor` first. "self" = only the actor's own data.

**Auth and session** (`src/server/auth.ts`, `src/server/session.ts`)

| Function | Who |
|---|---|
| `login(email, password)` → `{ session, actor }` | public (rate limited: 5 failures / 15 min per e-mail → 15 min lock, generic error) |
| `logout(token, actor)`, `changePassword(actor, current, new, keepToken)`, `acceptTerms(actor)`, `hasAcceptedCurrentTerms(actor)` | self |
| `issueToken(userId, "invite" \| "reset")`, `inspectToken(type, raw)`, `consumeToken(type, raw, password, { acceptTerms })` | internal / public token pages |
| `resolveSession(token)`, `createSession(userId)`, `revokeAllSessions(userId)` | internal |
| `getCurrentUser()`, `requireUser(role?, { allowWithoutTerms })`, `homeFor(role)`, `setSessionCookie`, `clearSessionCookie` | Server Components / Actions |

**Institutions** (`services/institutions.ts`)

| Function | Who |
|---|---|
| `listInstitutions`, `getInstitution` | admin (all), planner (own only) |
| `createInstitution`, `updateInstitution`, `setInstitutionActive`, `deleteInstitution` (only when unused), `addDepartment`, `updateDepartment` (incl. `active`) | admin |

**Users** (`services/users.ts`)

| Function | Who |
|---|---|
| `listUsers({ tab: active\|invited\|inactive, role, q })`, `getUser`, `inviteUser` (returns the one-time `inviteUrl`), `reissueInvite`, `createResetLink` (returns `resetUrl`), `updateUser`, `deactivateUser` (revokes sessions + links), `reactivateUser` | admin |
| `getMe`, `updateOwnAccount({ name, lang })`, `setNotifyPrefs({ muted: groups })`, `logoutEverywhere` | self |

**Zzp profiles** (`services/zzp.ts`)

| Function | Who |
|---|---|
| `getZzpProfile(actor, id?)`, `updateZzpProfile` (name, functions, ownRateCents, kvkNumber, phone) | zzp self, admin |
| `updateZzpChecks` (BIG/VOG/KvK/Wtza/diploma dates, stamps who checked), `listZzps` | admin |
| `setAvailability({ date, unavailable })` | zzp self (refused on days with an own placement) |

**Opdrachten** (`services/shifts.ts`)

| Function | Who |
|---|---|
| `createShifts` (1-10 at once; returns `rateWarning` for admin, `rateNote` for planner), `updateShift`, `cancelShift({ reasonCode })` | planner (own institution), admin |
| `getShift` | anyone allowed to see it (role-shaped DTO) |
| `listPlannerWeek({ weekOf, institutionId?, departmentId? })`, `listInstitutionShifts({ from, to, hoursStatus? })` | planner (own), admin |
| `listOpenForZzp({ from, to, institutionId, urgentOnly })` (each item has `blockedReason`), `listMyOpdrachten({ scope })` | zzp self |
| `listShiftsAdmin(filters + paging)` | admin |

**Sign-ups, placements, offers** (`services/placements.ts`)

| Function | Who |
|---|---|
| `signUp(actor, id, { rateCents? })`, `withdrawSignup`, `acceptOffer`, `declineOffer`, `cancelOwnPlacement({ reasonCode })` (returns `late`) | zzp self |
| `confirmPlacement(actor, id, zzpProfileId)` ("Plaatsing bevestigen"), `declineSignup(..., { reasonCode: filled\|fit\|other })`, `offerShift(actor, id, { zzpProfileId, rateCents?, validHours? })` ("Aanbieden"), `withdrawOffer`, `unplace`, `listOfferCandidates` | admin |

**Hours** (`services/hours.ts`)

| Function | Who |
|---|---|
| `submitHours` (after the start time), `listMyHours({ month })` | zzp self |
| `approveHours` ("Akkoord"), `returnHours({ note })` ("Terugsturen") | planner (own), admin |
| `markInvoiced(ids)`, `markPaid(ids)`, `listHoursAdmin({ month, institutionId? })`, `exportHoursCsv(month)` (audited) | admin |

**Other**

| Function | Who |
|---|---|
| `adminOverview` | admin |
| `plannerOverview({ weekOf, institutionId? })` | planner (own), admin |
| `zzpOverview` | zzp self |
| `listNotifications`, `unreadCount`, `markRead(ids)`, `markAllRead` | self |
| `listAuditLog(filters + paging)` | admin |
| `exportMyData` (also `GET /api/me/export`), `requestDeletion`, `withdrawDeletionRequest` | self (not admins) |
| `exportUserData`, `listDeletionRequests`, `runDeletion` | admin |
| `getSettings` | any signed-in role |
| `updateSettings({ cancellationTermsNl/En, termsVersion, freeCancelHours, paymentTermDays })` | admin (changing `termsVersion` asks everyone to acknowledge again; placements store the version) |
| `runRetention`, `maybeRunRetention` | system (`npm run retention`, layout via `scheduleMaintenance()`) |

Business rules enforced server-side (D4): no opdracht in the past; start = end, > 12 h, break ≥ duration refused; overlap incl. across midnight blocks sign-up, offer, placement and acceptance (and edits of a placed opdracht); unavailable days block sign-up and offer; cancel only before hours, fixed reasons per role; BIG gate for verpleegkundige (registered, checked within `BIG_CHECK_MAX_MONTHS`); rate warning never blocks; every action is idempotent (repeats return the current state), concurrent changes use conditional updates (`error.conflict`).

Notifications are created by the services for the right recipients and never for the actor. Text is rendered at display time from `notify.<type>` + `params` (date, start, end, institution, department, function, reason). Users mute **groups** (`account.notify.*`); a zzp'er cannot mute changes/cancellations/offers for their own opdrachten.

Every mutation writes an audit entry (`who`, `action`, `entity`, minimal before/after diff, no secrets). Hours/invoice entries are flagged `fiscal` (kept for the fiscal period).

## How to add a screen

1. Create `src/app/<role-area>/<page>/page.tsx` as a Server Component:
   ```tsx
   const actor = await requireUser("planner");
   const t = await getT();
   const week = await listPlannerWeek(actor, { weekOf });
   ```
2. Mutations: add a Server Action next to the page (`"use server"`), call the service with `await requireUser(...)`, return `{ ok: true }` or `toActionError(e)`, then `revalidatePath(...)`. Validate FormData with the zod schemas from `@/server/validation` (or let the service do it).
3. Client components get translated strings as props (or `translator(locale)` from `@/i18n/messages` with the locale passed down). Use `pickMessages(t, keys)` to pass error texts.
4. Add `<LiveRefresh />` to pages that should update live (20 s polling; paused while a dialog is open or a field has focus).
5. Use the UI primitives and tokens; status pills via `<Pill status={dto.displayStatus} label={t(`status.${dto.displayStatus}`)} />`.
6. Add any new strings to `src/i18n/core.nl.ts` and `core.en.ts` (or to the copy file + `npm run i18n:gen`).

## i18n

- `copy.generated.ts` is generated from `docs/crew/design/copy.nl-en.md` (`npm run i18n:gen`); app-only keys live in `core.nl.ts` / `core.en.ts`. `nl` is the source of keys; the type system forces every key to exist in `en`.
- Server: `const t = await getT(); t("key", { name })`. Supports `{name}` and ICU plurals `{count, plural, one {…} other {…}}`.
- Locale: cookie `lang` (default `nl`), set by `setLocaleAction` (the NL | EN switch); also stored on the account.
- Codes in data map to keys: `function.<code>`, `status.<displayStatus>`, `cancel.reason.<code>`, `admin.signups.decline.reason.<code>`, `admin.zzp.big.result.<code>`, `notify.<type>`, `account.notify.<group>`.
- Wording follows the legal do/don't list (opdracht, aanbieden, plaatsing bevestigen, uren indienen; never rooster/toewijzen/medewerker/salaris). A unit test checks the app-only texts.

## Security

- Sessions: random 32-byte token in cookie `n2c_session` (httpOnly, SameSite=Lax, Secure in production), SHA-256 hash in `sessions`, 30-day sliding expiry (middleware refreshes the cookie, `resolveSession` slides the DB record). Revoked on logout, password change/reset, deactivation, e-mail or institution change.
- Passwords: bcrypt cost 12 over a SHA-256 pre-hash (no 72-byte truncation); 10-200 characters, common-password list.
- Invite (7 days) and reset (1 hour) tokens: single use (atomic claim), only hashes stored, shown once as a copyable link (no e-mail in v1).
- Headers (`next.config.ts`): CSP without any third-party origin, HSTS (production), nosniff, `frame-ancestors 'none'`, Referrer-Policy, Permissions-Policy, `X-Robots-Tag: noindex`. Fonts are self-hosted (`@fontsource`), licence in `LICENSES/OFL.txt`.
- No BSN, no patient data, no free-text reasons (fixed lists). The opdracht note is max 200 characters.

## Tests

- `npm test`: unit tests (`tests/unit`): rules, password policy, tokens, access helpers, audit diff, validation, i18n.
- `npm run test:integration`: services against a real MongoDB (`MONGODB_URI`; skipped with a message when not set). Covers happy flows per role, the D4 sad flows, the access-control matrix, tokens, rate limit, privacy and retention. Each file uses its own database and drops it.
- CI (`.github/workflows/ci.yml`): lint, typecheck, unit tests, build, integration tests with a `mongo:7` service, and the prototype demo build.

## Environment variables

See `.env.example` (all have defaults except `MONGODB_URI`): `MONGODB_URI`, `MONGODB_DB`, `APP_URL`, `SESSION_DAYS`, `INVITE_TTL_HOURS`, `RESET_TTL_MINUTES`, `LOGIN_MAX_FAILURES`, `LOGIN_WINDOW_MINUTES`, `LOGIN_LOCK_MINUTES`, `PRESUMPTION_RATE_THRESHOLD_CENTS`, `BIG_CHECK_MAX_MONTHS`, `OFFER_TTL_HOURS`, `TERMS_VERSION`, `RETENTION_*`, `MAIL_PROVIDER=none`, `ALLOW_DEMO_SEED`.

## Scripts

| Command | What |
|---|---|
| `npm run create-admin -- --email x --name "Y"` | First admin; prints a one-time set-password link (7 days). |
| `npm run retention` | Run the retention job now (also runs lazily once per 24 h from the app). |
| `ALLOW_DEMO_SEED=true npm run seed:demo` | Clearly fake demo data (`@demo.invalid`) for a test database; prints invite links. |
| `npm run i18n:gen` | Regenerate `src/i18n/copy.generated.ts` from the copy file. |

## End-to-end tests

Playwright (`@playwright/test` 1.63, Chromium) + `@axe-core/playwright`, in `e2e/`. Runs against `next start` on a built app with a seeded MongoDB test database. Nothing here runs against production.

| File | What |
|---|---|
| `scripts/e2e-seed.ts` (`npm run e2e:seed`) | Deterministic seed. Needs `ALLOW_DEMO_SEED=true` and a `MONGODB_DB` whose name contains `e2e` (the database is **dropped** first). Dates relative to today (Europe/Amsterdam). Uses the real services, moving the service clock back for past opdrachten, so statuses, audit and meldingen are what the app produces. Writes `e2e/.output/seed.json` (ids, e-mails, one-time invite/reset links). |
| `e2e/playwright.config.ts` | Projects in a chain, 1 worker: `setup` (logs in every account, stores sessions) → `capture` (screenshots, never fails on a missing screen) → `e2e` (auth, flows, sad flows, axe; these change data). Starts `next start -p 3100` itself unless `E2E_BASE_URL` is set. |
| `e2e/auth.spec.ts` | Login/logout per role, generic error, lockout after 5 failures, invite → password → terms → role home (zzp, planner, admin), first-login terms gate, role guards. |
| `e2e/flows.spec.ts` | Planner creates opdracht → zzp'er signs up in `/zzp/open` → admin "Plaatsing bevestigen" → zzp'er sees it; hours: submit → planner Akkoord → admin gefactureerd + betaald → zzp'er sees Betaald; offer: admin "Aanbieden aan …" → zzp'er "Opdracht aannemen". |
| `e2e/sad-flows.spec.ts` | Opdracht form: past date, end = start, > 12 h, pauze ≥ duur give inline errors; double booking blocked (zzp + admin); BIG gate; cancel dialog shows the terms and requires a reason. |
| `e2e/a11y.spec.ts` | axe (WCAG 2.1 A/AA) on the main page(s) per role at 1440 and 390 (+ dark home). All violations go to `summary.json`; serious/critical fail. |
| `e2e/screenshots.spec.ts` | Every ui-spec route per role (`e2e/support/routes.ts`) at 390×844 @2x and 1440×900, full page, light; role homes also dark. `screenshots/<role>/<slug>-<width>[-dark].png` + `screenshots/index.html`. |
| `e2e/summary-reporter.ts` | Writes `e2e/.output/summary.json` (passed/failed/fixme per test, axe per page, screenshot states) and the gallery. |

Test accounts (all `@demo.invalid`, password = `E2E_PASSWORD` or the test-only default in the seed): admin, planner per institution (Zorgcentrum Demohof, Woonzorg Proefhaven), zzp'ers Sanne (verpleegkundige + VIG, BIG checked), Mehmet (verpleegkundige, no BIG check), Lotte (VIG, helpende, one unavailable day), Daan (begeleider, helpende), plus separate accounts for lockout, wrong password, terms gate and invites.

Screens that are not built yet: a test that needs one calls `openScreen()`; a 404 or the "In opbouw" placeholder marks it `fixme` (TODO in the report) instead of failing. Later steps of a serial flow then become fixme too. Set `E2E_STRICT=true` to turn these into failures once all screens have landed.

Run locally (needs a reachable MongoDB and a built app; do not run while others use the shared `.next`):

```sh
export MONGODB_URI=mongodb://localhost:27017 MONGODB_DB=n2c_e2e ALLOW_DEMO_SEED=true APP_URL=http://localhost:3100
npm run build
npm run e2e:seed          # reseed before every full run: flows change data
npm run e2e               # or: npm run e2e -- e2e/auth.spec.ts
npx playwright test -c e2e/playwright.config.ts --list   # works without a database
```

Output lands in `e2e/.output/` (git-ignored): `report/index.html`, `screenshots/index.html`, `summary.json`, `test-results/` (traces of failures).

CI: `.github/workflows/e2e.yml` (push to main, manual run) with a `mongo:7` service: `npm ci` → `npx playwright install --with-deps chromium` → build → seed → `npm run e2e`. Always, also on failure, it force-pushes one orphan commit to the branch **`ci-screenshots`** with `screenshots/`, `report/`, `summary.json` and a `README.md` (commit, run link, step outcomes); then fails the job if Playwright failed. Fetch with `git fetch origin ci-screenshots && git worktree add ../n2c-shots origin/ci-screenshots` (or `git show origin/ci-screenshots:summary.json`). Requires repository Settings → Actions → General → Workflow permissions: "Read and write permissions" (the workflow also asks for `contents: write`) and no branch protection on `ci-screenshots`.
