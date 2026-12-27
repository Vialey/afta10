import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src"), "server-only": path.resolve(__dirname, "src/test/empty.ts") } },
  // Only the logic tests in src/; the browser tests in e2e/ run with Playwright (npm run e2e).
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
