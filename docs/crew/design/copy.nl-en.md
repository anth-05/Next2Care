# Copy: Next2Care Planning v1 (NL + EN)

Copywriter, 2026-12-02. Every user-facing string. Keys are dot.notation per screen; coders put them in `messages/nl.json` and `messages/en.json` as-is.
Placeholders: `{name}`. Plurals: ICU `{count, plural, one {…} other {…}}`. Dates/times/money are formatted by code (ui-spec section 5), not written into strings.

## Rules for anyone adding a string
- Tone: warm, direct, plain Dutch with je/jij. Short sentences. English is natural, not a word-for-word copy.
- Buttons start with a verb ("Opdracht plaatsen", "Uren indienen"). Exception: "Akkoord" (fixed term from B-DBA-8) and "Terug".
- Errors: what went wrong + how to fix. No "sorry", "oeps", "helaas". No blame.
- DBA word list (legal gate 3) in NL **and** EN. Use: opdracht/assignment, aanbieden/offer, plaatsing bevestigen/confirm placement, uren indienen/submit hours, opdrachtgever/client, zorgprofessional or zzp'er/professional or freelancer, tarief/rate. Never: rooster, inroosteren, inplannen, indelen, dienst (to a zzp'er), toewijzen, inzetten, medewerker, personeel, team, werkgever, leidinggevende, salaris, loon, cao, verlof, ziekmelden, inklokken, aanwezigheid, beoordeling, verplicht, je moet, verwacht. EN never: roster, schedule staff, shift (to a freelancer), assign, deploy, employee, staff, team member, employer, manager, salary, wage, leave, call in sick, clock in, attendance, performance review, must, required.
- Banned AI phrasing: naadloos, seamless, elevate, unlock, transform, empower, "in de snelle wereld van", "ontdek", "revolutionair", stacks of em dashes. One em dash per screen at most; prefer a full stop.
- Notifications carry minimal data (B-SEC-9): no names of other people, no addresses, no rates in e-mail. In-app may name date, functie and instelling (behind login).

---

## common (used everywhere)

| Key | NL | EN |
|---|---|---|
| common.appName | Next2Care Planning | Next2Care Planning |
| common.skipLink | Naar de inhoud | Skip to content |
| common.loading | Laden… | Loading… |
| common.loading.slow | Dit duurt langer dan normaal. De server wordt wakker, dat kan een halve minuut duren. | This is taking longer than usual. The server is waking up, which can take half a minute. |
| common.saving | Bezig… | Working… |
| common.save | Opslaan | Save |
| common.saveChanges | Wijzigingen opslaan | Save changes |
| common.back | Terug | Back |
| common.close | Sluiten | Close |
| common.edit | Bewerken | Edit |
| common.view | Bekijken | View |
| common.undo | Ongedaan maken | Undo |
| common.retry | Opnieuw proberen | Try again |
| common.copyLink | Link kopiëren | Copy link |
| common.copied | Link gekopieerd | Link copied |
| common.optional | (optioneel) | (optional) |
| common.today | Vandaag | Today |
| common.tomorrow | Morgen | Tomorrow |
| common.week | Week {n} | Week {n} |
| common.prevWeek | Vorige week | Previous week |
| common.nextWeek | Volgende week | Next week |
| common.prevMonth | Vorige maand | Previous month |
| common.nextMonth | Volgende maand | Next month |
| common.perHour | /u | /h |
| common.rateUnknown | Tarief in overleg | Rate to be agreed |
| common.hoursShort | {h} u | {h} h |
| common.breakMin | {m} min pauze | {m} min break |
| common.noBreak | geen pauze | no break |
| common.nextDay | +1 | +1 |
| common.route | Route | Directions |
| common.backToTop | Naar boven | Back to top |
| common.offline | Geen verbinding. We proberen het opnieuw zodra je weer online bent. | No connection. We'll try again as soon as you're back online. |
| common.updated | Bijgewerkt | Updated |
| common.lastUpdated | Laatst bijgewerkt {date} | Last updated {date} |

### Functies (fixed list)
| Key | NL | EN | Code |
|---|---|---|---|
| function.verpleegkundige | Verpleegkundige | Registered nurse | VPK |
| function.vig | Verzorgende IG | Certified carer (VIG) | VIG |
| function.helpende | Helpende | Care assistant | HLP |
| function.begeleider | Begeleider | Support worker | BGL |

### Statuses (pill labels)
| Key | NL | EN |
|---|---|---|
| status.open | Open | Open |
| status.urgent | Urgent | Urgent |
| status.aangemeld | Aangemeld | Signed up |
| status.aangeboden | Aangeboden | Offered |
| status.geplaatst | Geplaatst | Placed |
| status.urenIngediend | Uren ingediend | Hours submitted |
| status.urenAkkoord | Uren akkoord | Hours approved |
| status.teruggestuurd | Teruggestuurd | Returned |
| status.gefactureerd | Gefactureerd | Invoiced |
| status.betaald | Betaald | Paid |
| status.geannuleerd | Geannuleerd | Cancelled |

### Roles (header chip)
| Key | NL | EN |
|---|---|---|
| header.role.admin | Next2Care beheer | Next2Care admin |
| header.role.planner | Planner · {institution} | Planner · {institution} |
| header.role.zzp | Zzp'er | Freelancer |

---

## header, nav, footer

