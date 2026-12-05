/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#030306',
          900: '#07070B',
          850: '#0C0C12',
          800: '#12121A',
          700: '#1C1C26',
        },
        gold: {
          light: '#F5E6BE',
          DEFAULT: '#D4AF37',
          champagne: '#E6C36A',
          amber: '#F59E0B',
          dark: '#997A15',
        },
        titanium: {
          DEFAULT: '#71717A',
          light: '#A1A1AA',
          dark: '#3F3F46',
        },
        bull: '#10B981',
        bear: '#F43F5E',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
        display: ['Cinzel', 'Playfair Display', 'serif'],
      },
      animation: {
        'pulse-slow': 'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'spin-slow': 'spin 20s linear infinite',
        'float': 'float 5s ease-in-out infinite',
        'gold-shimmer': 'shimmer 3s ease-in-out infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        shimmer: {
          '0%, 100%': { opacity: '0.7' },
          '50%': { opacity: '1' },
        }
      },
      backdropBlur: {
        'xs': '2px',
        '3xl': '32px',
      }
    },
  },
  plugins: [],
}
