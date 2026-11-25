import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

// The 3D code may only be reached through ExplorerShell's dynamic import() (spec §11), so static imports of
// three, @react-three/* or src/three are banned everywhere outside src/three.
const no3dImports = {
  "no-restricted-imports": [
    "error",
    { patterns: [{ group: ["three", "three/*", "@react-three/*", "@/three/*", "**/three/*"], message: "3D code loads only through ExplorerShell's dynamic import()." }] },
  ],
};

export default tseslint.config(
  { ignores: ["dist", "dist-ssr", ".wrangler", "node_modules", "test-results", "playwright-report"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: { ecmaVersion: 2022, globals: { ...globals.browser, ...globals.node } },
    plugins: { "react-hooks": reactHooks },
    rules: { ...reactHooks.configs.recommended.rules, ...no3dImports },
  },
  { files: ["src/three/**/*.{ts,tsx}"], rules: { "no-restricted-imports": "off" } },
);
