import type { sharedNl } from "./shared.nl";

/** English for every key in shared.nl.ts. */
export const sharedEn: Record<keyof typeof sharedNl, string> = {
  "shared.meta.title": "{page} · Next2Care Planning",

  "shared.notifications.allRead": "You've read everything.",
  "shared.notifications.new": "New",

  "shared.account.lead": "Your details, password, language and notifications.",
  "shared.account.name": "Name",
  "shared.account.email": "Email address",
  "shared.account.role": "Role",
  "shared.account.password.otherSessions": "After the change you'll be logged out on your other devices.",
  "shared.account.notify.save": "Save notifications",
  "shared.account.notify.none": "There are no notifications to switch off for your role.",
  "shared.account.notify.always": "You always get notifications about your account, such as a deletion request.",
  "shared.account.sessions.title": "Logging in",
  "shared.account.logoutAll.hint": "Still logged in somewhere, for example on a shared computer? Log out everywhere.",
  "shared.account.logoutAll.confirm.title": "Log out on all devices?",
  "shared.account.logoutAll.confirm.body": "You'll be logged out everywhere, including this device. Then log in again.",
  "shared.account.data.title": "Your data",
  "shared.account.export": "Download my data",
  "shared.account.export.hint": "A JSON file with your account, notifications and what you recorded in the app.",
  "shared.account.delete": "Request account deletion",
  "shared.account.delete.hint": "Next2Care processes your request. Data the law asks us to keep, such as for invoices, is stored separately.",
  "shared.account.delete.confirm.title": "Have your account deleted?",
  "shared.account.delete.confirm.body": "Next2Care processes your request. Until then you can keep logging in, and you can still withdraw the request.",
  "shared.account.delete.confirm.button": "Request deletion",
  "shared.account.delete.pending": "Deletion request submitted on {date}. Next2Care is handling it.",
  "shared.account.delete.withdraw": "Withdraw request",
  "shared.account.delete.done": "Deletion request submitted",
  "shared.account.delete.withdrawn": "Deletion request withdrawn",
  "shared.account.admin.noDelete": "An admin account is deleted by another Next2Care admin.",
};
