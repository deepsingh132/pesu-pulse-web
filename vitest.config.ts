import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    clearMocks: true,
    restoreMocks: true,
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      reportsDirectory: "coverage",
      include: [
        "src/components/ui.tsx",
        "src/components/FormattedChatInput.tsx",
        "src/components/ChatGif.tsx",
        "src/pages/Trust.tsx",
        "src/lib/api.ts",
        "src/lib/format.ts",
        "src/lib/offline.ts",
        "src/lib/permissions.ts",
      ],
      exclude: ["src/**/*.test.{ts,tsx}", "src/test/**"],
      thresholds: {
        lines: 80,
        functions: 75,
        branches: 65,
        statements: 75,
      },
    },
  },
});
