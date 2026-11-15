/**
 * Tailwind CSS — design system Atlas Voyage.
 * Source : frontend/css/tailwind/input.css  ->  sortie compilée : frontend/css/app.css
 *   npm run css:build   (une fois)      npm run css:watch   (pendant le développement)
 */
const brand = {
  50: "#EEF4FF", 100: "#DCE7FD", 200: "#B9CEFA", 300: "#8AACF3", 400: "#5583E8",
  500: "#2F62D6", 600: "#1A4BB5", 700: "#0B3A8C", 800: "#0A2F73", 900: "#0A2A66", 950: "#061A42",
};
const accent = {
  50: "#FFF8E6", 100: "#FFEDBF", 200: "#FFDD80", 300: "#FFCB40", 400: "#FFB800",
  500: "#E6A200", 600: "#B97F00", 700: "#8C5F00", 800: "#6B4900", 900: "#4A3200",
};

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./frontend/*.html",
    "./frontend/{admin,agent,client,supplier}/**/*.{html,js}",
    "./frontend/js/**/*.js",
  ],
  theme: {
    extend: {
      colors: {
        brand,
        accent,
        terracotta: { 50: "#FBEFEC", 100: "#F5D8D0", 500: "#C8553D", 600: "#A84430", 700: "#84341F" },
        // Noms historiques utilisés dans les espaces fournisseur et agent.
        atlas: {
          navy: brand[900], royal: brand[700], dark: brand[950], amber: accent[400],
          ink: "#0F1B3D", muted: "#667085", border: "#E5E9F0", page: "#F4F6F9", canvas: "#F4F6F9",
        },
        ink: { DEFAULT: "#0F1B3D", soft: "#344054", muted: "#667085", faint: "#98A2B3" },
        line: { DEFAULT: "#E5E9F0", strong: "#D0D7E2" },
        canvas: "#F4F6F9",
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "ui-sans-serif", "system-ui", "-apple-system", '"Segoe UI"', "Roboto", "Arial", "sans-serif"],
        display: ['"Plus Jakarta Sans"', "ui-sans-serif", "system-ui", "sans-serif"],
        arabic: ['"Noto Sans Arabic"', '"Plus Jakarta Sans"', "sans-serif"],
      },
      borderRadius: { xl: "0.875rem", "2xl": "1.125rem", "3xl": "1.5rem" },
      boxShadow: {
        card: "0 1px 2px rgba(15,27,61,.04), 0 1px 3px rgba(15,27,61,.06)",
        "card-hover": "0 10px 30px -12px rgba(15,27,61,.22)",
        pop: "0 18px 40px -12px rgba(15,27,61,.28)",
        focus: "0 0 0 3px rgba(47,98,214,.25)",
      },
      keyframes: {
        "fade-in": { from: { opacity: 0, transform: "translateY(4px)" }, to: { opacity: 1, transform: "none" } },
      },
      animation: { "fade-in": "fade-in .18s ease-out" },
    },
  },
  // `.container` existe déjà dans le site public (largeur max 1180 px) : on garde celle-là.
  corePlugins: { container: false },
  plugins: [],
};
