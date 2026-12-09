export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        serif: ['"Playfair Display"', "Georgia", "Cambria", "serif"],
        sans: ['"Plus Jakarta Sans"', "Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      colors: {
        paper: {
          DEFAULT: "#FAF6F0",
          soft: "#F4ECE0",
          border: "#E6DDD0",
        },
        burgundy: {
          DEFAULT: "#52161E",
          dark: "#3A0E14",
          light: "#6F212B",
        },
        ink: {
          DEFAULT: "#1F1614",
          muted: "#6E5D55",
        },
      },
    },
  },
  plugins: [],
};
