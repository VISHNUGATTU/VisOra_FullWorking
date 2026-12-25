/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Outfit"', "system-ui", "sans-serif"],
        display: ['"Outfit"', '"Plus Jakarta Sans"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        visora: {
          obsidian: "#060C1D",
          sapphire: "#0B152E",
          surface: "#112042",
          navy: "#0F4C81",
          indigo: "#312E81",
          iris: "#4F46E5",
          cobalt: "#2563EB",
          cyan: "#06B6D4",
          aqua: "#22D3EE",
          emerald: "#10B981",
          canvas: "#F4F7FC",
        },
      },
      boxShadow: {
        "visora-sm": "0 2px 10px -2px rgba(6, 12, 29, 0.06), 0 1px 3px rgba(6, 12, 29, 0.04)",
        "visora-md": "0 12px 32px -8px rgba(6, 12, 29, 0.10), 0 4px 12px -4px rgba(37, 99, 235, 0.08)",
        "visora-glow": "0 12px 36px -8px rgba(37, 99, 235, 0.35), 0 4px 16px -4px rgba(6, 182, 212, 0.25)",
      },
      keyframes: {
        "fade-in-up": {
          "0%": { opacity: "0", transform: "translateY(10px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "iris-spin": {
          "0%": { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
        "iris-spin-reverse": {
          "0%": { transform: "rotate(360deg)" },
          "100%": { transform: "rotate(0deg)" },
        },
        "aura-pulse": {
          "0%, 100%": { opacity: "0.55", transform: "scale(1)" },
          "50%": { opacity: "0.9", transform: "scale(1.06)" },
        },
      },
      animation: {
        "fade-in-up": "fade-in-up 0.4s cubic-bezier(0.16, 1, 0.3, 1) both",
        "iris-spin": "iris-spin 22s linear infinite",
        "iris-spin-reverse": "iris-spin-reverse 16s linear infinite",
        "aura-pulse": "aura-pulse 6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
