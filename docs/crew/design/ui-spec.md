# UI spec: Next2Care Planning v1

Art director / Designer, 2026-12-02. Binding inputs: `../decisions.md`, `../legal/checks/2026-12-02-gate1-3.md` (B-DBA, B-A11Y, B-SEC-9/10). Copy lives in `copy.nl-en.md` (keys referenced here as `key.name`). Review uses `review-checklist.md`.
Base: the prototype `prototype/next2care-planning.html` (navy band, NEXT2CARE wordmark, Plus Jakarta Sans + IBM Plex Mono, status pills, day-grouped lists). Keep what works there; this spec tightens it.

---

## 1. The one idea: het overdrachtsbord

Every ward has a handover board: a ruled whiteboard, one line per day, coloured magnets that say "who, where, what state", times written in a steady hand. People read it in passing, in 5 seconds, standing up. Next2Care Planning is that board, made trustworthy.

How it shows up (and nothing else decorative):

| Board element | In the UI |
|---|---|
| The board's header rail | Navy `#0F1322` band on top (header) and bottom (footer). Nothing else is navy. |
| One ruled line per day | Day rail: date block on the left (weekday + day number in display type), hairline rule between days. Lists are always grouped per day, never a flat feed. |
| A strip on the board | The opdracht **strip** (not a floating card): full-width row, 1px border, 4px left edge in the status colour. Strips stack; they never sit in a 3-column grid. |
| The magnet | Status **marker**: icon shape + text label + colour, always all three (section 3). |
| Handwritten times | Times, dates, money and hours in IBM Plex Mono, tabular figures. Words in Plus Jakarta Sans. |
| "Who is on it" | Name + small qualification chips (BIG gecontroleerd, Eerder hier gewerkt) right on the strip, so nobody opens a detail page to answer it. |

Mood: calm, sure, precise. White space and one teal accent. The interface steps back; the opdrachten are the content.

### Banned (reject at review)
- Purple/blue gradients, any gradient fill, gradient text, glow, glassmorphism over content.
- Centred hero templates ("Welkom bij..."), marketing blocks inside the app.
- Identical card grids (3-up stat cards on every screen, card-in-card). One stat row is allowed only on `/beheer` and `/planner` and it is a single strip of numbers, not boxed cards.
- Emoji as icons, illustrations of smiling nurses, stock photos.
- More than one accent colour for interaction (teal only). Status colours never colour buttons.
- Grey text on a coloured background; colour-only meaning; placeholder text used as a label.
- Skeleton shimmer longer than 1 s without a text fallback; spinners without words.
- Words from the DBA "don't" list (see copy file), "verplicht" asterisks (mark optional fields instead).

---

## 2. Tokens

Self-hosted fonts via `@fontsource/plus-jakarta-sans` (400, 600, 700, 800) and `@fontsource/ibm-plex-mono` (500). No Google requests (B-COOK-2).

### 2.1 Colour: neutrals and brand

| Token | Light | Dark | Use |
|---|---|---|---|
| `--brand` | `#0F1322` | `#0A0D18` | header + footer band |
| `--brand-ink` | `#FFFFFF` | `#FFFFFF` | text on band (18.5:1) |
| `--brand-muted` | `#AAB0C4` | `#AAB0C4` | secondary text on band (8.6:1) |
| `--brand-accent` | `#7FD3DF` | `#7FD3DF` | the "2" in the wordmark, active tab underline (10.8:1) |
| `--brand-line` | `rgba(255,255,255,.18)` | `rgba(255,255,255,.12)` | outlines on band |
| `--bg` | `#F3F4F8` | `#0F1322` | page |
| `--surface` | `#FFFFFF` | `#171C2E` | strips, panels, dialogs |
| `--sunk` | `#ECEEF4` | `#12172A` | day rail, function code chip, table head |
| `--ink` | `#0F1322` | `#E9EBF3` | text (16.8 / 15.5:1 on bg) |
| `--muted` | `#596075` | `#9BA2B7` | secondary text (5.4:1 on sunk, 6.3 on surface / 6.6 on surface) |
| `--line` | `#DCDFE8` | `#272D44` | hairlines, strip borders (decorative) |
| `--control-line` | `#8C93A6` | `#727992` | input/checkbox borders (3.1 / 3.9:1, non-text 3:1 met) |
| `--accent` | `#14687A` | `#5CC3D3` | links, primary button, focus ring (6.4:1 on white, 5.8 on bg, 5.5 on sunk / 8.2 on surface) |
| `--accent-ink` | `#FFFFFF` | `#07222A` | text on primary button (6.4 / 8.0:1) |
| `--accent-soft` | `#E0EFF2` | `#15303A` | selected row, unread notification |
| `--danger` | `#B3261E` | `#FF8A80` | destructive buttons, error text (6.5 / 7.4:1) |
| `--danger-soft` | `#FBE3E1` | `#3D1A18` | error summary box |
| `--scrim` | `rgba(15,19,34,.48)` | `rgba(0,0,0,.6)` | behind dialogs/sheets |

Change from prototype: accent darkened `#17798A` → `#14687A` (prototype value was 4.37:1 on `--sunk`, fails). Theme follows `prefers-color-scheme`; `:root[data-theme]` override allowed. `prefers-contrast: more`: `--line` = `--control-line`, strips get 2px left edge → 6px.

