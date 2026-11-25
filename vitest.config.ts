import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  esbuild: { jsx: "automatic" },
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  test: { include: ["tests/unit/**/*.test.{ts,tsx}"], environment: "node" },
});
