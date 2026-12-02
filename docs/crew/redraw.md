# Redraw: back to the requirements (2026-12-02)

Genisis (Chief). Trigger: client feedback from Jay (WhatsApp, 2 Dec 2026 18:12) + owner instruction: "take it back to all the requirements and redraw"; "what is sent before this is a must" (Jay's feedback is a hard requirement).

## Root cause (why we redraw)
1. We styled from the prototype (teal + status colours) instead of from next2care.nl. The site is deep navy, cream text and sand-gold; our teal and bright status pills are the "neon" Jay rejects.
2. We grew the admin into 11 menu items. Jay is planner and owner in one person; he needs one clear overview, not a back office.
3. We made zzp'ers invite-only. Jay wants zzp'ers to create their own account with their own name.
4. We made the zzp'er flow four different actions (aanmelden, intrekken, aanbod aannemen, aanbod afslaan). Jay wants two: **Bevestigen** or **Afwijzen**.
Lesson (added to decisions): the client's own site is the brand source, not our prototype; the owner's words beat legal-preferred jargon in UI labels unless a lawyer says otherwise.

## Requirements matrix (all are musts)

| # | Requirement (source) | Today | Redraw |
|---|---|---|---|
| R1 | Live planning per zorginstelling and per zzp'er (brief) | Built, 20 s refresh | Keep |
| R2 | Own accounts for planners, zzp'ers and Next2Care (brief) | Built, invite-only | Planners + admins by invite; **zzp'ers sign up themselves** (R12) |
| R3 | Planners enter, change and open up diensten directly (brief) | Built | Keep, simpler form (one screen) |
| R4 | Open diensten automatically visible to available zzp'ers (brief) | Built, matched on functie + availability | Keep |
| R5 | Zzp'ers see available diensten and sign up; Next2Care approves (brief) | Built | Merged into R14: "Bevestigen" on an open dienst = aanmelding, Jay approves |
| R6 | Personal overview per zzp'er: ingepland, open, gewerkte uren, beschikbaarheid (brief) | Built over 5 pages | One home screen with these four blocks |
| R7 | Changes, assignments and cancellations directly visible to the people involved (brief) | Built (in-app) | Keep; e-mail later |
| R8 | Manage sign-ups, approvals and changes (brief) | Built over 3 admin pages | One "Te doen" list on Jay's home |
| R9 | Overview of worked hours and planned diensten (brief) | Built | Keep; hours per month with export |
| R10 | Automatic notifications for new diensten and changes (brief) | Built (in-app bell) | Keep |
| R11 | Clear dashboard for Next2Care with all zorginstellingen and zzp'ers (brief) | Built, 11 menu items | **5 items**: Overzicht, Planning, Mensen, Uren, Instellingen |
| R12 | Zzp'ers set their own name and create their own account (Jay) | Missing | New public page "Account aanmaken" (linked from the site's "Aanmelden als zzp'er"); account waits for Jay's approval before diensten are visible |
| R13 | Zzp'er only sees the diensten Jay (Next2Care) put in for them (Jay) | Partly: all open matching diensten | Zzp'er sees: diensten offered to them + open diensten that match; nothing else |
| R14 | Zzp'er can **Bevestigen** or **Afwijzen** each dienst (Jay) | Four different actions | Two buttons on every dienst. Offered → Bevestigen = placed. Open → Bevestigen = aanmelding (Jay approves). Afwijzen hides it / declines the offer |
| R15 | Much clearer ("overzichtelijker") for Jay as planner and owner (Jay) | Dense, many pages | Home answers in 5 seconds: what needs me today, what's unfilled this week |
| R16 | Clear for the zzp'er (Jay) | Many tabs | 3 tabs: Diensten, Uren, Profiel |
| R17 | Professional house style like next2care.nl, no neon (Jay + owner) | Teal + bright pills | Site tokens below; status in cream/gold/muted tones with text labels |

## Design system taken from next2care.nl (measured in the browser, 2 Dec 2026)
- Background navy `#0F1322`, alternate band `#151A2D`, deepest `#0B0E1A` (footer), card `rgba(21,26,45,.94)`.
- Text cream `#F5F0E6`, muted `#A8AEC0`; hairlines cream at 10-18% opacity.
- Accent sand-gold `#C4A47C` (hover `#D9BF99`), text on gold `#12152A`.
- Type: Poppins 400/500/700; h1 57/64 -0.02em, h2 41/46, h3 28/31; body 17/28; nav 15.
- Pill buttons radius 999 px: primary gold, secondary outlined cream 18%. Cards radius 14-18 px, no shadows.
- Eyebrow: small uppercase gold label with a short gold line before it. Gold highlight on key words in headings.
- Logo: gold heart-with-plus + "NEXT2CARE" wordmark with gold "2" (file `public/next2care-logo.png`, copied from the site).
- Status without neon: Open = gold outline; Aangemeld = cream outline; Bevestigd/Geplaatst = solid gold; Uren = muted slate; Geannuleerd = muted rose text + strike. Always icon + word.

## New structure
**Jay (Next2Care)**: Overzicht (Te doen + deze week + per instelling) · Planning (week, all instellingen, add dienst) · Mensen (zzp'ers incl. new sign-ups to approve, instellingen, planners) · Uren (month, approve, factureren/betaald, export) · Instellingen (voorwaarden, logboek, privacy requests).
**Planner**: Planning (week of own instelling, add dienst) · Uren.
**Zzp'er**: Diensten (Voor jou: offered + open matching, each with Bevestigen/Afwijzen; Mijn diensten: confirmed, next first) · Uren · Profiel (incl. beschikbaarheid).
**Public**: Inloggen · Account aanmaken (zzp'er) · Wachtwoord vergeten via Jay.

## Open questions for Jay (do not block the build)
1. Wording: Jay says "diensten"; the legal check advised "opdracht" (Wet DBA). **Owner decision 2026-12-02 21:21: keep in mind.** The app uses "dienst" as Jay does, the zzp'er's free choice stays visible (Bevestigen/Afwijzen), and this stays on the owner's legal to-do list until Jay's lawyer has confirmed it. All UI wording comes from the i18n files, so switching to "opdracht" later is one text change, not a rebuild.
2. Should a zzp'er's "Bevestigen" on an open dienst be final (first come, first served) or wait for Jay? Default now: waits for Jay (original requirement R5).
