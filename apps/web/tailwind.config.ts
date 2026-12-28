import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        navy: '#0F172A',
        action: {
          DEFAULT: '#2563EB',
          hover: '#1D4ED8',
        },
        amber: {
          brand: '#D97706',
          accent: '#F59E0B',
        },
        canvas: '#F8FAFC',
        surface: '#FFFFFF',
        border: '#E2E8F0',
        status: {
          info: '#0284C7',
          indigo: '#4F46E5',
          amber: '#D97706',
          orange: '#EA580C',
          success: '#059669',
          neutral: '#64748B',
          danger: '#DC2626',
        },
      },
      fontFamily: {
        sans: [
          'Plus Jakarta Sans',
          'Inter',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'sans-serif',
        ],
        mono: [
          'JetBrains Mono',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
    },
  },
  plugins: [],
};

export default config;
