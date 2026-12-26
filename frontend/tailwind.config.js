/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#0B1120',
        surface: '#151F32',
        'surface-elevated': '#1B2740',
        border: '#263449',
        primary: {
          DEFAULT: '#22C55E',
          hover: '#16A34A',
          muted: 'rgba(34, 197, 94, 0.14)',
        },
        secondary: {
          DEFAULT: '#38BDF8',
          hover: '#0EA5E9',
          muted: 'rgba(56, 189, 248, 0.14)',
        },
        live: '#EF4444',
        ink: {
          primary: '#F8FAFC',
          secondary: '#94A3B8',
          muted: '#64748B',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        card: '0 4px 24px -4px rgba(2, 6, 23, 0.45)',
        glow: '0 0 0 1px rgba(34, 197, 94, 0.25), 0 8px 24px -6px rgba(34, 197, 94, 0.2)',
      },
    },
  },
  plugins: [],
};
