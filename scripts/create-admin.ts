/**
 * Bootstrap the first Next2Care admin:
 *   npm run create-admin -- --email jay@next2care.nl --name "Jay Burke"
 * Prints a one-time link (valid 7 days) to set the password. No password on the command line.
 * Running it again for an admin who has not set a password yet prints a fresh link.
 */
import "./_env";
import mongoose from "mongoose";
import { connectDb } from "@/lib/db";
import { User } from "@/models";
import { issueToken } from "@/server/auth";
import { audit } from "@/server/audit";
import { zEmail, zName } from "@/server/validation";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  const email = zEmail.safeParse(arg("email") ?? "");
  const name = zName.safeParse(arg("name") ?? "");
  if (!email.success || !name.success) {
    console.error('Usage: npm run create-admin -- --email you@example.nl --name "Your Name"');
    process.exit(2);
  }
  await connectDb();
  const existing = await User.findOne({ email: email.data }).lean();
  if (existing && (existing.role !== "admin" || existing.passwordHash)) {
    console.error("An account with this e-mail address already exists. Use the app to manage it (or a reset link).");
    process.exit(1);
  }
  let userId = existing ? String(existing._id) : "";
  if (!existing) {
    const created = await User.create({ email: email.data, name: name.data, role: "admin", passwordHash: null });
    userId = String(created._id);
    await audit(null, { action: "user.admin_bootstrapped", entity: "user", entityId: created._id, after: { email: email.data, role: "admin" } });
  }
  const { url, expiresAt } = await issueToken(userId, "invite");
  console.log("\nAdmin account ready. Open this link once to set the password (valid until " + expiresAt.toISOString() + "):\n");
  console.log("  " + url + "\n");
  console.log("Set APP_URL to the public address of the app if this link does not point to it.\n");
}

main()
  .catch((err) => {
    console.error("create-admin failed:", (err as Error).message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