| Key | NL | EN |
|---|---|---|
| header.home | Next2Care Planning, naar start | Next2Care Planning, go to start |
| header.lang.label | Taal | Language |
| header.lang.nl | NL | NL |
| header.lang.en | EN | EN |
| header.bell | Meldingen | Notifications |
| header.bell.unread | {count, plural, one {# nieuwe melding} other {# nieuwe meldingen}} | {count, plural, one {# new notification} other {# new notifications}} |
| header.bell.empty | Nog geen meldingen. Nieuwe opdrachten en wijzigingen verschijnen hier. | No notifications yet. New assignments and changes show up here. |
| header.bell.all | Alle meldingen | All notifications |
| header.account | Account | Account |
| header.account.menu | Accountmenu | Account menu |
| header.logout | Uitloggen | Log out |
| nav.zzp.mine | Opdrachten | Assignments |
| nav.zzp.open | Open | Open |
| nav.zzp.hours | Uren | Hours |
| nav.zzp.profile | Profiel | Profile |
| nav.planner.planning | Planning | Planning |
| nav.planner.new | Nieuw | New |
| nav.planner.hours | Uren | Hours |
| nav.admin.today | Vandaag | Today |
| nav.admin.opdrachten | Opdrachten | Assignments |
| nav.admin.signups | Aanmeldingen | Sign-ups |
| nav.admin.hours | Uren | Hours |
| nav.admin.institutions | Instellingen | Care organisations |
| nav.admin.zzp | Zzp'ers | Freelancers |
| nav.admin.accounts | Accounts | Accounts |
| nav.admin.log | Logboek | Activity log |
| nav.admin.deletions | Verwijderverzoeken | Deletion requests |
| nav.admin.more | Meer | More |
| nav.admin.group.daily | Dagelijks | Daily |
| nav.admin.group.relations | Relaties | Relations |
| nav.admin.group.admin | Beheer | Admin |
| footer.colophon | Next2Care · KvK 94831912 · info@next2care.nl | Next2Care · Chamber of Commerce 94831912 · info@next2care.nl |
| footer.privacy | Privacy | Privacy |
| footer.terms | Voorwaarden | Terms |
| footer.poweredBy | Aangedreven door Branch | Powered by Branch |

---

## auth: /login, /uitnodiging, /wachtwoord-herstellen, terms gate

| Key | NL | EN |
|---|---|---|
| login.title | Inloggen | Log in |
| login.tagline | Opdrachten in de zorg, overzichtelijk geregeld. | Care assignments, clearly arranged. |
| login.point1 | Zie open opdrachten met tarief, tijd en adres. | See open assignments with rate, time and address. |
| login.point2 | Meld je aan wanneer het jou uitkomt. | Sign up when it suits you. |
| login.point3 | Dien je uren in en volg je betaling. | Submit your hours and track payment. |
| login.email | E-mailadres | Email address |
| login.password | Wachtwoord | Password |
| login.showPassword | Wachtwoord tonen | Show password |
| login.hidePassword | Wachtwoord verbergen | Hide password |
| login.submit | Inloggen | Log in |
| login.forgot | Wachtwoord vergeten? | Forgot your password? |
| login.forgot.help | Vraag Next2Care via info@next2care.nl om een herstellink. Die is 1 uur geldig. | Ask Next2Care at info@next2care.nl for a reset link. It's valid for 1 hour. |
| login.error.invalid | E-mailadres of wachtwoord onjuist. Controleer beide en probeer het opnieuw. | Email address or password is incorrect. Check both and try again. |
| login.error.locked | Te veel pogingen. Probeer het over 15 minuten opnieuw, of vraag Next2Care om een herstellink. | Too many attempts. Try again in 15 minutes, or ask Next2Care for a reset link. |
| login.error.inactive | Dit account is niet actief. Neem contact op met Next2Care via info@next2care.nl. | This account isn't active. Contact Next2Care at info@next2care.nl. |
| login.error.emailEmpty | Vul je e-mailadres in. | Enter your email address. |
| login.error.passwordEmpty | Vul je wachtwoord in. | Enter your password. |
| invite.title | Maak je account aan | Create your account |
| invite.intro.zzp | Next2Care heeft je uitgenodigd als zzp'er. Kies een wachtwoord om te beginnen. | Next2Care has invited you as a freelancer. Choose a password to get started. |
| invite.intro.planner | Next2Care heeft je uitgenodigd als planner bij {institution}. Kies een wachtwoord om te beginnen. | Next2Care has invited you as a planner at {institution}. Choose a password to get started. |
| invite.intro.admin | Je bent uitgenodigd voor Next2Care beheer. Kies een wachtwoord om te beginnen. | You've been invited to Next2Care admin. Choose a password to get started. |
| invite.name | Naam | Name |
| invite.password | Wachtwoord | Password |
| invite.passwordRepeat | Herhaal wachtwoord | Repeat password |
| invite.password.hint | Minimaal 10 tekens. Een zin van een paar woorden werkt goed. | At least 10 characters. A short sentence works well. |
| invite.submit | Account aanmaken | Create account |
| invite.expired.title | Deze link werkt niet meer | This link no longer works |
| invite.expired.body | Uitnodigingslinks zijn 7 dagen geldig en werken één keer. Vraag Next2Care om een nieuwe link. | Invite links are valid for 7 days and work once. Ask Next2Care for a new link. |
| reset.title | Nieuw wachtwoord kiezen | Choose a new password |
| reset.submit | Wachtwoord opslaan | Save password |
| reset.expired.body | Herstellinks zijn 1 uur geldig en werken één keer. Vraag Next2Care om een nieuwe link. | Reset links are valid for 1 hour and work once. Ask Next2Care for a new link. |
| reset.done | Je wachtwoord is gewijzigd. Log in met je nieuwe wachtwoord. | Your password has been changed. Log in with your new password. |
| password.error.short | Gebruik minimaal 10 tekens. | Use at least 10 characters. |
| password.error.common | Dit wachtwoord komt vaak voor en is makkelijk te raden. Kies een ander. | This password is common and easy to guess. Choose another one. |
| password.error.mismatch | De wachtwoorden zijn niet gelijk. Typ ze nog een keer. | The passwords don't match. Type them again. |
| terms.title | Voor je begint | Before you start |
| terms.body | Lees hoe Next2Care met je gegevens omgaat en welke afspraken gelden voor deze app. | Read how Next2Care handles your data and which terms apply to this app. |
| terms.checkbox | Ik heb de voorwaarden en de privacyverklaring gelezen | I have read the terms and the privacy statement |
| terms.linkTerms | Voorwaarden (opent in nieuw tabblad) | Terms (opens in a new tab) |
| terms.linkPrivacy | Privacyverklaring (opent in nieuw tabblad) | Privacy statement (opens in a new tab) |
| terms.submit | Verder | Continue |
| terms.error.unchecked | Vink het vakje aan om verder te gaan. | Tick the box to continue. |
| terms.updated | De voorwaarden zijn bijgewerkt op {date}. Lees ze en bevestig opnieuw. | The terms were updated on {date}. Read them and confirm again. |

### zzp onboarding (B-PAGE-5), shown on invite (zzp) and on /zzp/profiel
| Key | NL | EN |
|---|---|---|
| onboarding.zzp.title | Je werkt als zelfstandig ondernemer | You work as an independent professional |
| onboarding.zzp.body1 | Je bent zelfstandig ondernemer. Je kiest zelf welke opdrachten je aanneemt, tegen welk tarief, en je mag ook voor anderen werken. | You're self-employed. You choose which assignments you take, at what rate, and you're free to work for others too. |
| onboarding.zzp.body2 | Je regelt zelf je Wtza-melding bij het CIBG, je verzekeringen en je klachtenregeling. | You arrange your own Wtza registration with the CIBG, your insurance and your complaints procedure. |
| onboarding.zzp.body3 | Aanmelden, afmelden of een aanbod afwijzen heeft geen gevolgen voor de opdrachten die je later ziet. | Signing up, withdrawing or declining an offer has no effect on the assignments you see later. |

---

## zzp: /zzp (mijn opdrachten)

| Key | NL | EN |
|---|---|---|
| zzp.home.title | Hoi {firstName} | Hi {firstName} |
| zzp.home.next | Eerstvolgende opdracht | Next assignment |
| zzp.home.today | Vandaag | Today |
| zzp.home.arrival | Aankomst | Arrival |
| zzp.home.contact | Contact bij aankomst: {name}, {phone} | Contact on arrival: {name}, {phone} |
| zzp.home.offers | Aanbiedingen | Offers |
| zzp.home.offers.intro | Next2Care biedt je deze opdrachten aan. Jij beslist. | Next2Care is offering you these assignments. It's your call. |
| zzp.home.hoursTodo | Uren indienen | Submit hours |
| zzp.home.hoursTodo.intro | Deze opdrachten zijn klaar. Dien je uren in, dan kan de factuur verder. | These assignments are done. Submit your hours so invoicing can go ahead. |
| zzp.home.upcoming | Komende opdrachten | Upcoming assignments |
| zzp.home.pending | Aanmeldingen in afwachting | Pending sign-ups |
| zzp.home.pending.note | Next2Care bevestigt de plaatsing. Je krijgt een melding. | Next2Care confirms the placement. You'll get a notification. |
| zzp.home.availabilityLink | Beschikbaarheid doorgeven | Share your availability |
| zzp.home.empty | Je hebt nog geen opdrachten. Bekijk de open opdrachten om je aan te melden. | You don't have any assignments yet. Look at the open assignments to sign up. |
| zzp.home.empty.action | Open opdrachten bekijken | View open assignments |
| zzp.offer.view | Aanbod bekijken | View offer |
| zzp.offer.validUntil | Geldig tot {datetime} | Valid until {datetime} |
| zzp.offer.sheet.title | Opdracht aannemen? | Accept this assignment? |
| zzp.offer.accept | Opdracht aannemen | Accept assignment |
| zzp.offer.decline | Aanbod afwijzen | Decline offer |
| zzp.offer.noPenalty | Afwijzen heeft geen gevolgen voor je volgende opdrachten. | Declining has no effect on your future assignments. |
| zzp.offer.expired | Dit aanbod is verlopen. De opdracht staat mogelijk nog open bij Open. | This offer has expired. The assignment may still be open under Open. |
| zzp.withdraw | Afmelden | Withdraw |
| zzp.cancel | Opdracht annuleren | Cancel assignment |

## zzp: /zzp/open

| Key | NL | EN |
|---|---|---|
| zzp.open.title | Open opdrachten | Open assignments |
| zzp.open.lead | Opdrachten die passen bij jouw functies. Tarief, tijd en adres zie je meteen. | Assignments that match your roles. Rate, time and address up front. |
| zzp.open.filter.title | Filters | Filters |
| zzp.open.filter.function | Functie | Role |
| zzp.open.filter.institution | Instelling | Care organisation |
| zzp.open.filter.institution.all | Alle instellingen | All care organisations |
| zzp.open.filter.period | Periode | Period |
| zzp.open.filter.thisWeek | Deze week | This week |
| zzp.open.filter.nextWeek | Volgende week | Next week |
| zzp.open.filter.all | Alles | Everything |
| zzp.open.filter.urgentOnly | Alleen urgent | Urgent only |
| zzp.open.filter.clear | Filters wissen | Clear filters |
| zzp.open.signupButton | Aanmelden | Sign up |
| zzp.open.signedUp | Je bent aangemeld. Next2Care bevestigt de plaatsing. | You've signed up. Next2Care will confirm the placement. |
| zzp.open.unavailable | Je staat op niet beschikbaar voor deze dag. | You've marked this day as unavailable. |
| zzp.open.unavailable.fix | Beschikbaarheid aanpassen | Change availability |
| zzp.open.overlap | Je hebt op dit moment al een opdracht. | You already have an assignment at this time. |
| zzp.open.big | Voor deze opdracht is een recente BIG-controle nodig. Next2Care regelt die met je. | This assignment needs a recent BIG check. Next2Care will arrange it with you. |
| zzp.open.empty | Er staan nu geen open opdrachten voor jouw functies. Je krijgt een melding zodra er een bijkomt. | There are no open assignments for your roles right now. You'll get a notification when one comes in. |
| zzp.open.emptyFiltered | Geen opdrachten met deze filters. | No assignments match these filters. |
| zzp.strip.cancelTerms | Kosteloos annuleren tot {hours} uur vooraf | Free cancellation up to {hours} hours before |
| zzp.strip.termsLink | Voorwaarden | Terms |

## zzp: /zzp/beschikbaarheid

| Key | NL | EN |
|---|---|---|
| zzp.avail.title | Beschikbaarheid | Availability |
| zzp.avail.lead | Wanneer ben je niet beschikbaar? Invullen hoeft niet, je bepaalt het zelf. Het helpt alleen om je geen opdrachten te laten zien op dagen dat je toch niet kunt. | When are you unavailable? Entirely up to you. It only helps us not show you assignments on days you can't make anyway. |
| zzp.avail.available | Beschikbaar | Available |
| zzp.avail.unavailable | Niet beschikbaar | Unavailable |
| zzp.avail.hasOpdracht | Opdracht | Assignment |
| zzp.avail.toggleLabel | {date}: {state}. Tik om te wijzigen. | {date}: {state}. Tap to change. |
| zzp.avail.locked | Op deze dag heb je een opdracht. Wil je die niet doen? Annuleer de opdracht. | You have an assignment on this day. Don't want to do it? Cancel the assignment. |
| zzp.avail.saved | Opgeslagen: {date} {state} | Saved: {date} {state} |

## zzp: /zzp/uren

| Key | NL | EN |
|---|---|---|
| zzp.hours.title | Uren | Hours |
| zzp.hours.lead | Je urenverantwoording per opdracht, en waar de betaling staat. | Your hours per assignment, and where payment stands. |
| zzp.hours.col.date | Datum | Date |
| zzp.hours.col.institution | Instelling | Care organisation |
| zzp.hours.col.hours | Uren | Hours |
| zzp.hours.col.amount | Bedrag | Amount |
| zzp.hours.col.status | Status | Status |
| zzp.hours.total | Totaal {month}: {hours} uur · {amount} | Total {month}: {hours} hours · {amount} |
| zzp.hours.returned.title | Teruggestuurd door de opdrachtgever | Returned by the client |
| zzp.hours.returned.action | Uren aanpassen | Adjust hours |
| zzp.hours.paidOn | Betaald op {date} | Paid on {date} |
| zzp.hours.invoicedOn | Gefactureerd op {date} | Invoiced on {date} |
| zzp.hours.empty | Geen uren in {month}. | No hours in {month}. |

## zzp: /zzp/profiel

| Key | NL | EN |
|---|---|---|
| zzp.profile.title | Profiel | Profile |
| zzp.profile.details | Mijn gegevens | My details |
| zzp.profile.name | Naam | Name |
| zzp.profile.phone | Telefoonnummer | Phone number |
| zzp.profile.rate | Mijn uurtarief | My hourly rate |
| zzp.profile.rate.hint | Jouw tarief. Next2Care gebruikt het bij het aanbieden van opdrachten. | Your rate. Next2Care uses it when offering assignments. |
| zzp.profile.functions | Functies | Roles |
| zzp.profile.functions.hint | Een nieuwe functie wordt eerst gecontroleerd door Next2Care. Tot die tijd zie je er nog geen opdrachten voor. | A new role is checked by Next2Care first. Until then you won't see assignments for it. |
| zzp.profile.kvk | KvK-nummer | Chamber of Commerce (KvK) number |
| zzp.profile.kvk.error | Een KvK-nummer heeft 8 cijfers. | A KvK number has 8 digits. |
| zzp.profile.checks | Controles door Next2Care | Checks by Next2Care |
| zzp.profile.checks.big | BIG gecontroleerd op {date} | BIG checked on {date} |
| zzp.profile.checks.vog | VOG gezien op {date} | Certificate of conduct (VOG) seen on {date} |
| zzp.profile.checks.none | Nog niet gecontroleerd | Not checked yet |
| zzp.profile.saved | Je gegevens zijn opgeslagen. | Your details are saved. |
| zzp.profile.data.title | Jouw gegevens | Your data |
| zzp.profile.export | Mijn gegevens downloaden | Download my data |
| zzp.profile.export.hint | Een JSON-bestand met je profiel, beschikbaarheid, opdrachten, uren en meldingen. | A JSON file with your profile, availability, assignments, hours and notifications. |
| zzp.profile.delete | Account verwijderen aanvragen | Request account deletion |
| zzp.profile.delete.confirm.title | Account laten verwijderen? | Have your account deleted? |
| zzp.profile.delete.confirm.body | Next2Care verwerkt je verzoek. Gegevens die nodig zijn voor facturen bewaren we 7 jaar, los van je account. De rest wordt verwijderd. Je kunt tot die tijd gewoon inloggen. | Next2Care processes your request. Data needed for invoices is kept for 7 years, separate from your account. Everything else is deleted. You can keep logging in until then. |
| zzp.profile.delete.confirm.button | Verwijdering aanvragen | Request deletion |
| zzp.profile.delete.pending | Verwijderverzoek ingediend op {date}. Next2Care neemt het in behandeling. | Deletion requested on {date}. Next2Care is handling it. |

---

## planner: /planner

| Key | NL | EN |
|---|---|---|
| planner.home.title | Planning | Planning |
| planner.home.eyebrow | Planner · {institution} | Planner · {institution} |
| planner.home.newButton | Nieuwe opdracht | New assignment |
| planner.home.department.all | Alle afdelingen | All departments |
| planner.home.weekRange | Week {n} · {range} | Week {n} · {range} |
| planner.home.summary | {total, plural, one {# opdracht} other {# opdrachten}} · {placed} geplaatst · {signedUp} aangemeld · {open} open | {total, plural, one {# assignment} other {# assignments}} · {placed} placed · {signedUp} signed up · {open} open |
| planner.home.summary.urgent | waarvan {urgent} urgent | {urgent} of them urgent |
| planner.home.fillBar | Bezetting: {placed} van {total} geplaatst | Fill: {placed} of {total} placed |
| planner.day.empty | Geen opdrachten | No assignments |
| planner.day.add | Opdracht toevoegen | Add assignment |
| planner.day.addFor | Opdracht toevoegen voor {date} | Add assignment for {date} |
| planner.strip.signups | {count, plural, one {# aanmelding} other {# aanmeldingen}}, Next2Care bevestigt de plaatsing | {count, plural, one {# sign-up} other {# sign-ups}}, Next2Care confirms the placement |
| planner.strip.nobody | Nog niemand | No one yet |
| planner.strip.offeredTo | Aangeboden, wacht op reactie | Offered, awaiting reply |
| planner.badge.big | BIG gecontroleerd {date} | BIG checked {date} |
| planner.badge.workedHere | Eerder hier gewerkt | Worked here before |
| planner.badge.workedHereCount | Eerder hier gewerkt ({count}×) | Worked here before ({count}×) |
| planner.home.empty | Nog geen opdrachten deze week. Plaats een opdracht en Next2Care zet hem door naar passende zzp'ers. | No assignments this week yet. Post one and Next2Care passes it on to matching freelancers. |

## planner/admin: opdracht form (/planner/opdrachten/nieuw, edit)

| Key | NL | EN |
|---|---|---|
| form.opdracht.titleNew | Nieuwe opdracht | New assignment |
| form.opdracht.titleEdit | Opdracht bewerken | Edit assignment |
| form.opdracht.institution | Instelling | Care organisation |
| form.opdracht.department | Afdeling | Department |
| form.opdracht.function | Functie | Role |
| form.opdracht.date | Datum | Date |
| form.opdracht.start | Begintijd | Start time |
| form.opdracht.end | Eindtijd | End time |
| form.opdracht.break | Pauze | Break |
| form.opdracht.break.none | Geen | None |
| form.opdracht.rate | Tarief per uur | Rate per hour |
| form.opdracht.rate.hint | Het tarief dat de zzp'er vooraf ziet. | The rate the freelancer sees before signing up. |
| form.opdracht.urgent | Urgent | Urgent |
| form.opdracht.urgent.hint | Passende zzp'ers krijgen direct een melding. | Matching freelancers get a notification straight away. |
| form.opdracht.notes | Aankomstinfo | Arrival info |
| form.opdracht.notes.hint | Alleen praktische info voor aankomst, zoals waar de sleutelpas ligt. Geen taken en geen cliëntgegevens. | Practical arrival info only, like where to pick up the key card. No tasks and no client details. |
| form.opdracht.notes.counter | {n} van 200 tekens | {n} of 200 characters |
| form.opdracht.duration | {start} tot {end} · {worked} werktijd ({total}, min {break} pauze) | {start} to {end} · {worked} working time ({total}, minus {break} break) |
| form.opdracht.duration.overnight | {start} tot {end} ({nextDate}) · {worked} werktijd | {start} to {end} ({nextDate}) · {worked} working time |
| form.opdracht.preview | Zo ziet de zzp'er het | How the freelancer sees it |
| form.opdracht.arrivalPreview | Aankomst bij deze afdeling | Arrival at this department |
| form.opdracht.submitNew | Opdracht plaatsen | Post assignment |
| form.opdracht.submitEdit | Wijzigingen opslaan | Save changes |
| form.opdracht.another | Nog een opdracht | Another assignment |
| form.opdracht.copy | Kopiëren naar andere dag | Copy to another day |
| form.opdracht.rateWarning (legal text, B-DBA-7; 'arbeidsovereenkomst/employment' allowed here only) | Let op: tarief onder de grens van het rechtsvermoeden (art. 7:610aa BW). Bij € {threshold} per uur of minder wordt een arbeidsovereenkomst vermoed. Je kunt de opdracht wel plaatsen. | Note: rate is below the threshold for the presumption of employment (art. 7:610aa Dutch Civil Code). At € {threshold} per hour or less, an employment contract is presumed. You can still post the assignment. |
| form.opdracht.error.department | Kies een afdeling. | Choose a department. |
| form.opdracht.error.function | Kies een functie. | Choose a role. |
| form.opdracht.error.date | Kies een datum. | Choose a date. |
| form.opdracht.error.past | Deze datum ligt in het verleden. Kies vandaag of later. | This date is in the past. Choose today or later. |
| form.opdracht.error.same | Begin- en eindtijd zijn gelijk. Pas een van beide aan. | Start and end time are the same. Change one of them. |
| form.opdracht.error.tooLong | Deze opdracht duurt langer dan 12 uur. Splits hem in twee opdrachten. | This assignment is longer than 12 hours. Split it into two assignments. |
| form.opdracht.error.break | De pauze is even lang als of langer dan de opdracht. Kies een kortere pauze. | The break is as long as or longer than the assignment. Choose a shorter break. |
| form.opdracht.error.rate | Vul een bedrag in, bijvoorbeeld 42,50. | Enter an amount, for example 42.50. |
| form.opdracht.error.locked | Op deze opdracht zijn al uren ingediend. Wijzigen kan niet meer. | Hours have already been submitted for this assignment. It can no longer be changed. |
| form.error.summary | {count, plural, one {Er is # punt om aan te passen} other {Er zijn # punten om aan te passen}} | {count, plural, one {# thing to fix} other {# things to fix}} |

## planner: /planner/opdrachten/[id] and /planner/uren

| Key | NL | EN |
|---|---|---|
| planner.detail.facts | Opdracht | Assignment |
| planner.detail.who | Zorgprofessional | Professional |
| planner.detail.timeline | Verloop | History |
| planner.detail.placementNote | Next2Care bevestigt de plaatsing. Je krijgt een melding als de opdracht is geplaatst. | Next2Care confirms the placement. You'll be notified once the assignment is placed. |
| planner.hours.title | Uren | Hours |
| planner.hours.tab.todo | Wacht op akkoord | Awaiting approval |
| planner.hours.tab.done | Afgehandeld | Done |
| planner.hours.planned | Gepland | Planned |
| planner.hours.submitted | Ingediend | Submitted |
| planner.hours.diff.longer | {m} min langer dan gepland | {m} min longer than planned |
| planner.hours.diff.shorter | {m} min korter dan gepland | {m} min shorter than planned |
| planner.hours.diff.same | Zoals gepland | As planned |
| planner.hours.approve | Akkoord | Approve |
| planner.hours.return | Terugsturen | Return |
| planner.hours.return.title | Uren terugsturen met opmerking | Return hours with a note |
| planner.hours.return.label | Opmerking voor de zzp'er | Note for the freelancer |
| planner.hours.return.hint | Alleen over de uren, bijvoorbeeld "Eindtijd was 15:00". Geen cliënt- of gezondheidsinformatie. | About the hours only, e.g. "End time was 15:00". No client or health information. |
| planner.hours.return.error | Schrijf kort wat er niet klopt, dan kan de zzp'er het aanpassen. | Write briefly what's off, so the freelancer can adjust it. |
| planner.hours.return.submit | Terugsturen | Return hours |
| planner.hours.empty | Geen uren die op je akkoord wachten. Ingediende uren verschijnen hier. | No hours awaiting your approval. Submitted hours show up here. |

---

## admin: /beheer

| Key | NL | EN |
|---|---|---|
| admin.today.title | Vandaag | Today |
| admin.today.action | Actie nodig | Needs action |
| admin.today.action.signups | {count, plural, one {# aanmelding wacht op bevestiging} other {# aanmeldingen wachten op bevestiging}} | {count, plural, one {# sign-up awaits confirmation} other {# sign-ups await confirmation}} |
| admin.today.action.urgent | {count, plural, one {# urgente opdracht staat open} other {# urgente opdrachten staan open}} | {count, plural, one {# urgent assignment is open} other {# urgent assignments are open}} |
| admin.today.action.hours | {count, plural, one {# keer uren wacht op akkoord} other {# keer uren wachten op akkoord}} | {count, plural, one {# set of hours awaits approval} other {# sets of hours await approval}} |
| admin.today.action.invoice | {count, plural, one {# keer uren klaar om te factureren} other {# keer uren klaar om te factureren}} | {count, plural, one {# set of hours ready to invoice} other {# sets of hours ready to invoice}} |
| admin.today.action.deletions | {count, plural, one {# verwijderverzoek} other {# verwijderverzoeken}} | {count, plural, one {# deletion request} other {# deletion requests}} |
| admin.today.action.checks | {count, plural, one {# BIG-controle verloopt binnen 30 dagen} other {# BIG-controles verlopen binnen 30 dagen}} | {count, plural, one {# BIG check expires within 30 days} other {# BIG checks expire within 30 days}} |
| admin.today.action.none | Niets dat op je wacht. Alles is bijgewerkt. | Nothing waiting for you. Everything is up to date. |
| admin.today.list | Opdrachten vandaag | Today's assignments |
| admin.today.byInstitution | Per instelling | Per care organisation |
| admin.today.col.institution | Instelling | Care organisation |
| admin.today.col.open | Open | Open |
| admin.today.col.signedUp | Aangemeld | Signed up |
| admin.today.col.placed | Geplaatst | Placed |
| admin.today.col.hoursOpen | Uren open | Hours pending |
| admin.today.empty | Geen opdrachten vandaag. | No assignments today. |

## admin: /beheer/opdrachten (+ detail)

| Key | NL | EN |
|---|---|---|
| admin.opdrachten.title | Opdrachten | Assignments |
| admin.opdrachten.new | Nieuwe opdracht | New assignment |
| admin.opdrachten.filter.status | Status | Status |
| admin.opdrachten.filter.all | Alle | All |
| admin.opdrachten.empty | Geen opdrachten in deze week. | No assignments this week. |
| admin.opdrachten.rateFlag | Onder € {threshold} | Below € {threshold} |
| admin.detail.signups | Aanmeldingen | Sign-ups |
| admin.detail.offer | Aanbieden | Offer |
| admin.detail.offer.search | Zoek een zzp'er | Search for a freelancer |
| admin.detail.offer.button | Aanbieden aan {name} | Offer to {name} |
| admin.detail.offer.note | {name} krijgt een melding en beslist zelf. De opdracht is pas geplaatst als {name} hem aanneemt. | {name} gets a notification and decides. The assignment is only placed once {name} accepts it. |
| admin.detail.offer.validFor | Aanbod geldig tot | Offer valid until |
| admin.detail.offer.withdraw | Aanbod intrekken | Withdraw offer |
| admin.detail.offer.disabled.function | Heeft deze functie niet | Doesn't have this role |
| admin.detail.offer.disabled.unavailable | Niet beschikbaar op deze dag | Unavailable on this day |
| admin.detail.offer.disabled.overlap | Heeft al een opdracht op deze tijd | Already has an assignment at this time |
| admin.detail.offer.disabled.big | BIG-controle ontbreekt of is ouder dan 12 maanden | BIG check missing or older than 12 months |
| admin.detail.unplace | Plaatsing intrekken | Withdraw placement |
| admin.detail.unplace.confirm | Plaatsing van {name} intrekken? {name} krijgt een melding en de opdracht gaat weer open. | Withdraw {name}'s placement? {name} gets a notification and the assignment reopens. |

## admin: /beheer/aanmeldingen

| Key | NL | EN |
|---|---|---|
| admin.signups.title | Aanmeldingen | Sign-ups |
| admin.signups.lead | Controleer per aanmelding of de zzp'er past bij deze afdeling, en bevestig de plaatsing. | Check each sign-up fits this department, then confirm the placement. |
| admin.signups.confirm | Plaatsing bevestigen | Confirm placement |
| admin.signups.decline | Niet plaatsen | Don't place |
| admin.signups.decline.title | Aanmelding niet plaatsen | Don't place this sign-up |
| admin.signups.decline.reason | Reden (de zzp'er ziet deze) | Reason (the freelancer sees this) |
| admin.signups.decline.reason.filled | Opdracht is al geplaatst bij een ander | Assignment already placed with someone else |
| admin.signups.decline.reason.fit | Kwalificatie past niet bij deze afdeling | Qualification doesn't fit this department |
| admin.signups.decline.reason.other | Anders | Other |
| admin.signups.ownRate | Eigen tarief {rate} · opdracht {opdrachtRate} | Own rate {rate} · assignment {opdrachtRate} |
| admin.signups.at | Aangemeld {datetime} | Signed up {datetime} |
| admin.signups.chip.bigOk | BIG geregistreerd · gecontroleerd {date} | BIG registered · checked {date} |
| admin.signups.chip.bigRestriction | BIG met beperking · gecontroleerd {date} | BIG with restriction · checked {date} |
| admin.signups.chip.bigMissing | BIG niet gecontroleerd | BIG not checked |
| admin.signups.chip.bigExpired | BIG-controle verlopen | BIG check expired |
| admin.signups.chip.vog | VOG gezien {date} | VOG seen {date} |
| admin.signups.chip.vogMissing | VOG niet gezien | VOG not seen |
| admin.signups.chip.kvk | KvK gecontroleerd | KvK checked |
| admin.signups.chip.workedHere | Eerder hier gewerkt ({count}×) | Worked here before ({count}×) |
| admin.signups.chip.firstTime | Nog niet eerder hier | First time here |
| admin.signups.blocked.big | De BIG-controle ontbreekt of is ouder dan 12 maanden. Leg eerst een nieuwe controle vast. | The BIG check is missing or older than 12 months. Record a new check first. |
| admin.signups.blocked.overlap | Deze zzp'er heeft al een opdracht op deze tijd. | This freelancer already has an assignment at this time. |
| admin.signups.blocked.unavailable | Deze zzp'er staat op niet beschikbaar voor deze dag. | This freelancer is marked unavailable on this day. |
| admin.signups.toProfile | Naar profiel | Go to profile |
| admin.signups.empty | Geen aanmeldingen om te bevestigen. Nieuwe aanmeldingen verschijnen hier. | No sign-ups to confirm. New sign-ups show up here. |

## admin: /beheer/instellingen (+ detail)

| Key | NL | EN |
|---|---|---|
| admin.inst.title | Instellingen | Care organisations |
| admin.inst.add | Instelling toevoegen | Add care organisation |
| admin.inst.name | Naam | Name |
| admin.inst.city | Plaats | City |
| admin.inst.maxRate | Maximaal tarief per uur | Maximum rate per hour |
| admin.inst.maxRate.hint | Alleen als deze instelling zelf een maximum hanteert. | Only if this organisation sets its own maximum. |
| admin.inst.departments | Afdelingen | Departments |
| admin.inst.dept.add | Afdeling toevoegen | Add department |
| admin.inst.dept.name | Naam afdeling | Department name |
| admin.inst.dept.address | Adres | Address |
| admin.inst.dept.arrival | Aankomstinfo | Arrival info |
| admin.inst.dept.arrival.hint | Ingang, parkeren, melden bij. Geen taken of werkinstructies. | Entrance, parking, who to report to. No tasks or work instructions. |
| admin.inst.dept.contactName | Contactpersoon bij aankomst | Contact person on arrival |
| admin.inst.dept.contactPhone | Telefoon contactpersoon | Contact phone |
| admin.inst.dept.incomplete | Adres of contactpersoon ontbreekt | Address or contact missing |
| admin.inst.planners | Planners | Planners |
| admin.inst.empty | Nog geen instellingen. Voeg de eerste toe met minstens één afdeling. | No care organisations yet. Add the first one with at least one department. |
| admin.inst.saved | Instelling opgeslagen | Care organisation saved |

## admin: /beheer/zzp (+ detail)

| Key | NL | EN |
|---|---|---|
| admin.zzp.title | Zzp'ers | Freelancers |
| admin.zzp.col.name | Naam | Name |
| admin.zzp.col.functions | Functies | Roles |
| admin.zzp.col.checks | Controles | Checks |
| admin.zzp.col.lastPlacement | Laatste plaatsing | Last placement |
| admin.zzp.checks.title | Controles | Checks |
| admin.zzp.checks.lead | Leg vast wat je hebt gecontroleerd en wanneer. Geen documenten uploaden. | Record what you checked and when. Don't upload documents. |
| admin.zzp.big.number | BIG-nummer | BIG number |
| admin.zzp.big.result | Resultaat | Result |
| admin.zzp.big.result.registered | Geregistreerd, geen beperking | Registered, no restriction |
| admin.zzp.big.result.restriction | Geregistreerd, met beperking | Registered, with restriction |
| admin.zzp.big.result.notRegistered | Niet geregistreerd | Not registered |
| admin.zzp.big.result.na | Niet van toepassing | Not applicable |
| admin.zzp.big.checkedAt | Gecontroleerd op | Checked on |
| admin.zzp.big.checkedBy | Gecontroleerd door | Checked by |
| admin.zzp.big.open | Controleer in BIG-register | Check in BIG register |
| admin.zzp.big.open.sr | (opent zoeken.bigregister.nl in nieuw tabblad) | (opens zoeken.bigregister.nl in a new tab) |
| admin.zzp.vog.seenAt | VOG gezien op | VOG seen on |
| admin.zzp.vog.issueDate | Afgiftedatum VOG | VOG issue date |
| admin.zzp.kvk.checkedAt | KvK gecontroleerd op | KvK checked on |
| admin.zzp.wtza.checkedAt | Wtza-melding gecontroleerd op | Wtza registration checked on |
| admin.zzp.diploma.checkedAt | Diploma gecontroleerd op | Diploma checked on |
| admin.zzp.checks.save | Controle vastleggen | Record check |
| admin.zzp.checks.saved | Controle vastgelegd | Check recorded |
| admin.zzp.checks.expiresSoon | BIG-controle verloopt op {date} | BIG check expires on {date} |
| admin.zzp.export | Gegevens exporteren | Export data |
| admin.zzp.history | Plaatsingen | Placements |
| admin.zzp.empty | Nog geen zzp'ers. Nodig de eerste uit via Accounts. | No freelancers yet. Invite the first one under Accounts. |

## admin: /beheer/accounts

| Key | NL | EN |
|---|---|---|
| admin.accounts.title | Accounts | Accounts |
| admin.accounts.tab.active | Actief | Active |
| admin.accounts.tab.invited | Uitgenodigd | Invited |
| admin.accounts.tab.inactive | Gedeactiveerd | Deactivated |
| admin.accounts.invite | Uitnodigen | Invite |
| admin.accounts.invite.title | Iemand uitnodigen | Invite someone |
| admin.accounts.invite.role | Rol | Role |
| admin.accounts.invite.institution | Instelling | Care organisation |
| admin.accounts.invite.name | Naam | Name |
| admin.accounts.invite.email | E-mailadres | Email address |
| admin.accounts.invite.submit | Uitnodigingslink maken | Create invite link |
| admin.accounts.invite.result | Stuur deze link zelf naar {name}. Hij werkt één keer en is geldig tot {datetime}. | Send this link to {name} yourself. It works once and is valid until {datetime}. |
| admin.accounts.invite.emailTaken | Er is al een account met dit e-mailadres. Zoek het op onder Actief of Gedeactiveerd. | There's already an account with this email address. Find it under Active or Deactivated. |
| admin.accounts.resetLink | Herstellink maken | Create reset link |
| admin.accounts.resetLink.result | Stuur deze link naar {name}. Hij werkt één keer en is 1 uur geldig. | Send this link to {name}. It works once and is valid for 1 hour. |
| admin.accounts.deactivate | Deactiveren | Deactivate |
| admin.accounts.deactivate.title | {name} deactiveren? | Deactivate {name}? |
| admin.accounts.deactivate.body | {name} wordt direct uitgelogd en kan niet meer inloggen. Opdrachten en uren blijven bewaard. Je kunt het account later weer activeren. | {name} is logged out right away and can't log in. Assignments and hours are kept. You can reactivate the account later. |
| admin.accounts.deactivate.button | Account deactiveren | Deactivate account |
| admin.accounts.reactivate | Heractiveren | Reactivate |
| admin.accounts.lastLogin | Laatst ingelogd {date} | Last logged in {date} |
| admin.accounts.neverLoggedIn | Nog niet ingelogd | Not logged in yet |
| admin.accounts.self | Je kunt je eigen account niet deactiveren. | You can't deactivate your own account. |

## admin: /beheer/uren

| Key | NL | EN |
|---|---|---|
| admin.hours.title | Uren | Hours |
| admin.hours.col.date | Datum | Date |
| admin.hours.col.zzp | Zzp'er | Freelancer |
| admin.hours.col.institution | Instelling | Care organisation |
| admin.hours.col.hours | Uren | Hours |
| admin.hours.col.rate | Tarief | Rate |
| admin.hours.col.amount | Bedrag | Amount |
| admin.hours.col.status | Status | Status |
| admin.hours.total | Totaal | Total |
| admin.hours.selected | {count} geselecteerd | {count} selected |
| admin.hours.markInvoiced | Markeer als gefactureerd | Mark as invoiced |
| admin.hours.markPaid | Markeer als betaald | Mark as paid |
| admin.hours.markPaid.confirm | {count, plural, one {# regel als betaald markeren?} other {# regels als betaald markeren?}} De zzp'er ziet dit direct. | {count, plural, one {Mark # line as paid?} other {Mark # lines as paid?}} The freelancer sees this right away. |
| admin.hours.notApproved | Alleen uren met akkoord kunnen gefactureerd worden. | Only approved hours can be invoiced. |
| admin.hours.export | CSV exporteren | Export CSV |
| admin.hours.export.title | Urenexport {month} | Hours export {month} |
| admin.hours.export.body | Dit bestand bevat persoonsgegevens (namen, KvK-nummers, tarieven). Bewaar het alleen waar je administratie staat en deel het niet verder. De export wordt vastgelegd in het logboek. | This file contains personal data (names, KvK numbers, rates). Store it only with your accounts and don't share it further. The export is recorded in the activity log. |
| admin.hours.export.button | CSV downloaden | Download CSV |
| admin.hours.empty | Geen uren in {month}. | No hours in {month}. |

## admin: /beheer/logboek, /beheer/verwijderverzoeken

| Key | NL | EN |
|---|---|---|
| admin.log.title | Logboek | Activity log |
| admin.log.lead | Elke wijziging: wie, wat, wanneer. Alleen zichtbaar voor Next2Care beheer. | Every change: who, what, when. Only visible to Next2Care admin. |
| admin.log.filter.type | Soort | Type |
| admin.log.filter.person | Persoon | Person |
| admin.log.filter.period | Periode | Period |
| admin.log.col.time | Tijd | Time |
| admin.log.col.who | Door | By |
| admin.log.col.what | Wat | What |
| admin.log.col.change | Wijziging | Change |
| admin.log.empty | Geen activiteit met deze filters. | No activity matches these filters. |
| admin.deletions.title | Verwijderverzoeken | Deletion requests |
| admin.deletions.lead | Verwijder een account volgens de bewaartermijnen. Factuurgegevens blijven 7 jaar bewaard, los van het account. | Delete an account according to the retention rules. Invoice data is kept for 7 years, separate from the account. |
| admin.deletions.requestedOn | Aangevraagd op {date} | Requested on {date} |
| admin.deletions.keep | Blijft bewaard: {items} | Kept: {items} |
| admin.deletions.erase | Wordt verwijderd: {items} | Deleted: {items} |
| admin.deletions.run | Verwijdering uitvoeren | Run deletion |
| admin.deletions.run.title | Account van {name} verwijderen? | Delete {name}'s account? |
| admin.deletions.run.body | Dit kun je niet terugdraaien. Download eerst de gegevens als de zzp'er daarom heeft gevraagd. | This can't be undone. Download the data first if the freelancer asked for it. |
| admin.deletions.run.button | Definitief verwijderen | Delete permanently |
| admin.deletions.done | Account verwijderd. Vastgelegd in het logboek. | Account deleted. Recorded in the activity log. |
| admin.deletions.empty | Geen open verwijderverzoeken. | No open deletion requests. |

---

## hours form (zzp)

| Key | NL | EN |
|---|---|---|
| form.hours.title | Uren indienen | Submit hours |
| form.hours.intro | Dit is je urenverantwoording voor je factuur. De opdrachtgever geeft akkoord of stuurt de uren terug met een opmerking. | This is your record of hours for your invoice. The client approves or returns them with a note. |
| form.hours.start | Begintijd | Start time |
| form.hours.end | Eindtijd | End time |
| form.hours.break | Pauze | Break |
| form.hours.line | {worked} · {amount} bij {rate} | {worked} · {amount} at {rate} |
| form.hours.submit | Uren indienen | Submit hours |
| form.hours.resubmit | Opnieuw indienen | Submit again |
| form.hours.returnNote | Opmerking van de opdrachtgever | Note from the client |
| form.hours.error.future | Deze opdracht is nog niet begonnen. Je kunt uren indienen na de begintijd. | This assignment hasn't started yet. You can submit hours after the start time. |
| form.hours.error.same | Begin- en eindtijd zijn gelijk. Pas een van beide aan. | Start and end time are the same. Change one of them. |
| form.hours.error.tooLong | Meer dan 12 uur. Controleer begin- en eindtijd. | More than 12 hours. Check the start and end time. |
| form.hours.error.break | De pauze is even lang als of langer dan de gewerkte tijd. Kies een kortere pauze. | The break is as long as or longer than the time worked. Choose a shorter break. |
| form.hours.error.cancelled | Deze opdracht is geannuleerd. Uren indienen kan niet. | This assignment was cancelled. Hours can't be submitted. |

## cancel dialog (all roles)

| Key | NL | EN |
|---|---|---|
| cancel.title | Opdracht annuleren? | Cancel this assignment? |
| cancel.termsTitle | Annuleringsvoorwaarden | Cancellation terms |
| cancel.terms.zzp | Je kunt een opdracht kosteloos annuleren tot {hours} uur voor de begintijd. Annuleer je later, dan geldt wat in je raamovereenkomst met Next2Care staat. De app legt geen boetes of gevolgen op. | You can cancel an assignment free of charge up to {hours} hours before the start time. If you cancel later, your framework agreement with Next2Care applies. The app imposes no penalties or consequences. |
| cancel.terms.client | Annuleert de opdrachtgever binnen {hours} uur voor de begintijd, dan geldt wat in de overeenkomst met de instelling staat over doorbetaling aan de zzp'er. | If the client cancels within {hours} hours of the start time, the agreement with the care organisation sets out what the freelancer is paid. |
| cancel.terms.version | Voorwaarden versie {version} | Terms version {version} |
| cancel.terms.late | Let op: de begintijd is binnen {hours} uur. | Note: the start time is within {hours} hours. |
| cancel.reason | Reden | Reason |
| cancel.reason.personal | Persoonlijke omstandigheden | Personal circumstances |
| cancel.reason.double | Dubbele boeking | Double booking |
| cancel.reason.expired | Opdracht vervalt bij instelling | Assignment no longer needed by the care organisation |
| cancel.reason.other | Anders | Other |
| cancel.reason.error | Kies een reden. | Choose a reason. |
| cancel.consequence.zzp | Next2Care en de opdrachtgever krijgen direct een melding. | Next2Care and the client are notified straight away. |
| cancel.consequence.client | De geplaatste zzp'er en iedereen die zich heeft aangemeld krijgen direct een melding. | The placed freelancer and everyone who signed up are notified straight away. |
| cancel.confirm | Opdracht annuleren | Cancel assignment |
| cancel.keep | Terug | Back |
| cancel.blocked.hours | Er zijn al uren ingediend voor deze opdracht. Annuleren kan niet meer. Neem contact op met Next2Care. | Hours have already been submitted for this assignment, so it can't be cancelled. Contact Next2Care. |
| cancel.done | Opdracht geannuleerd | Assignment cancelled |

## toasts (completed actions)

| Key | NL | EN |
|---|---|---|
| toast.signedUp | Aangemeld. Next2Care bevestigt de plaatsing. | Signed up. Next2Care will confirm the placement. |
| toast.withdrawn | Afgemeld | Withdrawn |
| toast.offerAccepted | Opdracht aangenomen. Je ziet hem bij Opdrachten. | Assignment accepted. You'll find it under Assignments. |
| toast.offerDeclined | Aanbod afgewezen | Offer declined |
| toast.hoursSubmitted | Uren ingediend | Hours submitted |
| toast.hoursApproved | Akkoord gegeven | Hours approved |
| toast.hoursReturned | Uren teruggestuurd | Hours returned |
| toast.opdrachtPosted | Opdracht geplaatst voor {date} | Assignment posted for {date} |
| toast.opdrachtSaved | Wijzigingen opgeslagen | Changes saved |
| toast.placementConfirmed | Plaatsing bevestigd | Placement confirmed |
| toast.signupDeclined | Aanmelding niet geplaatst | Sign-up not placed |
| toast.offered | Aangeboden aan {firstName} | Offered to {firstName} |
| toast.offerWithdrawn | Aanbod ingetrokken | Offer withdrawn |
| toast.markedInvoiced | {count, plural, one {# regel gemarkeerd als gefactureerd} other {# regels gemarkeerd als gefactureerd}} | {count, plural, one {# line marked as invoiced} other {# lines marked as invoiced}} |
| toast.markedPaid | {count, plural, one {# regel gemarkeerd als betaald} other {# regels gemarkeerd als betaald}} | {count, plural, one {# line marked as paid} other {# lines marked as paid}} |
| toast.accountDeactivated | Account gedeactiveerd | Account deactivated |
| toast.accountReactivated | Account weer actief | Account reactivated |
| toast.passwordChanged | Wachtwoord gewijzigd. Je andere sessies zijn uitgelogd. | Password changed. Your other sessions have been logged out. |
| toast.languageChanged | Taal ingesteld op Nederlands | Language set to English |
| toast.notifyChanged | Meldingsinstellingen opgeslagen | Notification settings saved |
| toast.allRead | Alle meldingen gelezen | All notifications marked as read |
| toast.exportReady | Download gestart | Download started |

## errors (generic and page-level)

| Key | NL | EN |
|---|---|---|
| error.generic | Dit lukte niet. Probeer het opnieuw. Blijft het misgaan, mail dan info@next2care.nl. | That didn't work. Try again. If it keeps failing, email info@next2care.nl. |
| error.network | Geen verbinding met de server. Controleer je internet en probeer het opnieuw. | Can't reach the server. Check your internet connection and try again. |
| error.conflict | Iemand anders heeft deze opdracht net gewijzigd. We hebben de nieuwste versie geladen. Bekijk hem en probeer het opnieuw. | Someone else just changed this assignment. We've loaded the latest version. Check it and try again. |
| error.alreadyTaken | Deze opdracht is net geplaatst bij een ander. Kijk bij Open voor andere opdrachten. | This assignment was just placed with someone else. Check Open for other assignments. |
| error.session | Je sessie is verlopen. Log opnieuw in, dan ga je verder waar je was. | Your session has expired. Log in again to pick up where you left off. |
| error.403.title | Geen toegang tot deze pagina | No access to this page |
| error.403.body | Deze pagina hoort bij een andere rol. Ga terug naar je startpagina. | This page belongs to a different role. Go back to your start page. |
| error.404.title | Deze pagina bestaat niet | This page doesn't exist |
| error.404.body | De link klopt niet of de opdracht is verwijderd. | The link is wrong or the assignment has been removed. |
| error.500.title | Er ging iets mis aan onze kant | Something went wrong on our side |
| error.500.body | Probeer het over een minuut opnieuw. Blijft het misgaan, mail dan info@next2care.nl. | Try again in a minute. If it keeps happening, email info@next2care.nl. |
| error.home | Naar start | Go to start |

## confirmations (shared)

| Key | NL | EN |
|---|---|---|
| confirm.withdrawSignup.undo | Afgemeld. Ongedaan maken? | Withdrawn. Undo? |
| confirm.leaveForm.title | Wijzigingen niet opgeslagen | Unsaved changes |
| confirm.leaveForm.body | Als je nu weggaat, ben je je wijzigingen kwijt. | If you leave now, your changes will be lost. |
| confirm.leaveForm.leave | Weggaan zonder opslaan | Leave without saving |
| confirm.leaveForm.stay | Verder bewerken | Keep editing |

---

## /account and /meldingen

| Key | NL | EN |
|---|---|---|
| account.title | Account | Account |
| account.details | Gegevens | Details |
| account.email.change | Wil je een ander e-mailadres? Vraag het aan Next2Care. | Want a different email address? Ask Next2Care. |
| account.password.title | Wachtwoord wijzigen | Change password |
| account.password.current | Huidig wachtwoord | Current password |
| account.password.new | Nieuw wachtwoord | New password |
| account.password.submit | Wachtwoord wijzigen | Change password |
| account.password.wrong | Je huidige wachtwoord klopt niet. Probeer het opnieuw. | Your current password is incorrect. Try again. |
| account.lang.title | Taal | Language |
| account.lang.nl | Nederlands | Nederlands |
| account.lang.en | English | English |
| account.notify.title | Meldingen | Notifications |
| account.notify.lead | Kies welke meldingen je wilt krijgen. Je ziet ze altijd nog bij Meldingen in de app. | Choose which notifications you want. You'll still see them under Notifications in the app. |
| account.notify.newOpdracht | Nieuwe opdracht die bij je past | New assignment that matches you |
| account.notify.urgent | Urgente opdracht | Urgent assignment |
| account.notify.signup | Nieuwe aanmelding | New sign-up |
| account.notify.placement | Plaatsing of aanbod | Placement or offer |
| account.notify.change | Wijziging of annulering | Change or cancellation |
| account.notify.hours | Uren (ingediend, akkoord, teruggestuurd) | Hours (submitted, approved, returned) |
| account.notify.payment | Factuur en betaling | Invoice and payment |
| account.notify.locked | Wijzigingen en annuleringen van je eigen opdrachten krijg je altijd. | You always get changes and cancellations for your own assignments. |
| account.logoutAll | Uitloggen op alle apparaten | Log out on all devices |
| notifications.title | Meldingen | Notifications |
| notifications.markAll | Alles als gelezen markeren | Mark all as read |
| notifications.empty | Nog geen meldingen. Nieuwe opdrachten en wijzigingen verschijnen hier. | No notifications yet. New assignments and changes show up here. |

## notification texts (in-app; email uses the `.mail` variant, minimal data per B-SEC-9)

| Key | NL | EN |
|---|---|---|
| notify.newOpdracht | Nieuwe opdracht: {function} op {date} bij {institution} | New assignment: {function} on {date} at {institution} |
| notify.newOpdracht.mail | Er is een nieuwe opdracht op {date}. Log in om te bekijken. | There's a new assignment on {date}. Log in to view it. |
| notify.urgent | Urgent: {function} op {date} bij {institution} | Urgent: {function} on {date} at {institution} |
| notify.urgent.mail | Er is een urgente opdracht op {date}. Log in om te bekijken. | There's an urgent assignment on {date}. Log in to view it. |
| notify.signup | Nieuwe aanmelding voor {function} op {date} | New sign-up for {function} on {date} |
| notify.signup.mail | Er is een nieuwe aanmelding. Log in om te bekijken. | There's a new sign-up. Log in to view it. |
| notify.offer | Next2Care biedt je een opdracht aan op {date}. Jij beslist. | Next2Care is offering you an assignment on {date}. It's your call. |
| notify.offer.mail | Je hebt een aanbod voor {date}. Log in om te bekijken. | You have an offer for {date}. Log in to view it. |
| notify.offerAccepted | Aanbod aangenomen: {function} op {date} | Offer accepted: {function} on {date} |
| notify.offerDeclined | Aanbod afgewezen: {function} op {date} | Offer declined: {function} on {date} |
| notify.offerExpired | Aanbod verlopen: {function} op {date} | Offer expired: {function} on {date} |
| notify.placed | Geplaatst: {function} op {date} bij {institution} | Placed: {function} on {date} at {institution} |
| notify.placed.mail | Je plaatsing op {date} is bevestigd. Log in voor de details. | Your placement on {date} is confirmed. Log in for details. |
| notify.placedPlanner | Opdracht op {date} is geplaatst | Assignment on {date} is placed |
| notify.notPlaced | Je aanmelding voor {date} is niet geplaatst. Reden: {reason} | Your sign-up for {date} was not placed. Reason: {reason} |
| notify.changed | Opdracht op {date} is gewijzigd. Bekijk de nieuwe gegevens. | Assignment on {date} has changed. View the new details. |
| notify.changed.mail | Een opdracht op {date} is gewijzigd. Log in om te bekijken. | An assignment on {date} has changed. Log in to view it. |
| notify.cancelled | Opdracht op {date} is geannuleerd. Reden: {reason} | Assignment on {date} was cancelled. Reason: {reason} |
| notify.cancelled.mail | Een opdracht op {date} is geannuleerd. Log in om te bekijken. | An assignment on {date} was cancelled. Log in to view it. |
| notify.unplaced | Je plaatsing op {date} is ingetrokken. Bekijk de details. | Your placement on {date} was withdrawn. View the details. |
| notify.hoursSubmitted | Uren ingediend voor {date} | Hours submitted for {date} |
| notify.hoursApproved | Akkoord op je uren van {date} | Your hours for {date} are approved |
| notify.hoursReturned | Uren van {date} teruggestuurd met een opmerking | Hours for {date} returned with a note |
| notify.hoursReminder | Je kunt de uren van {date} indienen | You can submit your hours for {date} |
| notify.invoiced | Uren van {date} zijn gefactureerd | Hours for {date} have been invoiced |
| notify.paid | Uren van {date} zijn betaald | Hours for {date} have been paid |
| notify.deletionRequest | Nieuw verwijderverzoek | New deletion request |
| notify.deletionDone.mail | Je account bij Next2Care Planning is verwijderd. Gegevens voor facturen bewaren we 7 jaar, los van je account. | Your Next2Care Planning account has been deleted. Invoice data is kept for 7 years, separate from your account. |

---

## Screen-reader text (B-A11Y-5)

Visible text stays short; these go in `aria-label` or a visually-hidden span. Build from `Intl.DateTimeFormat(locale, { weekday:'long', day:'numeric', month:'long', timeZone:'Europe/Amsterdam' })` and 24-hour times.

| Key | NL | EN |
|---|---|---|
| a11y.timeRange | {date}, {start} tot {end} | {date}, {start} to {end} |
| a11y.timeRange.overnight | {date} {start} tot {nextDate} {end} | {date} {start} to {nextDate} {end} |
| a11y.rate | {amount} per uur | {amount} per hour |
| a11y.strip.zzp | {function} bij {institution}, {department}. {timeRange}. {rate}. Status: {status}. | {function} at {institution}, {department}. {timeRange}. {rate}. Status: {status}. |
| a11y.strip.planner | {function}, {department}. {timeRange}. Status: {status}. {who}. | {function}, {department}. {timeRange}. Status: {status}. {who}. |
| a11y.fillBar | {placed} van {total} opdrachten geplaatst, {open} open | {placed} of {total} assignments placed, {open} open |
| a11y.externalLink | (opent in nieuw tabblad) | (opens in a new tab) |
| a11y.badgeCount | {count} nieuw | {count} new |
| a11y.statusIcon | Status: {status} | Status: {status} |
| a11y.liveUpdated | Planning bijgewerkt | Planning updated |

Examples: "maandag 7 december, 07:00 tot 15:00" / "Monday 7 December, 07:00 to 15:00". Overnight: "maandag 7 december 23:00 tot dinsdag 8 december 07:00". Money: "42,50 euro per uur" (screen readers read `€ 42,50` correctly in NL when `lang="nl"`; do not spell it out by hand). Never read the `+1` chip; it is `aria-hidden`.

## Legal pages (headings only; body from `../legal/privacyverklaring-concept.md` and the lawyer)

| Key | NL | EN |
|---|---|---|
| privacy.title | Privacyverklaring | Privacy statement |
| privacy.cookies.title | Cookies | Cookies |
| privacy.cookies.body | We gebruiken alleen functionele cookies, geen tracking. | We only use functional cookies, no tracking. |
| privacy.toc | Op deze pagina | On this page |
| terms.page.title | Voorwaarden | Terms of use |
| terms.page.placeholder | Deze voorwaarden worden nog juridisch gecontroleerd. De definitieve tekst volgt. | These terms are still under legal review. The final text will follow. |
