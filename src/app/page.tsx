"use client";

import React, { useState, useRef } from "react";
import Navbar from "@/components/Navbar";
import HeroSection from "@/components/HeroSection";
import RemixConsole from "@/components/RemixConsole";
import VisualizerStudio from "@/components/VisualizerStudio";
import Footer from "@/components/Footer";
import { motion, AnimatePresence } from "framer-motion";
import { Sliders, Tv, Radio, Cpu, Layers } from "lucide-react";

interface RemixParams {
  pitch: number;
  speed: number;
  bass: number;
  reverb: number;
  muffle: number;
  fade: number;
  volume: number;
}

interface VisualizerParams {
  activeTemplate: string;
  logoUrl: string | null;
  bgUrl: string | null;
  aura: number;
  shake: number;
  glow: number;
}

export default function Home() {
  const [activePage, setActivePage] = useState<"remix" | "visualizer">("remix");

  // Core audio customization states
  const [remixParams, setRemixParams] = useState<RemixParams>({
    pitch: 1.0,
    speed: 1.0,
    bass: 50,
    reverb: 20,
    muffle: 0,
    fade: 0,
    volume: 80,
  });

  // Core visualizer customization states
  const [visualizerParams, setVisualizerParams] = useState<VisualizerParams>({
    activeTemplate: "circle-spectrum",
    logoUrl: null,
    bgUrl: null,
    aura: 35,
    shake: 15,
    glow: 50,
  });

  // Shared streaming states
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioStreamRef = useRef<MediaStream | null>(null);

  const scrollToWorkspace = () => {
    if (workspaceRef.current) {
      workspaceRef.current.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <main className="min-h-screen bg-studio-black text-studio-white mesh-gradient-bg">
      {/* Sleek sticky header Navbar */}
      <Navbar
        activePage={activePage}
        setActivePage={setActivePage}
        scrollToWorkspace={scrollToWorkspace}
      />

      {/* Cinematic Hero Landing section */}
      <HeroSection
        scrollToWorkspace={scrollToWorkspace}
        setActivePage={setActivePage}
      />

      {/* Workspace Orchestration Panel */}
      <div
        ref={workspaceRef}
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 relative scroll-mt-20 z-10"
      >
        {/* Dynamic Section Navigation Hub */}
        <div className="flex justify-center mb-8">
          <div className="bg-black/35 p-1 rounded-2xl border border-white/5 flex gap-1 items-center">
            <button
              onClick={() => setActivePage("remix")}
              className={`flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-semibold uppercase tracking-wider font-orbitron transition-all duration-300 ${
                activePage === "remix"
                  ? "bg-gradient-to-r from-accent-violet/30 to-accent-pink/30 border border-accent-pink text-white shadow-glow-pink scale-105"
                  : "text-studio-gray hover:text-white border border-transparent"
              }`}
              aria-label="Active Tab: Remix Deck Console"
            >
              <Sliders className="w-4 h-4" />
              Remix Console
            </button>
            <button
              onClick={() => setActivePage("visualizer")}
              className={`flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-semibold uppercase tracking-wider font-orbitron transition-all duration-300 ${
                activePage === "visualizer"
                  ? "bg-gradient-to-r from-accent-violet/30 to-accent-pink/30 border border-accent-pink text-white shadow-glow-pink scale-105"
                  : "text-studio-gray hover:text-white border border-transparent"
              }`}
              aria-label="Active Tab: Visualizer Spectrogram Studio"
            >
              <Tv className="w-4 h-4" />
              Visualizer Studio
            </button>
          </div>
        </div>

        {/* Workspace Display Card with visibility-controlled switches */}
        <div className="relative min-h-[500px]">
          <div className={activePage === "remix" ? "block" : "hidden"}>
            <RemixConsole
              remixParams={remixParams}
              setRemixParams={setRemixParams}
              audioFile={audioFile}
              setAudioFile={setAudioFile}
              audioUrl={audioUrl}
              setAudioUrl={setAudioUrl}
              isPlaying={isPlaying}
              setIsPlaying={setIsPlaying}
              analyserRef={analyserRef}
              audioStreamRef={audioStreamRef}
            />
          </div>
          <div className={activePage === "visualizer" ? "block" : "hidden"}>
            <VisualizerStudio
              visualizerParams={visualizerParams}
              setVisualizerParams={setVisualizerParams}
              remixParams={remixParams}
              isPlaying={isPlaying}
              setIsPlaying={setIsPlaying}
              analyserRef={analyserRef}
              audioFile={audioFile}
              setAudioFile={setAudioFile}
              audioUrl={audioUrl}
              setAudioUrl={setAudioUrl}
              audioStreamRef={audioStreamRef}
            />
          </div>
        </div>

        {/* Global floating quick master controller details (Von Restorff / Fitts Law target) */}
        <AnimatePresence>
          {isPlaying && (
            <motion.div
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 50 }}
              className="fixed bottom-6 right-6 z-40 bg-studio-navy/90 backdrop-blur-xl border border-white/10 p-4 rounded-2xl shadow-glow flex items-center gap-4 max-w-sm sm:max-w-md hw-accel"
            >
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-accent-violet to-accent-pink flex items-center justify-center animate-spin" style={{ animationDuration: "5s" }}>
                <Radio className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[10px] font-bold text-accent-pink uppercase font-orbitron tracking-widest">
                  Active Output Channel
                </p>
                <p className="text-sm font-semibold text-white truncate max-w-[200px] sm:max-w-[280px]">
                  {audioFile ? audioFile.name : "Analog Synth sequence loop"}
                </p>
                <div className="flex gap-4 mt-1 text-[10px] text-studio-gray font-mono">
                  <span>PITCH: {remixParams.pitch.toFixed(1)}x</span>
                  <span>SPEED: {remixParams.speed.toFixed(1)}x</span>
                  <span>BASS: {remixParams.bass}%</span>
                </div>
              </div>
              <button
                onClick={() => setIsPlaying(false)}
                className="bg-white/10 hover:bg-white/20 text-white font-bold p-2.5 rounded-xl border border-white/5 active:scale-95 transition-all text-xs"
                aria-label="Pause active playing stream"
              >
                Pause
              </button>
            </motion.div>
          )}
        </AnimatePresence>

      </div>

      {/* Footer layout shell */}
      <Footer />
    </main>
  );
}
