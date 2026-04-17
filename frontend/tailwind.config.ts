import type { Config } from "tailwindcss"

const config: Config = {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Dark trading theme — slate-based
        background: {
          DEFAULT: "#0f172a",   // slate-900
          secondary: "#1e293b", // slate-800
          tertiary: "#334155",  // slate-700
        },
        surface: {
          DEFAULT: "#1e293b",   // slate-800
          hover: "#334155",     // slate-700
          border: "#475569",    // slate-600
        },
        primary: {
          DEFAULT: "#3b82f6",   // blue-500
          hover: "#2563eb",     // blue-600
          foreground: "#ffffff",
        },
        accent: {
          green: "#22c55e",     // green-500 — profit / positive
          red: "#ef4444",       // red-500  — loss / negative
          yellow: "#eab308",    // yellow-500 — pending / warning
          blue: "#3b82f6",      // blue-500  — running / info
          gray: "#6b7280",      // gray-500  — cancelled / neutral
        },
        text: {
          primary: "#f1f5f9",   // slate-100
          secondary: "#94a3b8", // slate-400
          muted: "#64748b",     // slate-500
        },
      },
    },
  },
  plugins: [],
}

export default config
