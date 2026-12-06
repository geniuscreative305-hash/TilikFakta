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
        newsprint: "#F8F7F4",
        paper: "#FFFFFF",
        ink: "#161615",
        graphite: "#5C5A54",
        rule: "#DCD9D0",
        editorial: "#1B4332",
        "editorial-hover": "#143326",
        amber: "#D97706",
        stamp: {
          verified: {
            text: "#0F5132",
            bg: "#E8F5EE",
            border: "#A3CFBB"
          },
          warning: {
            text: "#92400E",
            bg: "#FEF3C7",
            border: "#F5C26B"
          },
          danger: {
            text: "#991B1B",
            bg: "#FEE2E2",
            border: "#F1A7A7"
          },
          info: {
            text: "#1E40AF",
            bg: "#DBEAFE",
            border: "#A5C4F7"
          }
        }
      },
      fontFamily: {
        serif: ["var(--font-newsreader)", "Georgia", "serif"],
        sans: ["var(--font-plus-jakarta-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "monospace"]
      },
      boxShadow: {
        editorial: "0 1px 2px rgba(22, 22, 21, 0.04)",
        card: "0 4px 14px rgba(22, 22, 21, 0.06)"
      }
    }
  },
  plugins: []
};

export default config;

