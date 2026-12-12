/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './app/**/*.{js,jsx}',
    './components/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        paper: '#F5F6F4',
        ink: '#1B1D1E',
        line: '#DCDFDA',
        subtle: '#8A8F87',
        danger: '#C0432F',
        // dark mode equivalents
        'paper-dark': '#17181A',
        'ink-dark': '#F2F3F1',
        'line-dark': '#2C2E2E',
        'subtle-dark': '#8C918A',
        'card-dark': '#1F2123',
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        sans: ['Inter', 'sans-serif'],
      },
      borderRadius: {
        xl2: '14px',
      },
    },
  },
  plugins: [],
};
