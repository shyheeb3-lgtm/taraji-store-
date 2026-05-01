/** @type {import('tailwindcss').Config} */
const config = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{js,jsx}",
    "./components/**/*.{js,jsx}",
    "./app/**/*.{js,jsx}",
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: { "2xl": "1400px" },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
        gold: {
          DEFAULT: "#C8972A",
          light: "#E8B84B",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      transitionDuration: {
        180: "180ms",
        600: "600ms",
        800: "800ms",
      },
      transitionTimingFunction: {
        "sidebar": "cubic-bezier(.4,0,.2,1)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        fadeSlideUp: {
          from: { opacity: "0", transform: "translateY(20px)" },
          to:   { opacity: "1", transform: "translateY(0)" },
        },
        cardGlow: {
          "0%,100%": { boxShadow: "0 0 0 1px rgba(200,151,42,.08), 0 4px 24px rgba(0,0,0,.5)" },
          "50%":     { boxShadow: "0 0 0 1px rgba(200,151,42,.18), 0 4px 32px rgba(0,0,0,.6), 0 0 40px rgba(200,151,42,.05)" },
        },
        statPop: {
          "0%":   { opacity: "0", transform: "translateY(12px) scale(.96)" },
          "60%":  { transform: "translateY(-2px) scale(1.01)" },
          "100%": { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        dividerGlow: {
          "0%,100%": { opacity: ".5" },
          "50%":     { opacity: "1" },
        },
        pulseRing: {
          "0%":   { boxShadow: "0 0 0 0 rgba(200,151,42,.35)" },
          "70%":  { boxShadow: "0 0 0 8px rgba(200,151,42,0)" },
          "100%": { boxShadow: "0 0 0 0 rgba(200,151,42,0)" },
        },
        rowIn: {
          from: { opacity: "0", transform: "translateX(-10px)" },
          to:   { opacity: "1", transform: "translateX(0)" },
        },
        panelIn: {
          from: { opacity: "0", transform: "translateX(12px)" },
          to:   { opacity: "1", transform: "translateX(0)" },
        },
        sdbEdgePulse: {
          "0%,100%": { borderRightColor: "rgba(200,151,42,.15)" },
          "50%":     { borderRightColor: "rgba(200,151,42,.35)" },
        },
        logoGlow: {
          "0%,100%": { filter: "drop-shadow(0 0 8px rgba(200,151,42,.35)) drop-shadow(0 0 2px rgba(200,151,42,.2))" },
          "50%":     { filter: "drop-shadow(0 0 20px rgba(200,151,42,.7)) drop-shadow(0 0 7px rgba(200,151,42,.4))" },
        },
        activeBar: {
          from: { transform: "scaleY(0)", opacity: "0" },
          to:   { transform: "scaleY(1)", opacity: "1" },
        },
        tbLinePulse: {
          "0%,100%": { opacity: ".4" },
          "50%":     { opacity: ".85" },
        },
        tbDotPulse: {
          "0%,100%": { boxShadow: "0 0 4px rgba(200,151,42,.4)", opacity: ".5" },
          "50%":     { boxShadow: "0 0 12px rgba(200,151,42,.85)", opacity: "1" },
        },
        avatarPulse: {
          "0%,100%": { boxShadow: "0 0 0 0 rgba(200,151,42,.3)" },
          "50%":     { boxShadow: "0 0 0 8px rgba(200,151,42,0)" },
        },
        cardIn: {
          from: { opacity: "0", transform: "translateY(14px)" },
          to:   { opacity: "1", transform: "translateY(0)" },
        },
        logoPulse: {
          "0%,100%": { filter: "drop-shadow(0 0 18px rgba(200,151,42,.4)) drop-shadow(0 0 5px rgba(200,151,42,.25))" },
          "50%":     { filter: "drop-shadow(0 0 32px rgba(200,151,42,.7)) drop-shadow(0 0 10px rgba(200,151,42,.4))" },
        },
      },
      animation: {
        "accordion-down":  "accordion-down 0.2s ease-out",
        "accordion-up":    "accordion-up 0.2s ease-out",
        "fade-slide-up":   "fadeSlideUp .45s ease both",
        "card-glow":       "cardGlow 5s ease-in-out infinite",
        "stat-pop":        "statPop .5s ease both",
        "divider-glow":    "dividerGlow 3s ease-in-out infinite",
        "pulse-ring":      "pulseRing 3s ease-out infinite",
        "row-in":          "rowIn .4s ease both",
        "panel-in":        "panelIn .5s ease both",
        "sdb-edge-pulse":  "sdbEdgePulse 4s ease-in-out infinite",
        "logo-glow":       "logoGlow 3s ease-in-out infinite",
        "active-bar":      "activeBar .22s ease-out",
        "tb-line-pulse":   "tbLinePulse 3.5s ease-in-out infinite",
        "tb-dot-pulse":    "tbDotPulse 3s ease-in-out infinite",
        "avatar-pulse":    "avatarPulse 3s ease-in-out infinite",
        "card-in":         "cardIn .5s ease both",
        "logo-pulse":      "logoPulse 3s ease-in-out infinite",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
