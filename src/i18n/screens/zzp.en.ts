import type { zzpNl } from "./zzp.nl";

/** English for every key in zzp.nl.ts. */
export const zzpEn: Record<keyof typeof zzpNl, string> = {
  "zzp.nav.label": "Main menu",
  "zzp.nav.hoursBadge": "{count, plural, one {# assignment to submit hours for} other {# assignments to submit hours for}}",
  "zzp.loading": "Loading assignments…",
  "zzp.back.mine": "My assignments",
  "zzp.back.open": "Open assignments",

  "zzp.home.availabilityLink.sub": "Entirely up to you.",
  "zzp.home.cancelled": "Cancelled",
  "zzp.home.cancelled.reason": "This assignment was cancelled. Reason: {reason}",

  "zzp.facts.rate": "Rate",
  "zzp.facts.when": "Date and time",
  "zzp.facts.function": "Role",
  "zzp.facts.place": "Location",
  "zzp.facts.contact": "Contact on arrival: {name}",

  "zzp.detail.title": "Assignment",
  "zzp.detail.next": "What you can do now",

  "zzp.open.count": "{count, plural, =0 {No assignments} one {# assignment} other {# assignments}}",
  "zzp.open.urgentTitle": "Urgent",
  "zzp.open.allTitle": "All open assignments",
  "zzp.open.empty.why": "You only see assignments for the roles in your profile, on days you haven't marked as unavailable.",
  "zzp.open.filter.function.all": "All roles",
  "zzp.open.ownRateNote": "You'll sign up with your own rate: {rate}.",
  "zzp.open.otherRate": "Propose a different rate",
  "zzp.open.rateLabel": "Your hourly rate",
  "zzp.open.rateHint": "The assignment's rate is {rate}. Leave the field empty to use your own rate from your profile.",
  "zzp.open.signupWithRate": "Sign up at this rate",
  "zzp.signup.withRate": "Signed up at {rate}.",

  "zzp.avail.howto": "Tap a day to mark it unavailable. Tap again to undo.",
  "zzp.avail.short.off": "Off",

  "zzp.hours.paymentTerm": "Payment term: {days} days after your hours are approved.",
  "zzp.hours.submittedOn": "Submitted on {date}",
  "zzp.hours.approvedOn": "Approved on {date}",
  "zzp.hours.empty.upcoming": "{count, plural, one {You have # more assignment this month. Submit your hours here once it's done.} other {You have # more assignments this month. Submit your hours here once they're done.}}",

  "zzp.profile.email": "Email address",
  "zzp.profile.functions.none": "No roles recorded yet.",
  "zzp.profile.functions.ask": "Want to add or remove a role? Ask Next2Care at info@next2care.nl.",
  "zzp.profile.account": "Password, language and notifications",
  "zzp.profile.delete.requested": "Deletion requested",
  "zzp.profile.delete.withdraw": "Withdraw request",
  "zzp.profile.delete.withdrawn": "Deletion request withdrawn",
};
