"use client";

import React from "react";
import { ArrowDown, Play, Sparkles, Volume2, Music, Video, Zap, Activity } from "lucide-react";
import { motion } from "framer-motion";

interface HeroSectionProps {
  scrollToWorkspace: () => void;
  setActivePage: (page: "remix" | "visualizer") => void;
}

export default function HeroSection({
  scrollToWorkspace,
  setActivePage,
}: HeroSectionProps) {
  const handleGetStarted = (type: "remix" | "visualizer") => {
    setActivePage(type);
    setTimeout(() => {
      scrollToWorkspace();
    }, 100);
  };

  return (
    <section className="relative min-h-[90vh] flex items-center justify-center overflow-hidden py-20 hw-accel">
      {/* Moving Ambient Mesh Gradients */}
      <div className="absolute inset-0 z-0">
        <div className="absolute top-[20%] left-[10%] w-[350px] sm:w-[500px] h-[350px] sm:h-[500px] rounded-full bg-accent-violet/10 blur-[80px] sm:blur-[120px] animate-pulse-slow" />
        <div className="absolute bottom-[20%] right-[10%] w-[400px] sm:w-[600px] h-[400px] sm:h-[600px] rounded-full bg-accent-pink/10 blur-[100px] sm:blur-[150px] animate-pulse-slow" style={{ animationDelay: "2s" }} />
        {/* Subtle grid pattern overlay */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:4rem_4rem]" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          
          {/* Left Text Block */}
          <div className="lg:col-span-7 text-center lg:text-left space-y-8">
            
            {/* Animated Badges */}
            <div className="flex flex-wrap justify-center lg:justify-start gap-3 items-center">
              <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold tracking-wider font-orbitron bg-accent-pink/10 border border-accent-pink/30 text-accent-pink uppercase shadow-glow-pink">
                <Zap className="w-3.5 h-3.5 animate-bounce" />
                V2.4 STABLE ENGINE
              </span>
              <span className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold tracking-wider font-orbitron bg-accent-violet/10 border border-accent-violet/30 text-accent-violet uppercase">
                <Activity className="w-3.5 h-3.5" />
                100% Client-Side Compiles
              </span>
            </div>

            {/* Main Typographic Hook */}
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight leading-tight select-none">
              Reshape Your Sound.<br />
              <span className="bg-gradient-to-r from-accent-violet via-pink-500 to-accent-pink bg-clip-text text-transparent glow-text font-orbitron">
                Visualize Frequency.
              </span>
            </h1>

            <p className="text-lg text-studio-gray max-w-2xl mx-auto lg:mx-0 font-light leading-relaxed">
              Welcome to the ultimate dark studio workstation. Load your tracks, apply high-fidelity DSP filters, configure modular effects, and render cinematic audio visualizers instantly—all running 100% local in your browser.
            </p>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row justify-center lg:justify-start gap-4 pt-2">
              <button
                onClick={() => handleGetStarted("remix")}
                className="group relative flex items-center justify-center gap-3 bg-gradient-to-r from-accent-violet to-accent-pink text-white font-semibold px-8 py-4 rounded-xl text-base shadow-glow hover:scale-[1.03] active:scale-[0.98] transition-all duration-300 overflow-hidden"
              >
                <div className="absolute inset-0 bg-white/20 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000 ease-out" />
                <Music className="w-5 h-5 animate-pulse" />
                Open Remix Deck
              </button>

              <button
                onClick={() => handleGetStarted("visualizer")}
                className="flex items-center justify-center gap-3 bg-white/5 hover:bg-white/10 text-white font-semibold px-8 py-4 rounded-xl text-base border border-white/10 hover:border-white/25 active:scale-[0.98] transition-all duration-300"
              >
                <Video className="w-5 h-5" />
                Visualizer Studio
              </button>
            </div>

            {/* Metric counters */}
            <div className="grid grid-cols-3 gap-6 pt-6 max-w-md mx-auto lg:mx-0 border-t border-white/5">
              <div>
                <p className="font-orbitron text-2xl font-black text-white">0.0ms</p>
                <p className="text-xs text-studio-gray font-medium uppercase tracking-wider">DSP Latency</p>
              </div>
              <div>
                <p className="font-orbitron text-2xl font-black text-white">60 FPS</p>
                <p className="text-xs text-studio-gray font-medium uppercase tracking-wider">Visualizer Render</p>
              </div>
              <div>
                <p className="font-orbitron text-2xl font-black text-white">100%</p>
                <p className="text-xs text-studio-gray font-medium uppercase tracking-wider">Browser Secured</p>
              </div>
            </div>
          </div>

          {/* Right Floating Console Mockup Preview */}
          <div className="lg:col-span-5 relative w-full flex justify-center items-center">
            <motion.div
              animate={{ y: [0, -12, 0] }}
              transition={{ repeat: Infinity, duration: 6, ease: "easeInOut" }}
              className="w-full max-w-[420px] aspect-[4/5] glassmorphism p-6 rounded-3xl relative shadow-2xl border border-white/10 flex flex-col justify-between"
            >
              {/* Card Top Branding */}
              <div className="flex justify-between items-center pb-4 border-b border-white/5">
                <div className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full bg-accent-pink animate-ping" />
                  <span className="font-orbitron text-xs font-bold tracking-widest text-studio-gray uppercase">MONITOR_01</span>
                </div>
                <div className="text-[10px] font-mono text-accent-violet">SYS_OK: 99.4%</div>
              </div>

              {/* Central Audio Wave Animation */}
              <div className="flex-1 flex flex-col justify-center items-center gap-8 py-8">
                {/* Simulated Visualizer Circle */}
                <div className="relative w-44 h-44 rounded-full border-4 border-dashed border-accent-pink/30 flex items-center justify-center animate-spin-slow">
                  <div className="absolute inset-2 rounded-full border border-accent-violet/40 flex items-center justify-center">
                    <div className="w-16 h-16 rounded-full bg-gradient-to-br from-accent-violet to-accent-pink flex items-center justify-center shadow-glow">
                      <Volume2 className="w-8 h-8 text-white" />
                    </div>
                  </div>
                  {/* Rotating rings */}
                  <div className="absolute -inset-2 rounded-full border border-white/5 animate-pulse" />
                </div>

                {/* Equalizer Bars */}
                <div className="w-full flex items-end justify-center gap-1.5 h-16 px-4">
                  {[20, 45, 90, 60, 30, 75, 55, 80, 40, 95, 70, 35, 65, 85, 20].map((height, i) => (
                    <motion.div
                      key={i}
                      initial={{ height: "10%" }}
                      animate={{ height: [`${height}%`, "10%", `${height}%`] }}
                      transition={{
                        repeat: Infinity,
                        duration: 1.5 + (i * 0.1),
                        ease: "easeInOut",
                      }}
                      className="flex-1 bg-gradient-to-t from-accent-violet to-accent-pink rounded-t"
                    />
                  ))}
                </div>
              </div>

              {/* Card Bottom Panel Controls */}
              <div className="pt-4 border-t border-white/5 space-y-3">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-studio-gray font-medium">BASS MODIFIER</span>
                  <span className="text-accent-pink font-bold font-orbitron">+9.4 dB</span>
                </div>
                <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                  <div className="w-[74%] h-full bg-gradient-to-r from-accent-violet to-accent-pink shadow-glow" />
                </div>
              </div>
            </motion.div>

            {/* Decorative background elements */}
            <div className="absolute -top-6 -right-6 w-24 h-24 bg-accent-pink/20 rounded-full blur-2xl z-0" />
            <div className="absolute -bottom-6 -left-6 w-24 h-24 bg-accent-violet/20 rounded-full blur-2xl z-0" />
          </div>

        </div>

        {/* Scroll Trigger Arrow */}
        <div className="flex justify-center pt-16">
          <button
            onClick={scrollToWorkspace}
            className="flex flex-col items-center gap-2 text-studio-gray hover:text-white transition-colors duration-200 group focus:outline-none"
            aria-label="Scroll Down to Workspace Console"
          >
            <span className="text-xs font-semibold tracking-widest font-orbitron uppercase group-hover:scale-105 transition-transform">
              Scroll to Console
            </span>
            <div className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center group-hover:border-accent-pink/40 group-hover:bg-white/10 transition-all duration-300">
              <ArrowDown className="w-4 h-4 text-studio-gray group-hover:text-accent-pink group-hover:translate-y-0.5 transition-all" />
            </div>
          </button>
        </div>

      </div>
    </section>
  );
}
