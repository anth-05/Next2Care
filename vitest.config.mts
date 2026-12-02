import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    env: { NODE_ENV: "test", BCRYPT_COST: "4" },
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // Integration tests share one database: run files one after another.
    fileParallelism: false,
  },
});
