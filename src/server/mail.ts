import { getConfig } from "./config";

/**
 * Mail sending behind one function (D2). Provider "none" (default): nothing is sent; invite and reset
 * links are shown to the admin as copyable links instead. Add a provider here (Resend/SMTP) later.
 * Keep mails minimal: no personal details beyond what is needed (B-SEC-9), no tracking (B-MAIL-1).
 */
export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

export async function sendMail(msg: MailMessage): Promise<{ sent: boolean }> {
  const cfg = getConfig();
  if (cfg.mailProvider === "none") {
    // Do not log the recipient or body: they can hold personal data or one-time links.
    if (process.env.NODE_ENV !== "test") console.info(`[mail:none] not sent: "${msg.subject}"`);
    return { sent: false };
  }
  return { sent: false };
}
