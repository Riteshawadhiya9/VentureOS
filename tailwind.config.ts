import type { Config } from "tailwindcss";
import { stitchTheme } from "./src/lib/stitch-theme";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    container: {
      center: true,
      padding: {
        DEFAULT: "1rem",
        md: "1.5rem",
        lg: "2rem",
      },
      screens: { "2xl": "1440px" },
    },
    extend: {
      colors: {
        midnight: "#0B1210",
        forest: "#12372A",
        emerald: "#1D7554",
        champagne: "#C9A96E",
        ivory: "#EDE9DF",
        sage: "#A8B9AD",
        card: "#14231C",
        outline: "#2A3A32",
        "outline-variant": "#1D2C25",
        "surface-low": "#0F1A16",
        "surface-high": "#12372A",
        "surface-highest": "#1A3026",
        "primary-hover": "#248B65",
        "on-primary-container": "#A0F4CA",
        "accent-container": "#2A2418",
        "on-accent-container": "#E4C285",
        success: "#328563",
        warning: "#C9A96E",
        error: "#FF897D",
      },
      fontFamily: {
        heading: ["var(--font-space-grotesk)", "ui-sans-serif", "sans-serif"],
        body: ["var(--font-inter)", "ui-sans-serif", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: {
        DEFAULT: "8px",
        md: "12px",
        lg: "16px",
        xl: "20px",
      },
      transitionDuration: {
        150: "150ms",
        250: "250ms",
      },
    },
  },
  plugins: [],
};

config.theme = { ...config.theme, extend: { ...config.theme?.extend, ...stitchTheme.theme.extend } };

export default config;
