import { defineConfig } from "vitest/config";

// Tests that need no Supabase stack.
export default defineConfig({
  test: { include: ["unit/**/*.test.ts"] },
});
