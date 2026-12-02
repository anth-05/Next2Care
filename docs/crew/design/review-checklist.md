# Review checklist: Next2Care Planning v1

For the Chief (Genisis) and Art director at review (D6 step 3). Check every screen at **390×844** and **1440×900**, light and dark, NL and EN. Source of truth: `ui-spec.md`, `copy.nl-en.md`, legal gate 3.
Mark each line ✔ / ✘ + screen + note. Any ✘ in sections 2, 4 or 5 blocks release.

## 1. Five-second test (per role)

Show the screen for 5 s to someone who hasn't seen it, then ask. Pass = they answer without guessing.

| Role · screen | Must be able to say |
|---|---|
| zzp · `/zzp` (390) | Where and when my next opdracht is; whether an offer or hours wait for me. |
| zzp · `/zzp/open` (390) | The rate, date + time, place, and how to sign up for the top opdracht; what cancelling costs. |
| zzp · `/zzp/uren` (390) | Which hours are approved, invoiced, paid (and when). |
| planner · `/planner` (1440 + 390) | How full this week is; which opdrachten are open or urgent; who is coming on a given day and if they worked here before. |
| planner · `/planner/uren` | Which hours wait for my akkoord and whether they match the plan. |
| admin · `/beheer` (1440 + 390) | What needs me now (sign-ups, urgent open, hours, deletions); whether today is filled. |
| admin · `/beheer/aanmeldingen` | Who signed up for what, and whether they're qualified (BIG date, VOG, eerder hier). |
| all · `/login` | This is Next2Care; I log in here; what to do if I forgot my password. |

## 2. Wet DBA wording and flow (blocking)

- [ ] No word from the don't list on any screen, toast, notification, email, page title or aria-label, NL and EN. Grep the built `messages/*.json` and `src/` for: `rooster|inroost|inplan|indel|dienst|toewij|inzet|medewerk|personeel|team|werkgever|leidinggev|salaris|loon|cao|verlof|ziekmeld|inklok|aanwezig|beoordel|verplicht|je moet|verwacht` and `roster|shift|assign\b|assigned|deploy|employee|staff|employer|manager|salary|wage|clock in|attendance|must|required` (exceptions only: legal rate warning "arbeidsovereenkomst/employment", `required` as an HTML attribute, "dienst-opdracht" if a planner field needs it).
- [ ] No booking without the zzp'er's own click: admin action reads "Aanbieden aan [naam]"; status goes to "Aangeboden" until the zzp'er taps "Opdracht aannemen" (B-DBA-2).
- [ ] Admin confirms a sign-up with "Plaatsing bevestigen", not "goedkeuren" (B-DBA-3).
- [ ] zzp'er can withdraw a pending sign-up and decline an offer; no penalty, score, counter or warning about it anywhere (B-DBA-1). `zzp.offer.noPenalty` visible on the offer sheet.
- [ ] Availability is presented as optional; no minimum, no "vaste dagen" (B-DBA-4).
- [ ] Opdracht shows only afdeling, functie, datum/tijd, adres, aankomst/contact, rate. No task lists, dress code, instructions, ratings (B-DBA-5). Aankomstinfo field has the hint and max 200.
- [ ] Rate shown on every zzp strip before sign-up; "Mijn uurtarief" on profile (B-DBA-6).
- [ ] Rate ≤ € 38,00 (config) shows the warning text to admin; posting is not blocked (B-DBA-7).
- [ ] Hours: "Uren indienen" by the zzp'er; planner "Akkoord" / "Terugsturen" with note; no clock-in, no live timer (B-DBA-8).
- [ ] Cancel dialog shows the cancellation terms text + version; fixed reasons only, no free text; no automatic sanction (B-DBA-9, B-SEC-10).
- [ ] zzp onboarding text (B-PAGE-5) on invite and profile, unchanged wording.
- [ ] BIG gate: verpleegkundige cannot be offered/placed without a check ≤ 12 months; reason shown in text; planner sees only "BIG gecontroleerd [datum]" (B-CHK-4).

## 3. Anti-AI / anti-template

- [ ] The overdrachtsbord idea is visible: day rail, strips with a status edge, mono times. Remove it mentally: if the screen still looks like any SaaS dashboard, it fails.
- [ ] No gradients, gradient text, glow, purple/blue default palette, glass over content.
- [ ] No centred hero, no "Welkom bij…", no marketing block inside the app.
- [ ] No identical card grid; at most one stat line (on `/beheer`, `/planner`); no card inside a card; strips are bordered rows, not floating shadowed cards.
- [ ] No emoji icons; one icon set (Lucide), one stroke width.
- [ ] Copy is specific (real nouns: opdracht, afdeling, uren), short sentences, no "naadloos/seamless/elevate/unlock/transform/ontdek", max one em dash per screen.
- [ ] Empty states say what will appear and what to do; no illustration, no "Oeps".
- [ ] Every number has a unit or label; no decorative numbers.

## 4. Apple HIG + craft checks

