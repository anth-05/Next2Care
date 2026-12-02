# Brief: Next2Care Planning, van prototype naar echt systeem

Owner: Anthony (Branch). Client: Next2Care (bemiddeling zorg-zzp'ers, Almere, KvK 94831912, contact Jay Burke, info@next2care.nl).
Chief: Genisis. Started 2026-12-02.

## Goal
Turn the working prototype (`prototype/next2care-planning.html`, tested, 84 checks) into the real production system in this repo:
Next.js 15 + MongoDB, own login (email + password), role-based access enforced on the server, ready to deploy on Render.

## What the system must do (from the planning doc, sections 1-10)
- Three roles: Next2Care beheerder (admin), planner per zorginstelling, zzp'er. Each sees only their own data.
- Planner: create, edit, open up, cancel shifts per institution/department; confirm or return worked hours.
- Zzp'er: personal overview (scheduled, open, hours, availability), sign up for / withdraw from matching open shifts, enter hours.
- Next2Care: dashboard of all institutions and zzp'ers, approve/reject sign-ups, assign directly, unassign, accounts and invites, hours export (CSV) per month.
- Live updates (changes visible without refresh) and notifications (in-app + e-mail) on new shift, sign-up, approval, rejection, change, cancellation, hours.
- Audit log of every change.
- Human-error safeguards from the prototype: no past dates, >12 h and equal start/end refused, break >= shift refused, double booking incl. across midnight blocked, unavailable days respected, cancel only before hours, cancel reason, double-submit protection.

## Success (definition of done for this round)
1. Owner can deploy to Render with only env vars (MONGODB_URI, AUTH_SECRET, mail settings) and a first admin account.
2. Every role works end to end against a real MongoDB; automated tests prove the happy and sad flows and that no role can read or change another's data via the API.
3. UI in Next2Care house style (navy #0F1322), Dutch first with English, phone-first, passes the anti-AI and accessibility review.
4. Legal must-haves present (privacy statement, cookie approach, processor notes, Wet DBA-aware wording), owner's legal to-do list written.

## Constraints
- No patient data anywhere (only department + function).
- Data in the EU (Atlas EU region, Render Frankfurt).
- No fake data shipped to production; demo/sample data only behind an explicit seed command.
- House standards: NL default + EN switch, back-to-top on long pages, footer "Aangedreven door Branch" -> https://branch.nu.
- Keep the existing static client demo on Render working (render.yaml service `next2care-demo`).

## Out of scope this round (version 2 list)
Native apps, SMS/WhatsApp, invoicing/payroll, integration with institution roster software (Nedap ONS etc.), document upload (BIG/VOG files), automatic matching.
