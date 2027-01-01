/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        primary: "#EA3894", // Neon Pink from screenshot
        secondary: "#8B5CF6", // Purple accent
        "background-light": "#F3F4F8",
        "background-dark": "#0F0E17",
        "card-light": "#FFFFFF",
        "card-dark": "#1E1C29",
        "text-main-light": "#1F2937",
        "text-main-dark": "#F3F4F6",
        "text-sub-light": "#9CA3AF",
        "text-sub-dark": "#9CA3AF",
      },
      fontFamily: {
        display: ["Space Mono", "monospace"],
        body: ["Outfit", "sans-serif"],
        sans: ["Outfit", "sans-serif"], // Default sans
      },
      boxShadow: {
        'neon': '0 0 15px rgba(234, 56, 148, 0.3)',
        'neon-strong': '0 0 20px rgba(234, 56, 148, 0.5)',
        'neon-md': '0 0 15px rgba(234, 56, 148, 0.3)',
        'neon-dot': '0 0 6px #EA3894',
        'float': '0 10px 30px -5px rgba(0, 0, 0, 0.1)',
      },
      backgroundImage: {
        'vapor-gradient': 'linear-gradient(135deg, #FF61D2 0%, #FE9090 100%)',
        'dark-gradient': 'linear-gradient(180deg, rgba(15,14,23,0) 0%, rgba(15,14,23,1) 100%)',
      }
    },
  },
  plugins: [],
}