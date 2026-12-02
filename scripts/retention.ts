/** Run the retention job now: `npm run retention` (e.g. from a Render cron job). */
import "./_env";
import mongoose from "mongoose";
import { runRetention } from "@/server/services/retention";

runRetention()
  .then((report) => console.log(JSON.stringify(report, null, 2)))
  .catch((err) => {
    console.error("Retention failed:", (err as Error).message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
