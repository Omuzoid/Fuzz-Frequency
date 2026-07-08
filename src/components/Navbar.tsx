"use client";

import React, { useState } from "react";
import { Menu, X, Disc, Tv, Volume2, Shield, Layers, Cpu } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface NavbarProps {
  activePage: "remix" | "visualizer";
  setActivePage: (page: "remix" | "visualizer") => void;
  scrollToWorkspace: () => void;
}

export default function Navbar({
  activePage,
  setActivePage,
  scrollToWorkspace,
}: NavbarProps) {
  const [isOpen, setIsOpen] = useState(false);

  const handleNavClick = (page: "remix" | "visualizer") => {
    setActivePage(page);
    setIsOpen(false);
    // Smooth scroll to workspace
    setTimeout(() => {
      scrollToWorkspace();
    }, 100);
  };

  return (
    <header className="sticky top-0 z-50 w-full glassmorphism backdrop-blur-md border-b border-white/5 transition-all duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">
          {/* Typographic Logo */}
          <div className="flex-shrink-0 flex items-center cursor-pointer" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
            <span className="font-orbitron font-extrabold text-2xl tracking-wider select-none animate-wave-neon flex items-center gap-2">
              <Cpu className="w-6 h-6 animate-spin-slow text-accent-pink" />
              FUZZ<span className="text-accent-violet">.</span>FREQUENCY
            </span>
          </div>

          {/* Desktop Navigation Switcher */}
          <nav className="hidden md:flex items-center space-x-6">
            <div className="bg-black/40 p-1.5 rounded-full border border-white/5 flex gap-1 items-center">
              <button
                onClick={() => handleNavClick("remix")}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-semibold tracking-wide transition-all duration-300 ${
                  activePage === "remix"
                    ? "bg-gradient-to-r from-accent-violet to-accent-pink text-white shadow-glow scale-105"
                    : "text-studio-gray hover:text-studio-white"
                }`}
                aria-label="Switch to Remix Deck Workspace"
              >
                <Disc className={`w-4 h-4 ${activePage === "remix" ? "animate-spin" : ""}`} />
                Remix Deck
              </button>
              <button
                onClick={() => handleNavClick("visualizer")}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-semibold tracking-wide transition-all duration-300 ${
                  activePage === "visualizer"
                    ? "bg-gradient-to-r from-accent-violet to-accent-pink text-white shadow-glow scale-105"
                    : "text-studio-gray hover:text-studio-white"
                }`}
                aria-label="Switch to Visualizer Studio Workspace"
              >
                <Tv className="w-4 h-4" />
                Visualizer Studio
              </button>
            </div>

            <button
              onClick={scrollToWorkspace}
              className="bg-white/5 hover:bg-white/10 text-studio-white px-5 py-2.5 rounded-full text-sm font-medium border border-white/10 hover:border-white/20 transition-all duration-200"
              aria-label="Go directly to Editor Workspace"
            >
              Workspace View
            </button>
          </nav>

          {/* Mobile menu button */}
          <div className="md:hidden flex items-center">
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="inline-flex items-center justify-center p-2.5 rounded-lg text-studio-gray hover:text-studio-white hover:bg-white/5 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-accent-pink transition-all"
              aria-expanded={isOpen}
              aria-label="Toggle Navigation Menu"
            >
              {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-t border-white/5 bg-studio-black/95 backdrop-blur-lg"
          >
            <div className="px-4 pt-4 pb-6 space-y-3">
              <p className="text-xs font-bold text-accent-pink uppercase tracking-widest font-orbitron px-3">
                workspace navigation
              </p>
              <button
                onClick={() => handleNavClick("remix")}
                className={`flex items-center gap-3 w-full px-4 py-3.5 rounded-xl text-left font-medium text-base tracking-wide transition-all ${
                  activePage === "remix"
                    ? "bg-gradient-to-r from-accent-violet to-accent-pink text-white shadow-glow"
                    : "text-studio-gray hover:text-studio-white hover:bg-white/5"
                }`}
                aria-label="Select Remix Deck"
              >
                <Disc className={`w-5 h-5 ${activePage === "remix" ? "animate-spin" : ""}`} />
                Remix Deck Console
              </button>
              <button
                onClick={() => handleNavClick("visualizer")}
                className={`flex items-center gap-3 w-full px-4 py-3.5 rounded-xl text-left font-medium text-base tracking-wide transition-all ${
                  activePage === "visualizer"
                    ? "bg-gradient-to-r from-accent-violet to-accent-pink text-white shadow-glow"
                    : "text-studio-gray hover:text-studio-white hover:bg-white/5"
                }`}
                aria-label="Select Visualizer Studio"
              >
                <Tv className="w-5 h-5" />
                Visualizer Studio
              </button>

              <div className="pt-4 border-t border-white/5">
                <button
                  onClick={() => {
                    setIsOpen(false);
                    scrollToWorkspace();
                  }}
                  className="w-full text-center bg-white/5 text-studio-white hover:bg-white/10 font-medium py-3 rounded-xl border border-white/10 transition-all"
                >
                  Enter Workspace
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
