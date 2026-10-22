/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#222222',
          900: '#222222',
          800: '#2E2F31',
          700: '#3D3F42',
          600: '#53565A',
          500: '#6E7175',
          400: '#888B8D',
          300: '#D8D8D8',
          200: '#E4E3E0',
          100: '#EFEEEB',
          50: '#F7F6F3',
        },
        brand: {
          900: '#691C32',
          800: '#9F2241',
          700: '#8A1D39',
          600: '#9F2241',
          500: '#B4415E',
          400: '#C9788C',
          300: '#D8D8D8',
          100: '#EDEBE6',
          50: '#F7F6F3',
        },
        accent: {
          amber: '#AB9470',
          green: '#235B4E',
          red: '#9F2241',
        },
      },
      fontFamily: {
        sans: ['Aptos', '"Segoe UI"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        panel: '0 1px 2px 0 rgba(34, 34, 34, 0.05), 0 1px 3px 0 rgba(34, 34, 34, 0.07)',
      },
    },
  },
  plugins: [],
}
