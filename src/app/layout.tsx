import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-poppins",
});

export const metadata: Metadata = {
  title: "FUZZ FREQUENCY | High-Fidelity Audio Customization & Video Visualizer Engine",
  description: "An ultra-premium dark-mode audio workspace for high-fidelity remixing, sound shaping, and cinematic realtime music visualizers.",
  keywords: ["audio visualizer", "music visualizer", "sound customizer", "remix deck", "Web Audio API", "Framer Motion", "Next.js", "FUZZ FREQUENCY"],
};

export const viewport: Viewport = {
  themeColor: "#070A13",
  width: "device-width",
  initialScale: 1,
  minimumScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${poppins.variable} scroll-smooth`}>
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
      </head>
      <body className="font-sans antialiased bg-studio-black text-studio-white min-h-screen selection:bg-accent-pink selection:text-white">
        {children}
      </body>
    </html>
  );
}
