/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: {
      colors: {
        auro: {
          navy:    '#07183D',
          mid:     '#0D2B6E',
          lit:     '#1A3F8F',
          teal:    '#2EC4C4',
          red:     '#E63946',
          gold:    '#F5B800'
        }
      },
      fontFamily: {
        sans: ["'DM Sans'", 'sans-serif']
      }
    }
  },
  plugins: []
}
