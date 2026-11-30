/** Tailwind config mirroring the approved design's theme tokens. */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        primary: "rgb(var(--primary) / <alpha-value>)",
        "primary-foreground": "rgb(var(--primary-foreground) / <alpha-value>)",
        secondary: "rgb(var(--secondary) / <alpha-value>)",
        "secondary-foreground": "rgb(var(--secondary-foreground) / <alpha-value>)",
        accent: "rgb(var(--accent) / <alpha-value>)",
        "accent-foreground": "rgb(var(--accent-foreground) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
        "surface-alt": "rgb(var(--surface-alt) / <alpha-value>)",
        foreground: "rgb(var(--foreground) / <alpha-value>)",
        muted: "rgb(var(--muted) / <alpha-value>)",
        "muted-foreground": "rgb(var(--muted-foreground) / <alpha-value>)",
        border: "rgb(var(--border) / <alpha-value>)",
        success: "rgb(var(--success) / <alpha-value>)",
        "success-foreground": "rgb(var(--success-foreground) / <alpha-value>)",
        warning: "rgb(var(--warning) / <alpha-value>)",
        "warning-foreground": "rgb(var(--warning-foreground) / <alpha-value>)",
        error: "rgb(var(--error) / <alpha-value>)",
        "error-foreground": "rgb(var(--error-foreground) / <alpha-value>)",
        info: "rgb(var(--info) / <alpha-value>)",
        "info-foreground": "rgb(var(--info-foreground) / <alpha-value>)",
        "chart-1": "rgb(var(--chart-1) / <alpha-value>)",
        "chart-2": "rgb(var(--chart-2) / <alpha-value>)",
        "chart-3": "rgb(var(--chart-3) / <alpha-value>)",
        "chart-4": "rgb(var(--chart-4) / <alpha-value>)",
        "chart-5": "rgb(var(--chart-5) / <alpha-value>)"
      },
      fontFamily: { sans: ["var(--font-sans)"], display: ["var(--font-display)"] },
      borderRadius: {
        sm: "calc(var(--radius) * 0.5)", md: "calc(var(--radius) * 0.75)",
        DEFAULT: "var(--radius)", lg: "var(--radius)",
        xl: "calc(var(--radius) * 1.5)"
      },
      boxShadow: {
        DEFAULT: "var(--shadow-md)", sm: "var(--shadow-sm)",
        md: "var(--shadow-md)", lg: "var(--shadow-lg)", xl: "var(--shadow-xl)"
      }
    }
  },
  plugins: []
};