### 2.2 Status markers (label + colour + shape)

Icons from Lucide (one set, 1.75 stroke, 16px in pills, 20px in strips). Shape families carry meaning without colour: **circles = the opdracht's life**, **documents = hours**, **money = payment**, **triangle = urgent**, **slash = cancelled**.

| Status | NL label | EN label | Lucide icon (shape) | Text L / soft bg L | Text D / soft bg D | Contrast L / D (text on soft) |
|---|---|---|---|---|---|---|
| open | Open | Open | `circle` (hollow ring) | `#8A4D00` / `#FBECD6` | `#F0A94A` / `#3A2B14` | 5.8 / 6.8 |
| urgent (flag, sits next to open) | Urgent | Urgent | `triangle-alert` | `#B3261E` / `#FBE3E1` | `#FF8A80` / `#3D1A18` | 5.4 / 6.8 |
| aangemeld | Aangemeld | Signed up | `circle-dashed` | `#4B4FB8` / `#E6E7FA` | `#A3A6FF` / `#25264A` | 5.5 / 6.5 |
| aangeboden | Aangeboden | Offered | `circle-arrow-right` | `#1F5FAF` / `#E1ECFA` | `#8DB8F5` / `#1A2A44` | 5.3 / 7.1 |
| geplaatst | Geplaatst | Placed | `circle-check` (filled ring) | `#186A36` / `#DCF1E3` | `#6FD194` / `#17331F` | 5.6 / 7.3 |
| uren ingediend | Uren ingediend | Hours submitted | `file-clock` | `#14687A` / `#E0EFF2` | `#5CC3D3` / `#15303A` | 5.4 / 6.7 |
| uren akkoord | Uren akkoord | Hours approved | `file-check` | `#22704A` / `#DAF0E6` | `#7FD8B0` / `#163328` | 5.1 / 8.0 |
| teruggestuurd | Teruggestuurd | Returned | `undo-2` | `#A33A00` / `#FCE6D9` | `#FFA370` / `#3A2216` | 5.5 / 7.6 |
| gefactureerd | Gefactureerd | Invoiced | `receipt` | `#3D4459` / `#E4E6EE` | `#C0C6D8` / `#232A40` | 7.8 / 8.3 |
| betaald | Betaald | Paid | `banknote` | `#14613A` / `#D5EEDF` | `#8BE0A8` / `#143022` | 6.1 / 9.0 |
| geannuleerd | Geannuleerd | Cancelled | `circle-slash` | `#5E6478` / `#ECEEF4` | `#A3A9BC` / `#1E2336` | 5.1 / 6.6 |

All text colours also pass ≥5.3:1 on `--surface` (light) and ≥7.2:1 (dark). Computed with the WCAG 2.1 formula on 2026-12-02.

**Pill** = icon + label, 12px/600, padding 2×8, radius full, `--st` text on `--st-soft`. **Strip edge** = 4px left border in `--st`. Cancelled strips: title struck through + pill; never only grey.

