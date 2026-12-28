/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        gold: {
          50: '#FCF9EE',
          100: '#F7EFD2',
          200: '#EEDCA0',
          300: '#E3C566',
          400: '#D9AE3A',
          500: '#D4AF37',
          600: '#B89122',
          700: '#926F1A',
          800: '#76571B',
          900: '#63471B',
        },
        obsidian: {
          950: '#0A0A0B',
          900: '#111113',
          850: '#16161A',
          800: '#1D1D22',
          700: '#2A2A31',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Playfair Display"', 'Georgia', 'serif'],
      },
      boxShadow: {
        card: '0 1px 3px rgba(17, 17, 19, 0.04), 0 6px 20px rgba(17, 17, 19, 0.04)',
        gold: '0 4px 14px rgba(212, 175, 55, 0.28)',
      },
    },
  },
  plugins: [],
};
