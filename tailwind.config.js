export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
      colors: {
        canvas: '#F5F3FF',
        ink: '#14112B',
        primary: { 50: '#F5F2FF', 100: '#EBE5FF', 200: '#D8CDFF', 500: '#7C5CF0', 600: '#6D45E8', 700: '#5B35CC' },
      },
      keyframes: {
        fadeUp: { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'none' } },
        soldIn: { '0%': { opacity: 0, transform: 'scale(.88)' }, '60%': { opacity: 1, transform: 'scale(1.03)' }, '100%': { opacity: 1, transform: 'scale(1)' } },
        sheetUp: { from: { transform: 'translateY(100%)' }, to: { transform: 'none' } },
        toastIn: { from: { opacity: 0, transform: 'translateY(-8px) scale(.96)' }, to: { opacity: 1, transform: 'none' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
      },
      animation: {
        fadeUp: 'fadeUp .28s ease-out both', soldIn: 'soldIn .45s cubic-bezier(.2,.8,.2,1) both',
        sheetUp: 'sheetUp .26s cubic-bezier(.2,.8,.2,1) both', toastIn: 'toastIn .22s ease-out both',
      },
    },
  },
  plugins: [],
};