**Display status (one per strip), priority high → low:** geannuleerd › betaald › gefactureerd › uren akkoord › teruggestuurd › uren ingediend › geplaatst › aangeboden › aangemeld › open. Mapping from data (`decisions.md` D3): `cancel` → geannuleerd; `hours.paidAt` → betaald; `hours.invoicedAt` → gefactureerd; `hours.status` approved/returned/submitted; `status placed` → geplaatst; `status offered` → aangeboden; open with ≥1 `signups.pending` → aangemeld (for the zzp'er only their own pending sign-up counts); else open. `urgent` is an extra pill shown only while open/aangemeld/aangeboden.

### 2.3 Type scale (5 sizes + mono)

| Token | Size / line-height | Weight | Tracking | Use |
|---|---|---|---|---|
| `--t-page` | 28/34 (phone 24/30) | 700 | −0.02em | one per screen: page title |
| `--t-section` | 20/26 | 700 | −0.01em | section heads, day number in rail, dialog title |
| `--t-body` | 16/24 | 400, strong 600 | 0 | all body, inputs (16 avoids iOS zoom) |
| `--t-meta` | 14/20 | 400/600 | 0 | meta lines, table cells, buttons-sm |
| `--t-label` | 12/16 | 600, UPPERCASE | +0.08em | eyebrows, table headers, pills (pills not uppercase). Never smaller. |
| `--t-mono` | 15/20 (strip time 16/20) | 500 | 0, `tabular-nums` | times, dates in rail, €, hours, KvK, BIG nr |
| `--t-figure` | 32/36 | 800 | −0.02em | the single stat row numbers only |

Line length: body text blocks `max-width: 68ch`. Max 3 weights per screen (400, 600, 700; 800 only wordmark + figures).

### 2.4 Spacing, layout, radii, shadow

- 8-pt grid: `4, 8, 12, 16, 24, 32, 48, 64`. Inside a strip ≤ 12; between strips 8; between days 0 (hairline) with 16 padding; between sections 32 (phone 24).
- Gutter: 16px phone (plus `env(safe-area-inset-*)`), 24px ≥ 768, content max-width 1200px (admin with rail: rail 232 + content). Reading pages (`/privacy`, `/voorwaarden`): 68ch column.
- Breakpoints: `< 640` phone, `640–1023` tablet (phone layout, wider), `≥ 1024` desktop.
- Radii (concentric family): `--r-sm 6` (chips, function code), `--r-md 10` (inputs, buttons-square, strips), `--r-lg 16` (panels, dialogs), `--r-xl 20` (bottom sheets top corners). Buttons are pills (`999px`), as in the prototype.
- Shadow: strips and panels have **no** shadow (border only). `--shadow-1: 0 4px 16px rgba(15,19,34,.10)` for menus/popovers/toast. `--shadow-2: 0 16px 40px rgba(15,19,34,.18)` for dialogs/sheets. Dark: same with `rgba(0,0,0,.5)`.
- Touch targets: 44×44 min for every tappable thing on phone (pills are not tappable; tappable chips get 44 hit area via padding). Desktop small buttons ≥ 32 high with ≥ 8 gap (B-A11Y-4 floor 24).

### 2.5 Motion

| Token | Spec | Use |
|---|---|---|
| `--m-press` | `transform: scale(.97)` 100 ms ease-out, on `:active` (pointer-down) | buttons, tabs, day toggles |
| `--m-fade` | opacity 160 ms ease-out | toast in, menu in, live-updated row highlight |
| `--m-spring` | spring, damping 1.0, response 0.35 s. CSS: `transition: transform 350ms linear(0, .26, .58, .8, .92, .97, .99, 1)` | sheets, dialogs (scale .98 → 1 from trigger origin), strip status change |
| `--m-sheet` | spring damping 0.85, response 0.3 s, drag-to-dismiss follows finger 1:1 | phone bottom sheets only |
| live update | changed strip: `--accent-soft` background fades out over 1.2 s | after 20 s poll (D2) |

Rules: animate only `transform`/`opacity`; never block input during motion; exit along the entry path. `prefers-reduced-motion: reduce` → all of the above become 120 ms opacity cross-fades, no scale, no slide; the live-update highlight stays (colour, not motion). No looping animation anywhere.

---

## 3. Components

### 3.1 Header (navy band)
- Height 56 (phone) / 64 (desktop). `position: sticky; top: 0`, safe-area top padding in navy. Bottom edge: none (band ends cleanly against `--bg`).
- Left: **wordmark** `NEXT<span>2</span>CARE` (800, 17px, tracking .14em, "2" in `--brand-accent`) + `Planning` (14px `--brand-muted`). Links to the role home. `aria-label="Next2Care Planning, naar start"`.
- Desktop right, in order: role chip (`header.role.*`, outlined pill on band, plus institution name for planners) · NL | EN segmented switch (`button[aria-pressed]`, sets cookie `lang`, reloads in place, keeps scroll) · bell (badge with unread count, max "9+") · account button (initials circle + chevron) opening menu: name, email, role, "Account", "Uitloggen".
- Phone right: NL | EN (compact, 44 targets) · bell · account. Role chip moves into the account menu header and into the page eyebrow.
- Bell opens a popover (desktop, 360 wide) / full-height sheet (phone): last 20 meldingen, unread on `--accent-soft`, each row links to its opdracht; footer link "Alle meldingen" → `/meldingen`. Opening marks visible ones read.
- Skip link "Naar de inhoud" is the first focusable element.

### 3.2 Navigation per role
| Role | Phone (< 1024) | Desktop (≥ 1024) |
|---|---|---|
| zzp | **Bottom tab bar, 4 tabs**: Opdrachten `/zzp` (icon `calendar-check`), Open `/zzp/open` (`search`, badge = new matching count), Uren `/zzp/uren` (`file-clock`, badge = hours to submit), Profiel `/zzp/profiel` (`user`). Beschikbaarheid is reached from Profiel and from a row on `/zzp`. | Same 4 as tabs inside the navy band, under the header row (prototype style, teal underline). |
| planner | Bottom tab bar, 3 tabs: Planning `/planner`, Nieuw `/planner/opdrachten/nieuw` (`plus`), Uren `/planner/uren` (badge = to review). | Tabs in the band: Planning, Uren; "Nieuwe opdracht" is the primary button in the page head. |
| admin | Bottom tab bar, 4: Vandaag `/beheer`, Opdrachten, Aanmeldingen (badge), Meer (sheet listing the rest). | Left rail 232px on `--surface`, three groups: **Dagelijks** (Vandaag, Opdrachten, Aanmeldingen, Uren) · **Relaties** (Instellingen, Zzp'ers, Accounts) · **Beheer** (Logboek, Verwijderverzoeken). Current item: `--accent-soft` bg + 3px accent left edge + `aria-current="page"`. |

Tab bar: 56 + safe-area bottom, `--surface` with 1px top `--line`, translucent only if `prefers-reduced-transparency: no-preference` (`backdrop-filter: blur(20px)`, bg 85%). Icon 24 + label 12/600. Active = accent icon + label; inactive = `--muted`. Never used for actions except planner "Nieuw" (deliberate exception: it is the planner's main job; reviewers accept it).

### 3.3 Opdracht strip (the key component)

Anatomy (all roles): `[4px status edge] [time block] [main] [right column]`.
- **Time block** (mono): line 1 `07:00–15:00` (16/500), line 2 `7,5 u · 30 min pauze` (14 muted). Overnight: line 1 `23:00–07:00`, small `+1` chip (`aria-hidden`, SR text says the next date).
- Desktop: one row, columns `120px | 1fr | auto`. Phone: stacked, order below, padding 12, whole strip is a link to the detail (except buttons, which stop propagation and sit at the bottom right, 44 high).
- Every strip has an `aria-label` sentence in SR date format (copy `a11y.strip.*`).

**Field order per role** (top to bottom on phone; left to right on desktop):

| # | zzp'er (`/zzp/open`, `/zzp`) | Planner (`/planner`) | Admin (`/beheer/opdrachten`) |
|---|---|---|---|
| 1 | **Rate** `€ 42,50 /u` (mono 20/600, right-aligned top on phone; right column on desktop). "Tarief in overleg" if none. | **Time** block | **Time** block |
| 2 | **Time** block (date is in the day rail) | **Functie** (full word, e.g. Verpleegkundige) + **afdeling** | **Instelling · afdeling** |
| 3 | **Functie** | **Fill status** pill (+ Urgent) | **Functie** + status pill (+ Urgent) |
| 4 | **Instelling · afdeling** | **Who**: placed zzp name + chips `BIG gecontroleerd 12 mrt 2026` (only for verpleegkundige), `Eerder hier gewerkt` — or "2 aanmeldingen, Next2Care bevestigt de plaatsing" — or "Nog niemand" | **Who**: placed/offered name, or "3 aanmeldingen" (link to review) |
| 5 | **Address + city** with "Route" link (opens maps in new tab, `rel=noopener`) | **Rate** (mono, muted) | **Rate** (mono) + ⚠ marker `triangle-alert` + "Onder € 38" text when ≤ threshold (B-DBA-7) |
| 6 | **Status** pill (+ Urgent); for an offer: "Geldig tot do 10 dec 18:00" | Hours state when relevant (Uren ingediend → button) | Hours state |
| 7 | **Cancellation one-liner** `zzp.strip.cancelTerms` ("Kosteloos annuleren tot 48 uur vooraf") with "Voorwaarden" link | — | — |
| 8 | **Action**: Aanmelden / Afmelden / Aanbod bekijken / Uren indienen | Action: Bekijken / Uren controleren | Action: Aanmeldingen bekijken / Aanbieden… / Bekijken |

Why this order for the zzp'er: research must-show list puts rate, then time/place, then cancellation terms, then status first. Rate leads because it is the first filter in their head ("tegen een normaal tarief").
Why for the planner: fill status and "who" are the 5-second questions; rate is already known to them.
Never on any strip: free-text task lists, instructions, ratings, scores (B-DBA-5). The per-opdracht note (max 200, arrival info only) shows on the detail page, not the strip.

### 3.4 Planner week view (`/planner`)

Top: week bar `‹  Week 50 · 7–13 dec 2026  ›` + "Vandaag" button + afdeling filter (select, "Alle afdelingen"). Under it **one stat line** (not cards): `23 opdrachten · 18 geplaatst · 2 aangemeld · 3 open, waarvan 1 urgent` with a segmented fill bar (one segment per opdracht, coloured by status, `role="img"` + text equivalent). Each number is a filter link.

Day rail rules:
| Day has | 390 px | 1440 px |
|---|---|---|
| **0 opdrachten** | Compact row 48 high: `ma 7 dec` (rail) · "Geen opdrachten" (muted) · text button "Toevoegen" (prefills date). No empty box. | Same single line, rail 120px; "Opdracht toevoegen voor ma 7 dec" link appears on row hover/focus (always visible to keyboard focus). |
| **1 opdracht** | Day header line (sticky while scrolling that day): `di 8 dec` + summary "1 opdracht · geplaatst". One strip below. | Rail left (`di` / `8` in 20/700 / `dec · wk 50`), one strip right. Rail and strip top-aligned. |
| **6 opdrachten** | Sticky day header: `wo 9 dec · 6 opdrachten · 4 geplaatst · 1 aangemeld · 1 open` + mini fill bar (6 segments). Strips stacked, sorted by start time, then afdeling. Compact strips (2 lines: time + functie/afdeling on line 1; pill + who on line 2). All 6 shown; no "show more". | Rail left with the same summary under the date; 6 strips as a list (table-like alignment: time / functie+afdeling / status / who / rate / action columns aligned across strips via CSS grid subgrid or fixed column widths). Not a card grid. |

Today's rail: date in `--accent`, label "Vandaag". Past days in the current week: strips at full contrast (hours still matter), rail muted.

### 3.5 Admin sign-up review row (`/beheer/aanmeldingen`)

Grouped per opdracht (opdracht strip summary on top as a header: time, date, instelling · afdeling, functie, rate), then one **review row** per sign-up:

```
[Name, 16/600]  [functie codes VPK VIG]                         [Plaatsing bevestigen] [Niet plaatsen]
[chips:] BIG geregistreerd · gecontroleerd 12 mrt 2026 | VOG gezien 3 feb 2026 | KvK gecontroleerd | Eerder hier gewerkt (3×)
[line:] Eigen tarief € 45,00 /u · opdracht € 42,50 /u   · aangemeld 2 dec 14:10
[blocking line, danger, when relevant:] BIG-controle ouder dan 12 maanden. Controleer eerst het BIG-register.  [Naar profiel]
```
- Qualification chips: `--sunk` bg, icon + text, `--ink`. Missing/expired: chip with `circle-alert` icon, text "BIG niet gecontroleerd" / "BIG-controle verlopen" in `--danger` on `--danger-soft`. Never colour only.
- BIG gate (B-CHK-4): for functie Verpleegkundige without valid check, "Plaatsing bevestigen" is disabled with the reason in text right under it (`aria-describedby`), and "Naar profiel" link. Same for overlap ("Dubbele boeking op deze tijd") and unavailable day.
- Rate gap shown as plain text, no colour judgement.
- "Niet plaatsen" opens a small dialog with fixed reasons (`admin.signups.decline.reason.*`), no free text.
- Phone: row stacks; buttons full width, primary on top.

### 3.6 Forms (general)
- Labels above fields, 14/600. Optional fields say "(optioneel)"; required fields are not marked (DBA list bans "verplicht"; form semantics use `required`).
- Inputs 44 high (phone 48), 16px text, radius 10, `--control-line` border, focus: 2px `--accent` outline offset 2.
- Validation inline on blur and on submit; error text under the field in `--danger` with `circle-alert` icon, linked via `aria-describedby`; on submit with errors: error summary box at top (`role="alert"`) listing errors as links to fields, focus moves to it.
- Submit buttons show a spinner + "Bezig…" label and are disabled while pending (double-submit safe, D4).
- Primary action bottom-right on desktop, full width at the bottom on phone (sticky above the tab bar on long forms).

**Opdracht form** (`/planner/opdrachten/nieuw`, also edit, also admin): fields in order: Afdeling (select; prefilled with last used) · Functie (segmented control of 4) · Datum (date, min today) · Begintijd · Eindtijd (time, 15-min step) · Pauze (select: geen, 15, 30, 45, 60 min) · Tarief per uur (€, optioneel; prefilled with institution default/last) · Urgent (switch) · Aankomstinfo (optioneel, max 200, counter; hint `form.opdracht.notes.hint`).
- **Live duration line** directly under the times, `aria-live="polite"`, mono: `07:00 tot 15:00 · 7 u 30 min werktijd (8 u, min 30 min pauze)`. Overnight: `23:00 tot 07:00 (di 8 dec) · 7 u 30 min werktijd`. Invalid states replace the line with the error in `--danger` (> 12 u, equal times, pauze ≥ duur).
- Admin only, under Tarief: rate warning box (`form.opdracht.rateWarning`) when ≤ € 38,00 (config). Does not block.
- Afdeling arrival info (from instellingen) previewed read-only under Afdeling: address, contact, aankomst.
- Footer buttons: "Opdracht plaatsen" (primary, new) / "Wijzigingen opslaan" (edit); after create: toast + "Nog een opdracht" (keeps afdeling, functie, times, rate; clears date) to avoid retyping. Detail page offers "Kopiëren naar andere dag".

**Hours form** (zzp, sheet on phone / dialog on desktop): context strip (read-only) · Begintijd · Eindtijd · Pauze (prefilled with planned values) · live line `7 u 30 min · € 318,75 bij € 42,50 /u` · note `form.hours.intro` · "Uren indienen". If teruggestuurd: planner's note in a `--accent-soft` box at the top, button "Opnieuw indienen".

**Planner hours check**: per row "Akkoord" (primary) and "Terugsturen" → dialog with textarea (max 200, required, hint `planner.hours.return.hint`).

**Cancel dialog** (zzp, planner, admin): title, opdracht summary (time, date, place), **cancellation terms text** (`cancel.terms.*`, from config, version shown), reason as radio group (fixed list; zzp sees: persoonlijke omstandigheden, dubbele boeking, anders; planner/admin see: opdracht vervalt bij instelling, dubbele boeking, anders; admin "namens" sees all four), consequence line (who gets a melding), buttons "Opdracht annuleren" (danger) + "Terug" (secondary, default focus). No free-text reason (B-SEC-10). Not available after hours are submitted (button replaced by text `cancel.blocked.hours`).

### 3.7 Feedback components
- **Empty states**: one sentence what is here + one action or what will happen next. Left-aligned inside the section, no illustration, no big icon. Copy `*.empty`.
- **Error states**: inline (field), section (`role="alert"` box, danger-soft, icon, what went wrong + how to fix + retry button), page (404/403/500: page title + one line + "Naar start"). Never a stack trace, never personal data (B-SEC-9). Offline/sleeping server: banner "Verbinding wordt hersteld…" with retry; Render cold start: loading text after 3 s `common.loading.slow`.
- **Toasts**: bottom-centre, above tab bar (`bottom: 56 + 16 + safe-area`), `--ink` bg / `--bg` text, radius 10, max 1 at a time, 4 s (8 s with an action), `role="status"`. Used for completed actions only; may carry "Ongedaan maken" for reversible ones (afmelden, melding gelezen). Errors are never toasts.
- **Confirm dialogs**: only for irreversible or high-stakes: annuleren, account deactiveren, verwijdering uitvoeren, aanbod aannemen (shows full summary), uren als betaald markeren in bulk. Title is the question, body says the consequence, destructive button says the verb ("Account deactiveren"), cancel is "Terug". Focus trapped, returns to trigger, Esc closes. Phone: bottom sheet. Desktop: centred dialog 480 wide.
- **Back-to-top**: appears after scrolling 2 viewport heights on long lists (`/zzp/open`, `/planner`, `/beheer/opdrachten`, `/beheer/logboek`, privacy/voorwaarden). 44×44 circle, `--surface`, `--shadow-1`, icon `arrow-up`, `aria-label` "Naar boven". Position bottom-right, 16 from edge, above tab bar + safe area. Fades in (`--m-fade`). Moves focus to the skip-link target.
- **Footer**: navy band, `--t-meta`. Line 1: `Next2Care · KvK 94831912 · info@next2care.nl`. Line 2: links Privacy · Voorwaarden · (version). Right (desktop) / last line (phone): "Aangedreven door Branch" → https://branch.nu (`rel="noopener"`). Sits above the tab bar padding on phone.
- **Loading**: text first ("Opdrachten laden…"), then a static skeleton of 3 strips; no shimmer.

---

## 4. Screens

Legend: **P** = primary action. **5 s** = what a new user must be able to tell within 5 seconds. Layout at 390 (phone) and 1440 (desktop, content max 1200).

### 4.1 Shared / public

| Route | Purpose | 390 | 1440 | P | 5 s |
|---|---|---|---|---|---|
| `/login` | Sign in with email + password | Navy top block (wordmark + one line "Opdrachten in de zorg, overzichtelijk geregeld.") then form on `--surface`: E-mail, Wachtwoord (show/hide), Inloggen, "Wachtwoord vergeten?" text (says: vraag Next2Care om een herstellink, no email in v1). Footer. | Split 5/7: left navy panel with wordmark + 3 numbered lines about what the app does (prototype "gate" pattern, left-aligned, not a centred hero); right form 400 wide. | Inloggen | This is Next2Care, I log in here, where to go if I forgot my password. |
| `/uitnodiging/[token]` | Accept invite: set name check, password, terms acknowledgement | Same shell as login. Shows "Je bent uitgenodigd als [rol] bij [instelling]" (no email in URL). Fields: Wachtwoord, Herhaal, terms checkbox. zzp: onboarding text (B-PAGE-5) in a box above the button. Expired token: error state + "Vraag Next2Care om een nieuwe link". | Same split | Account aanmaken | Who invited me, as what, and that I'm independent (zzp). |
| `/wachtwoord-herstellen/[token]` | Set new password | Login shell, 2 fields + rules line (min 10 tekens). | Same | Wachtwoord opslaan | Set a new password, how long it must be. |
| first-login gate (any role, before home) | Terms acknowledgement (B-PAGE-2) | Full-page panel: short text, links to Privacy and Voorwaarden (open in new tab), checkbox, button. | Centred 560 panel (form, not hero) | Verder | I'm confirming I've read the terms. |
| `/privacy`, `/voorwaarden` | Read legal text | 68ch column, "Laatst bijgewerkt [datum]", in-page TOC collapsed at top, back-to-top. Public (no login). | Two columns: sticky TOC 240 + text 68ch | — | Whose statement, last updated, what's in it. |
| `/account` | Password, language, notification mutes | Sections: Gegevens (read-only name/email + "wijzigen via Next2Care" for email), Wachtwoord wijzigen, Taal (NL/EN radio), Meldingen (switch per type, `account.notify.*`), Uitloggen op alle apparaten. | 2 columns: section labels left (240), forms right | per section save | I can change password, language, which meldingen I get. |
| `/meldingen` | All notifications | Day-grouped list, unread first highlight, "Alles gelezen" text button top-right. Each row: icon (status family), text, time, link. | Same, 760 column | Alles als gelezen markeren | What changed and which needs my action. |
| 404 / 403 / 500 | Errors | Page title + one line + "Naar start" | Same | Naar start | It's not my fault, how I get back. |

### 4.2 Admin (Next2Care beheer)

| Route | Purpose | 390 | 1440 | P | 5 s |
|---|---|---|---|---|---|
| `/beheer` | Today and what needs action | Eyebrow "Vandaag · wo 2 dec". **Actie nodig** list first: rows "3 aanmeldingen wachten op bevestiging", "2 urgente opdrachten open", "5 uren wachten op akkoord bij instellingen", "1 verwijderverzoek" (each → filtered page). Then "Vandaag" day list of strips (all instellingen). | Rail + content: stat line (open / urgent / aanmeldingen / uren te factureren) as one row of figures; below 2 columns: left "Actie nodig" (5/12), right today's strips (7/12). Then per-instelling fill table (Instelling, Open, Aangemeld, Geplaatst, Uren open). | Open the top "Actie nodig" item | What needs me today, and are today's opdrachten filled. |
| `/beheer/opdrachten` | All opdrachten, filter, offer, create | Filters in a sheet (Instelling, Status, Functie, Week); week bar; day-grouped strips (admin field order). | Filter bar inline above list; week bar; day rail + strips. "Nieuwe opdracht" top-right. | Nieuwe opdracht | Which opdrachten this week are open/urgent and where. |
| `/beheer/opdrachten/[id]` (detail, also used by planner with fewer actions) | One opdracht: facts, sign-ups, offer, history | Facts block (all strip fields + arrival info + aankomstinfo), status timeline (who did what, when; from audit), Aanmeldingen (review rows), "Aanbieden aan…" (search zzp, shows only matching function + available + no overlap; disabled rows explain why), Annuleren at bottom. | 2 columns: facts + timeline left (7/12), sign-ups / offer right (5/12). | Plaatsing bevestigen or Aanbieden | State, who's in the running, what's blocking. |
| `/beheer/aanmeldingen` | Review sign-ups | Grouped per opdracht (earliest first), review rows (3.5). | Same, 960 column, rows aligned | Plaatsing bevestigen | Who wants which opdracht and are they qualified. |
| `/beheer/instellingen` (+ `/[id]`) | Institutions and afdelingen | List: name, city, # afdelingen, # open. Detail: name, city, max tarief (optioneel), afdelingen (name, address, aankomstinfo, contactpersoon + phone), planners (link to accounts). | Table list; detail 2 col (gegevens / afdelingen). | Instelling toevoegen / Afdeling toevoegen | Which institutions, are their afdelingen complete (address + contact). |
| `/beheer/zzp` (+ `/[id]`) | Zzp'ers and their checks | List: name, functie codes, check status chips (BIG ok/verlopen, VOG gezien), last placement. Detail: profile (read-only own fields: tarief, functies, KvK), **Controles** section: BIG (nummer, resultaat select, gecontroleerd op, door; button "Controleer in BIG-register" ↗), VOG (gezien op, afgiftedatum, door; no upload), KvK / Wtza / diploma checked dates. Placements history. Actions: Gegevens exporteren, Account deactiveren. | Table with sortable columns; detail 2 col (profiel / controles). | Controle vastleggen | Who can be placed as what, which checks expire soon. |
| `/beheer/accounts` | Invites, links, deactivate, reset | Segmented: Actief / Uitgenodigd / Gedeactiveerd. Row: name, role chip, instelling, last login. "Uitnodigen" form (sheet): role, instelling (planner), name, email → result panel with the link + "Link kopiëren" + expiry ("geldig tot ..."). Row menu: Herstellink maken, Deactiveren, Heractiveren. | Table + right-side panel for the invite result | Uitnodigen | Who has access, which invites are pending, how to share a link. |
| `/beheer/uren` | Approve-state overview, invoiced/paid, CSV | Month bar; filter Instelling; rows per opdracht with hours, status pill; bulk select → "Markeer als gefactureerd" / "Markeer als betaald". "CSV exporteren" with personal-data warning dialog. | Table: Datum, Zzp'er, Instelling, Uren, Tarief, Bedrag, Status; totals row; bulk bar sticky bottom. | CSV exporteren | What's approved, invoiced, paid this month; totals. |
| `/beheer/logboek` | Audit log | Filter (type, persoon, periode); day-grouped entries: time (mono), who, what, old → new. Read-only. | Table, 4 columns, diff column mono. | — (filter) | Who changed what and when. |
| `/beheer/verwijderverzoeken` | Process deletion requests | Rows: name, role, requested on, what will be kept (fiscal) vs erased. Buttons: Gegevens exporteren, Verwijdering uitvoeren (confirm dialog). | Table | Verwijdering uitvoeren | Who asked, what happens to their data. |

### 4.3 Planner

| Route | Purpose | 390 | 1440 | P | 5 s |
|---|---|---|---|---|---|
| `/planner` | Week overview + fill status | Eyebrow `Planner · [Instelling]`; title "Planning"; week bar; stat line + fill bar; day rail (3.4). | Same, 1200 wide; "Nieuwe opdracht" button in page head right. | Nieuwe opdracht | How full is this week, what is open or urgent, who's coming. |
| `/planner/opdrachten/nieuw` | Create opdracht | Single column form (3.6), sticky "Opdracht plaatsen" at bottom. | Form 640 left; right column: live preview of the strip as the zzp'er will see it (rate first) + afdeling arrival info. | Opdracht plaatsen | What I'm asking for, and how a zzp'er will see it. |
| `/planner/opdrachten/[id]` | Opdracht detail, edit, cancel | Facts, status, who (name + BIG date + eerder hier gewerkt), sign-up count with "Next2Care bevestigt de plaatsing", timeline, Bewerken, Annuleren. | 2 columns like admin detail, no offer/confirm controls. | Bewerken (if open) / Uren controleren (if submitted) | Is it filled, by whom, anything I need to do. |
| `/planner/uren` | Approve or return hours | List per week of submitted hours: strip summary + planned vs ingediend (diff highlighted in text "30 min langer dan gepland"), Akkoord / Terugsturen. Tabs: Wacht op akkoord / Afgehandeld. | Table rows with inline buttons; diff column. | Akkoord | Which hours wait for my akkoord, and do they match the plan. |

### 4.4 Zzp'er (phone first, one hand: primary buttons in the bottom half, 48 high)

| Route | Purpose | 390 | 1440 | P | 5 s |
|---|---|---|---|---|---|
| `/zzp` | Mijn opdrachten: today/next, offers, hours to do | Title "Hoi [voornaam]". Sections in order, each hidden when empty except the first: **Vandaag / Eerstvolgende** (one big strip with address + Route + contact for arrival) · **Aanbiedingen** (strips with "Bekijken" → accept sheet showing all must-shows + cancel terms; "Aannemen" / "Afwijzen", no penalty text `zzp.offer.noPenalty`) · **Uren indienen** (past placed opdrachten without hours) · **Komende opdrachten** (day-grouped) · **Aanmeldingen in afwachting** (with Afmelden). Row link "Beschikbaarheid doorgeven". | Center column 760; same order. | the first action in the list (Uren indienen / Bekijken) | Where I'm going next, and whether something waits for me. |
| `/zzp/open` | Matching open opdrachten | Filter chips row (horizontal scroll): Functie (only own), Instelling, Periode (deze week / volgende week / alles), "Alleen urgent". Day-grouped strips (zzp order, rate first). Days with nothing are skipped. Unavailable days: strips shown muted with "Je staat op niet beschikbaar", button disabled with reason. | 2 columns: filters as a left panel (280), list right (max 760). | Aanmelden | What's open for me, the rate, when and where. |
| `/zzp/beschikbaarheid` | Mark unavailable days (optional) | Intro says filling it in is optional (B-DBA-4, `zzp.avail.lead`). 5-week calendar grid (7 cols, day toggles 44+ high): default "beschikbaar", tap → "niet beschikbaar" (pattern + label, not colour only). Days with a placement: underline + "opdracht" label, cannot be toggled (explain). | Same calendar, 640 wide, explanation right. | (toggle saves instantly, toast) | Which days I said I'm not available; it's optional. |
| `/zzp/uren` | Hours and payment status | Month bar; per opdracht row: date, instelling, hours, bedrag, status pill (ingediend / akkoord / teruggestuurd / gefactureerd / betaald + date). Teruggestuurd rows on top with the note and "Aanpassen". Month total line. | Table. | Uren indienen (if any open) | What I submitted, what's approved, what's paid and when. |
| `/zzp/profiel` | Own details, rate, KvK, export, deletion | Sections: Mijn gegevens (naam, telefoon), **Mijn uurtarief** (€, own), Functies (checkboxes; change triggers check by Next2Care, explained), KvK-nummer, Controles (read-only dates: "BIG gecontroleerd op ...", "VOG gezien op ..."), Beschikbaarheid link, Ondernemerschap box (B-PAGE-5 text), Mijn gegevens downloaden (JSON), Account verwijderen aanvragen (confirm). | 2 col: labels left, fields right. | Opslaan | My rate and details are mine and correct; how to get or delete my data. |

---

## 5. Formatting rules (all screens)

- Dates visible: `ma 7 dec` (rail/strip), `maandag 7 december 2026` (detail head). EN: `Mon 7 Dec`, `Monday 7 December 2026`. 24-hour time in both languages. Timezone Europe/Amsterdam, never shown.
- Times `07:00–15:00` visible (en dash, no spaces). SR text via `aria-label`/visually-hidden: "maandag 7 december, 07:00 tot 15:00" (B-A11Y-5); see `a11y.*` keys. Overnight: "maandag 7 december 23:00 tot dinsdag 8 december 07:00".
- Money: NL `€ 42,50`, EN `€42.50`; per hour `/u` (`/h`); SR "42 euro 50 per uur". Use `Intl.NumberFormat(locale, {style:'currency',currency:'EUR'})`.
- Hours: `7,5 u` short, `7 u 30 min` in forms and lines; EN `7.5 h`, `7 h 30 min`.
- Names: first + last; never email in lists except `/beheer/accounts`.
- No personal data in URLs (ids only), page titles or toasts beyond first name (B-SEC-9).
- `<html lang>` follows the language cookie; `<title>`: "[Page] · Next2Care Planning".

---

## 6. Open points for the Chief (challenges to decisions)

| # | Point | Why | Proposal |
|---|---|---|---|
| Q1 | No zzp location in the data model, so no distance on strips | Research must-show #2 (Zorgbord shows travel distance) | v1: address + "Route" link (spec 3.3). v1.1: optional 4-digit postcode on the zzp profile, distance in km computed server-side, never shown to others. |
| Q2 | No field for cancellation terms or payment term | Must-show #3/#4; court case on unannounced penalties; strip and cancel dialog need the text | Add `settings.cancelTerms { hoursFree, textNl, textEn, version }` and `settings.paymentTermDays`; snapshot the terms version on placement. Owner/lawyer fills the real text; copy keys use `{hours}` until then. |
| Q3 | €38 warning is admin-only (B-DBA-7) but the planner types the rate | The person setting the rate never sees the risk | Show planner a neutral line "Tarieven op of onder € 38 vallen onder het rechtsvermoeden; Next2Care neemt contact op" or let only admin set/confirm rates. Legal to choose. |
| Q4 | Per-opdracht `notes` overlaps with afdeling `arrivalInfo` | Free text on an opdracht invites instructions (B-DBA-5) | Keep max 200 with the hint, or drop `notes` and use afdeling arrival info only. |
| Q5 | `router.refresh()` polling every 20 s | Can reset open forms/sheets and steal focus | Keep form state client-side, skip refresh while a dialog/sheet is open or a field has focus. |
