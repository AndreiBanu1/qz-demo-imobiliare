/** @type {import('tailwindcss').Config} */
export default {
  future: { hoverOnlyWhenSupported: true },
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Brand: a deep ink blue and a warm paper. Never green, amber or grey: those are the status colours (spec §7.1).
        ink: { 50: "#eef2f8", 100: "#d9e1ee", 200: "#b3c3dd", 600: "#2c4a78", 700: "#22395e", 800: "#1a2c49", 900: "#121f34" },
        paper: "#faf8f4",
        liber: { fill: "#4ade80", text: "#166534", soft: "#dcfce7" },
        rezervat: { fill: "#fbbf24", text: "#92400e", soft: "#fef3c7" },
        vandut: { fill: "#a1a1aa", text: "#3f3f46", soft: "#f4f4f5" },
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        display: ["ui-serif", "Georgia", "Cambria", "Times New Roman", "serif"],
      },
    },
  },
  plugins: [],
};
