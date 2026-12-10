import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
  test: {
    environment: "node",
    server: { deps: { inline: ["next-auth"] } },
    include: ["tests/**/*.test.ts"],
    // Gives every test file its own throw-away database (studyconnect_test_*),
    // so tests can never read or write the real MONGODB_DB.
    setupFiles: ["./tests/helpers/setup.ts"],
  },
});
