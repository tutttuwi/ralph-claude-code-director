import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        ralph: {
          bg: '#0b1020',
          surface: '#101530',
          border: '#1f2546',
          accent: '#7aa2ff',
          ok: '#5fd07a',
          warn: '#f4c150',
          danger: '#ef6b6b',
        },
      },
    },
  },
  plugins: [],
};

export default config;
