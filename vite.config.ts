import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// The 3D code (three, react-three-fiber, src/three) is reached only through ExplorerShell's dynamic
// import("@/three/scene3d"), so Rollup puts it in its own `scene3d-*.js` chunk. No manualChunks: those pull shared
// dependencies such as React into the chunk. scripts/check-budget.mjs fails the build if any HTML references it.
export default defineConfig({
  server: { host: "::", port: 8080 },
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
});
