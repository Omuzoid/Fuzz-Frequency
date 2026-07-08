/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        studio: {
          black: "#070A13",
          navy: "#0E1424",
          white: "#F3F4F6",
          glass: "#1F2937",
          gray: "#9CA3AF",
        },
        accent: {
          violet: "#8B5CF6",
          pink: "#FF007F",
        },
      },
      fontFamily: {
        sans: ["var(--font-poppins)", "sans-serif"],
        orbitron: ["var(--font-orbitron)", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 15px rgba(255, 0, 127, 0.5), 0 0 5px rgba(139, 92, 246, 0.5)",
        "glow-violet": "0 0 20px rgba(139, 92, 246, 0.5)",
        "glow-pink": "0 0 20px rgba(255, 0, 127, 0.6)",
        "glow-green": "0 0 20px rgba(16, 185, 129, 0.5)",
      },
      animation: {
        "pulse-slow": "pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "mesh-slow": "mesh 10s ease infinite",
        "wave-neon": "neonWave 2s ease-in-out infinite",
        "spin-slow": "spin 20s linear infinite",
        "float": "float 6s ease-in-out infinite",
      },
      keyframes: {
        mesh: {
          "0%, 100%": {
            "background-position": "0% 50%",
          },
          "50%": {
            "background-position": "100% 50%",
          },
        },
        neonWave: {
          "0%, 100%": {
            filter: "drop-shadow(0 0 2px rgba(255, 0, 127, 0.6)) drop-shadow(0 0 5px rgba(139, 92, 246, 0.4))",
            color: "#FF007F",
          },
          "50%": {
            filter: "drop-shadow(0 0 5px rgba(255, 0, 127, 0.9)) drop-shadow(0 0 15px rgba(139, 92, 246, 0.8))",
            color: "#8B5CF6",
          },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-10px)" },
        },
      },
    },
  },
  plugins: [],
};
