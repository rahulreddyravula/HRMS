/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class', '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: 'rgb(var(--ph-primary-rgb) / <alpha-value>)',
          hover: 'rgb(var(--ph-primary-hover-rgb) / <alpha-value>)',
          light: 'rgb(var(--ph-primary-light-rgb) / <alpha-value>)',
        },
        secondary: 'rgb(var(--ph-secondary-rgb) / <alpha-value>)',
        background: 'rgb(var(--ph-bg-rgb) / <alpha-value>)',
        surface: {
          DEFAULT: 'rgb(var(--ph-surface-rgb) / <alpha-value>)',
          subtle: 'rgb(var(--ph-surface-subtle-rgb) / <alpha-value>)',
          hover: 'rgb(var(--ph-surface-hover-rgb) / <alpha-value>)',
        },
        ink: 'rgb(var(--ph-ink-rgb) / <alpha-value>)',
        muted: 'rgb(var(--ph-muted-rgb) / <alpha-value>)',
        success: {
          DEFAULT: 'rgb(var(--ph-success-rgb) / <alpha-value>)',
          light: 'rgb(var(--ph-success-light-rgb) / <alpha-value>)',
        },
        warning: {
          DEFAULT: 'rgb(var(--ph-warning-rgb) / <alpha-value>)',
          light: 'rgb(var(--ph-warning-light-rgb) / <alpha-value>)',
        },
        danger: {
          DEFAULT: 'rgb(var(--ph-danger-rgb) / <alpha-value>)',
          light: 'rgb(var(--ph-danger-light-rgb) / <alpha-value>)',
        },
        border: 'rgb(var(--ph-border-rgb) / <alpha-value>)',
      },
      fontFamily: {
        sans: [
          'Inter',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(15, 23, 42, 0.04)',
      },
    },
  },
  plugins: [],
};
