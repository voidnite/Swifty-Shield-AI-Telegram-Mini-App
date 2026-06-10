export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        swifty: {
          purple: "#7c3aed",
          violet: "#5b21b6",
          ink: "#15151f",
          muted: "#6f6b7d",
          card: "#ffffff"
        }
      },
      boxShadow: {
        soft: "0 16px 40px rgba(31, 21, 54, 0.1)"
      }
    }
  },
  plugins: []
};
