import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// Everything 3D (three, react-three-fiber, src/three) goes to one chunk, `scene3d`, which only
// ExplorerShell's dynamic import() loads. scripts/check-budget.mjs fails the build if any HTML references it.
export default defineConfig({
  server: { host: "::", port: 8080 },
  plugins: [react()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/node_modules\/(three|@react-three|react-reconciler|its-fine|zustand|suspend-react|react-use-measure)\//.test(id)) return "scene3d";
          if (id.includes("/src/three/")) return "scene3d";
          return undefined;
        },
      },
    },
  },
});