- [ ] Touch targets ≥ 44×44 on phone (buttons, tab bar, day toggles, NL|EN, bell, filter chips, checkbox rows); desktop small buttons ≥ 32 high with ≥ 8 gap; nothing under 24×24.
- [ ] One primary (filled teal) button per view; destructive in danger colour, verb-named.
- [ ] Type scale: only the 5 sizes + mono + figure from spec 2.3; nothing under 12px; max 3 weights per screen; headings tighter tracking, body 0.
- [ ] Body text blocks 45–75ch (privacy/voorwaarden 68ch; lead paragraphs ≤ 68ch).
- [ ] Spacing on 8-pt grid; padding inside a strip ≤ gap between groups; sections separated by space, not boxes.
- [ ] Radii from the family 6/10/16/20 + pill; concentric (inner = outer − padding).
- [ ] Shadows only on menus, popovers, toasts, dialogs, sheets, back-to-top.
- [ ] Wayfinding: active tab/rail item marked (shape + colour + `aria-current`); every detail page has a back link with the parent's name.
- [ ] States exist for every control: default, hover, pressed (scale .97 on pointer-down), focus-visible, disabled (with reason text where it blocks), loading ("Bezig…").
- [ ] Motion: transform/opacity only; sheets/dialogs open from their trigger and close the same way; nothing blocks input; reduced-motion = short cross-fades, no scale/slide.
- [ ] Safe areas: header and tab bar respect `env(safe-area-inset-*)`; toast and back-to-top sit above the tab bar.
- [ ] No horizontal scroll at 320 / 390; tables become stacked rows or scroll inside their own container with a visible hint.
- [ ] Inputs are 16px (no iOS zoom); correct `inputmode` (decimal for rates, numeric for KvK), `autocomplete` on login fields.
- [ ] No grey text on a coloured background (status soft fills use their own dark text colour; band uses `--brand-muted` only on navy).
- [ ] Dark mode: every screen checked, no white flashes, pills readable.
- [ ] Live update (20 s poll) keeps scroll, focus and form input; changed strip gets the brief highlight.

## 5. Accessibility (WCAG 2.1 AA, B-A11Y-1..5) (blocking)

- [ ] Contrast: body text ≥ 4.5:1, large ≥ 3:1, control borders and focus ring ≥ 3:1, in light and dark (token table in spec 2.1/2.2; spot-check with a tool).
- [ ] Status never by colour alone: icon shape + text label on every pill and strip; cancelled also struck through.
- [ ] Keyboard: full flow per role without a mouse; logical order; skip link first; visible 2px focus ring; Esc closes dialogs/sheets/menus; focus trapped in dialogs and returned to the trigger.
- [ ] Every field has a visible `<label>`; optional marked "(optioneel)"; errors in text under the field, linked via `aria-describedby`; error summary on submit gets focus.
- [ ] Live regions: toasts `role="status"`, error summary `role="alert"`, duration line and live-update notice `aria-live="polite"`; not chatty (no announcement on every poll when nothing changed).
- [ ] Dates/times have SR text "maandag 7 december, 07:00 tot 15:00" (EN "Monday 7 December, 07:00 to 15:00"); `+1` chip hidden from SR; strips have a full-sentence `aria-label`.
- [ ] `<html lang>` switches with NL|EN; page `<title>` per screen "[Pagina] · Next2Care Planning".
- [ ] Zoom 200% and 320px width: no loss of content or function; text spacing override doesn't clip.
- [ ] Icons that act as buttons have `aria-label` (bell with unread count, account, back-to-top, week arrows); decorative icons `aria-hidden`.
- [ ] Fill bar and status counts have a text equivalent (`a11y.fillBar`).
- [ ] External links (BIG-register, Route, Branch) announce "opent in nieuw tabblad" and use `rel="noopener"`.

## 6. Privacy and legal surface

- [ ] Footer on every page: Next2Care · KvK 94831912 · info@next2care.nl, Privacy, Voorwaarden, "Aangedreven door Branch" → https://branch.nu.
- [ ] Privacy linked on login and invite screens; terms acknowledgement at first login with the exact checkbox text.
- [ ] No personal data in URLs, page titles, toasts (first name only) or error pages; notification e-mail variants carry only a date (B-SEC-9).
- [ ] No BSN, no free-text health fields; return-hours note has the "geen cliënt- of gezondheidsinformatie" hint.
- [ ] CSV export shows the personal-data warning and is logged.
- [ ] Network tab: no request to Google or any third-party origin (fonts self-hosted).
- [ ] Data download and deletion request reachable from `/zzp/profiel` (and `/account` for other roles).

## 7. Must-show lists (research)

- [ ] zzp strip before sign-up: rate · date + times + break · functie · instelling/afdeling · address + route · status · cancellation terms. (Distance: see open question in spec handoff.)
- [ ] zzp sees sign-up status (aangemeld → geplaatst / niet geplaatst + reason) and payment status with dates.
- [ ] Planner sees fill status per day and week at a glance, BIG check date and "Eerder hier gewerkt" on the placed zzp'er, and planned vs submitted hours.
- [ ] Planner never retypes: last afdeling/functie/rate prefilled, "Nog een opdracht", "Kopiëren naar andere dag".
