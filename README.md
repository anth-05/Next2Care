# Next2Care Planning

Planningssysteem voor Next2Care: zorginstellingen zetten opdrachten open, zzp'ers melden zich aan of krijgen een opdracht aangeboden, Next2Care bevestigt de plaatsing. Uren indienen, akkoord geven en het urenoverzicht per maand zitten erin. Alles live, zonder losse mails en Excel-lijsten.

## Stand van zaken

| Onderdeel | Status |
| --- | --- |
| Werkend prototype (alle rollen, live planning, inlogportaal) | Klaar, zie `prototype/` |
| Datamodel, regels, inloggen, rechten per rol, servicelaag, NL/EN, privacy- en voorwaardenpagina | Klaar (kern) |
| Schermen per rol (beheer, planner, zzp'er) | In opbouw op de servicelaag |
| MongoDB Atlas koppelen en live zetten op Render | Na de schermen |

Hoe de code in elkaar zit, welke servicefuncties er zijn en wie ze mag aanroepen: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Techniek

- **Next.js 15** (App Router, Server Components + Server Actions, TypeScript)
- **MongoDB** via Mongoose (`src/models/`), alle regels en toegangscontroles in `src/server/`
- Eigen login: e-mail + wachtwoord (bcrypt), sessies in de database, uitnodigings- en herstellinks
- Nederlands standaard, Engels via de NL | EN-knop
- Lettertypen staan op onze eigen server (geen Google), geen tracking, alleen functionele cookies
- Tests met Vitest; GitHub Actions draait ook de tests tegen een echte MongoDB

## Lokaal starten

```bash
npm ci
cp .env.example .env.local   # vul minstens MONGODB_URI en APP_URL in
npm run dev                  # http://localhost:3000
```

`GET /api/health` laat zien of de database bereikbaar is.

### Eerste beheerder aanmaken

```bash
npm run create-admin -- --email jay@next2care.nl --name "Jay Burke"
```

Het script toont een eenmalige link (7 dagen geldig). Open die, kies een wachtwoord en bevestig de voorwaarden. Er staat nooit een wachtwoord op de opdrachtregel. Nog een keer draaien voor dezelfde beheerder (zolang er geen wachtwoord is) geeft een nieuwe link. Daarna nodigt de beheerder alle anderen uit in de app; die krijgen ook een kopieerbare link (er gaat in v1 nog geen e-mail uit).

### Handige commando's

| Commando | Wat |
| --- | --- |
| `npm test` | Unittests (regels, wachtwoordbeleid, vertalingen) |
| `npm run test:integration` | Tests tegen een echte MongoDB (`MONGODB_URI` nodig; anders overgeslagen) |
| `npm run lint` / `npx tsc --noEmit` / `npm run build` | Controles die ook in CI draaien |
| `npm run retention` | Bewaartermijnen nu toepassen (gebeurt ook vanzelf, hooguit één keer per 24 uur) |
| `ALLOW_DEMO_SEED=true npm run seed:demo` | Duidelijk nepgegevens (`@demo.invalid`) in een **test**database |
| `npm run i18n:gen` | Teksten opnieuw genereren uit `docs/crew/design/copy.nl-en.md` |

## MongoDB koppelen (Atlas)

1. Maak een gratis cluster op [MongoDB Atlas](https://www.mongodb.com/atlas), regio **Europa** (bijv. Frankfurt of Amsterdam), voor de AVG.
2. *Database Access*: maak een databasegebruiker met een sterk wachtwoord en alleen de rechten die nodig zijn.
3. *Network Access*: voeg het IP-adres van je hosting toe (voor lokaal testen je eigen IP).
4. *Connect → Drivers*: kopieer de connection string naar `MONGODB_URI` in `.env.local` (en later in de hostingomgeving).
5. Start de app en open `/api/health`: daar staat `"db": "verbonden"`.

## Datamodel

| Collectie | Inhoud |
| --- | --- |
| `users` | Inlogaccounts met rol (admin, planner, zzp), taal, akkoord op voorwaarden, meldingsinstellingen |
| `sessions`, `tokens`, `loginAttempts` | Sessies (alleen hash), uitnodigings- en herstellinks (eenmalig, alleen hash), inlogpogingen |
| `institutions` | Zorginstellingen met afdelingen (adres, aankomstinfo, contactpersoon) |
| `zzpProfiles` | Zzp'ers: functies, eigen tarief, KvK, beschikbaarheid, controles (BIG/VOG: alleen datum en wie) |
| `shifts` | Opdrachten met aanmeldingen, aanbod, plaatsing (met afgesproken tarief), uren en annulering |
| `notifications` | Meldingen in de app |
| `auditLogs` | Wie wat wanneer heeft gewijzigd (zonder wachtwoorden of tokens) |
| `settings` | Annuleringsvoorwaarden, versie voorwaarden, betaaltermijn, laatste bewaartermijn-run |

Bedragen staan in centen, datums als `JJJJ-MM-DD` (Nederlandse tijd). Geen patiëntgegevens en geen BSN: opdrachten beschrijven alleen afdeling en functie.

## Klantdemo

`prototype/next2care-demo.html` is een losse demoversie voor de klant: voorbeeldgegevens (datums lopen mee met vandaag), vrij wisselen tussen rollen, een rondleiding in 9 stappen en een knop "Opnieuw beginnen". Hij heeft geen login of database nodig en synchroniseert live tussen twee open vensters. De demo wordt gebouwd uit het prototype:

```bash
cd prototype && node build-demo.js   # gebruikt demo-layer.js en demo-ui.js
```

## Prototype en tests

`prototype/next2care-planning.html` is het werkende prototype (gepubliceerd op claude.ai). In `prototype/tests/` staan de automatische controles (happy flow, sad flow, inloggen):

```bash
cd prototype/tests && npm init -y && npm i jsdom@24
node flows.js ../next2care-planning.html
node extra.js ../next2care-planning.html
node login.js ../next2care-planning.html
```
