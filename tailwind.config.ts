import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        // Modern Civic Tech primary tokens
        canvas: "#F6F7F9",
        card: "#FFFFFF",
        forensic: "#F8FAFC",
        line: "#E4E7EC",
        "line-strong": "#CBD5E1",
        obsidian: "#0F172A",
        "obsidian-hover": "#1E293B",
        slateink: "#475569",
        cobalt: "#1D4ED8",
        "cobalt-tint": "#EFF6FF",
        "cobalt-border": "#BFDBFE",
        "status-verified-text": "#047857",
        "status-verified-bg": "#ECFDF5",
        "status-verified-border": "#A7F3D0",
        "status-misleading-text": "#B45309",
        "status-misleading-bg": "#FFFBEB",
        "status-misleading-border": "#FDE68A",
        "status-manipulated-text": "#BE123C",
        "status-manipulated-bg": "#FFF1F2",
        "status-manipulated-border": "#FECDD3",
        "status-satire-text": "#4338CA",
        "status-satire-bg": "#EEF2FF",
        "status-satire-border": "#C7D2FE",

        // Harmonized semantic aliases so subpages stay cohesive
        newsprint: "#F6F7F9",
        paper: "#FFFFFF",
        ink: "#0F172A",
        graphite: "#475569",
        rule: "#E4E7EC",
        editorial: "#1D4ED8",
        "editorial-hover": "#1E40AF",
        amber: "#B45309",
        stamp: {
          verified: {
            text: "#047857",
            bg: "#ECFDF5",
            border: "#A7F3D0"
          },
          warning: {
            text: "#B45309",
            bg: "#FFFBEB",
            border: "#FDE68A"
          },
          danger: {
            text: "#BE123C",
            bg: "#FFF1F2",
            border: "#FECDD3"
          },
          info: {
            text: "#4338CA",
            bg: "#EEF2FF",
            border: "#C7D2FE"
          }
        }
      },
      fontFamily: {
        sans: ["var(--font-plus-jakarta-sans)", "system-ui", "sans-serif"],
        serif: ["var(--font-plus-jakarta-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "monospace"]
      },
      borderRadius: {
        card: "16px",
        "card-lg": "20px",
        queue: "12px",
        control: "10px"
      },
      boxShadow: {
        ambient: "0 4px 20px -4px rgba(15, 23, 42, 0.05)",
        editorial: "0 4px 20px -4px rgba(15, 23, 42, 0.05)",
        card: "0 10px 28px -8px rgba(15, 23, 42, 0.1)"
      }
    }
  },
  plugins: []
};

export default config;
