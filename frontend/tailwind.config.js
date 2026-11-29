/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: {
          DEFAULT: '#0B0F17',
          secondary: '#111827',
          card: '#161F30',
          hover: '#1F2B42',
          border: '#24324D',
        },
        brand: {
          DEFAULT: '#10B981', // Emerald primary
          hover: '#059669',
          dim: 'rgba(16, 185, 129, 0.15)',
        },
        bullish: {
          DEFAULT: '#10B981',
          dim: 'rgba(16, 185, 129, 0.12)',
        },
        bearish: {
          DEFAULT: '#EF4444',
          dim: 'rgba(239, 68, 68, 0.12)',
        },
        warning: {
          DEFAULT: '#F59E0B',
          dim: 'rgba(245, 158, 11, 0.15)',
        },
        terminal: {
          text: '#F1F5F9',
          muted: '#94A3B8',
          dim: '#64748B',
        }
      },
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'Courier New', 'monospace'],
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
