import { defineConfig } from "vitest/config";

export default defineConfig({
  base: "/carrier-trap/",
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
