/** @type {import('tailwindcss').Config} */

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    container: {
      center: true,
    },
    extend: {
      colors: {
        bg: {
          primary: '#0f111a',
          secondary: '#1a1d2e',
          tertiary: '#252836',
          elevated: '#2d3148',
        },
        accent: {
          cyan: '#00f0ff',
          purple: '#8b5cf6',
          orange: '#f59e0b',
          pink: '#ec4899',
        },
        border: {
          subtle: '#2a2d3e',
          DEFAULT: '#3a3d52',
        },
        text: {
          primary: '#e2e8f0',
          secondary: '#94a3b8',
          muted: '#64748b',
        }
      },
      fontFamily: {
        display: ['Space Grotesk', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      boxShadow: {
        'glow-cyan': '0 0 20px rgba(0, 240, 255, 0.3)',
        'glow-purple': '0 0 20px rgba(139, 92, 246, 0.3)',
      },
    },
  },
  plugins: [],
};
