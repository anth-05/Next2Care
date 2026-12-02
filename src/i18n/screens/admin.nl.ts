/** Extra admin screen keys not in copy.nl-en.md (Dutch, source of truth). Owned by the admin screen coder. */
export const adminNl = {
  "admin.nav.label": "Beheermenu",
  "nav.admin.terms": "Voorwaarden",

  "admin.strip.offeredTo": "Aangeboden aan {name}",
  "admin.strip.signups": "{count, plural, one {# aanmelding} other {# aanmeldingen}}",

  "admin.today.action.open48": "{count, plural, one {# opdracht begint binnen 48 uur en staat open} other {# opdrachten beginnen binnen 48 uur en staan open}}",
  "admin.today.stat.label": "Kerncijfers",
  "admin.today.stat.open48": "open binnen 48 uur",
  "admin.today.stat.urgent": "urgent open",
  "admin.today.stat.signups": "aanmeldingen te bevestigen",
  "admin.today.stat.invoice": "keer uren te factureren",
  "admin.today.empty.body": "Opdrachten van alle instellingen voor vandaag verschijnen hier.",
  "admin.today.open48": "Open binnen 48 uur",
  "admin.today.open48.empty": "Geen open opdrachten in de komende 48 uur.",
  "admin.today.byInstitution.lead": "Opdrachten in de komende 14 dagen.",

  "admin.filter.apply": "Filteren",
  "admin.filter.active": "aan",
  "admin.opdrachten.lead": "Alle opdrachten per week, van alle instellingen.",
  "admin.opdrachten.count": "{count, plural, =0 {Geen opdrachten} one {# opdracht} other {# opdrachten}} in deze week",
  "admin.opdrachten.filter.status.open": "Open",
  "admin.opdrachten.filter.status.aangemeld": "Aangemeld",
  "admin.opdrachten.filter.status.offered": "Aangeboden",
  "admin.opdrachten.filter.status.placed": "Geplaatst",
  "admin.opdrachten.filter.status.urenIngediend": "Uren ingediend",
  "admin.opdrachten.filter.status.cancelled": "Geannuleerd",
  "admin.opdrachten.viewSignups": "Aanmeldingen bekijken",
  "admin.opdrachten.offerEllipsis": "Aanbieden…",
  "admin.strip.dayCount": "{count, plural, one {# opdracht} other {# opdrachten}}",
} as const;
