import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "../../packages/shared/src/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-jakarta)", "system-ui", "sans-serif"],
        display: ["var(--font-syne)", "system-ui", "sans-serif"],
      },
      colors: {
        surface: "#0a0f14",
        panel: "#101820",
        accent: "#14b8a6",
        accentSoft: "#5eead4",
        success: "#10b981",
        warning: "#f59e0b",
        danger: "#ef4444",
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(20, 184, 166, 0.3), 0 15px 30px rgba(2, 6, 23, 0.5)",
      },
    },
  },
  plugins: [],
};

export default config;
