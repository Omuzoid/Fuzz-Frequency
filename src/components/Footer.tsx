"use client";

import React, { useEffect, useState } from "react";
import { Cpu, ShieldCheck, HelpCircle, FileText, ArrowUp } from "lucide-react";

export default function Footer() {
  const [sysStats, setSysStats] = useState({
    sampleRate: 44100,
    latency: "1.2ms",
    channelCount: 2,
    state: "Suspended",
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          const ctx = new AudioContextClass();
          setSysStats({
            sampleRate: ctx.sampleRate,
            latency: `${(ctx.baseLatency ? ctx.baseLatency * 1000 : 2.9).toFixed(1)}ms`,
            channelCount: ctx.destination.maxChannelCount || 2,
            state: ctx.state === "running" ? "Active" : "Ready",
          });
          ctx.close();
        }
      } catch (e) {
        // Fallback for browsers that block immediate context creation
      }
    }
  }, []);

  const handleScrollTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <footer className="relative bg-[#070A13] border-t border-white/5 py-12 mt-20 z-10 hw-accel">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Upper footer */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-white/5">
          
          {/* Logo & Description */}
          <div className="space-y-4 md:col-span-2">
            <span className="font-orbitron font-extrabold text-lg tracking-wider text-white flex items-center gap-2">
              <Cpu className="w-5 h-5 text-accent-pink animate-pulse" />
              FUZZ.FREQUENCY
            </span>
            <p className="text-sm text-studio-gray max-w-sm font-light leading-relaxed">
              An ultra-premium, local-only DSP audio console and motion visualization laboratory designed for musicians, producers, and web graphics engineers.
            </p>
          </div>

          {/* Quick links */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-widest font-orbitron">SYSTEM LABS</h4>
            <ul className="space-y-2 text-sm text-studio-gray">
              <li>
                <a href="#remix-console" className="hover:text-accent-pink transition-colors">
                  Remix Console
                </a>
              </li>
              <li>
                <a href="#visualizer-studio" className="hover:text-accent-pink transition-colors">
                  Visualizer Deck
                </a>
              </li>
              <li>
                <a href="#" className="hover:text-accent-pink transition-colors">
                  DSP Documentation
                </a>
              </li>
            </ul>
          </div>

          {/* Compliance */}
          <div className="space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-widest font-orbitron">COMPLIANCE</h4>
            <ul className="space-y-2 text-sm text-studio-gray">
              <li className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-green-500" />
                <span>100% Client-Side Sec.</span>
              </li>
              <li>
                <a href="#" className="hover:text-accent-pink transition-colors">
                  Privacy Policy
                </a>
              </li>
              <li>
                <a href="#" className="hover:text-accent-pink transition-colors">
                  Terms of Service
                </a>
              </li>
            </ul>
          </div>

        </div>

        {/* Lower footer */}
        <div className="pt-8 flex flex-col md:flex-row justify-between items-center gap-6">
          {/* System info / technical parameters */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] font-mono text-studio-gray/60 justify-center md:justify-start">
            <span>ENGINE: v2.4-STABLE</span>
            <span className="hidden sm:inline">|</span>
            <span>SAMPLE RATE: {sysStats.sampleRate} Hz</span>
            <span className="hidden sm:inline">|</span>
            <span>LATENCY: {sysStats.latency}</span>
            <span className="hidden sm:inline">|</span>
            <span>AUDIO DEV: {sysStats.channelCount} CH</span>
            <span className="hidden sm:inline">|</span>
            <span>ENGINE STATUS: <span className="text-accent-pink">{sysStats.state}</span></span>
          </div>

          {/* Copyright & Scroll top */}
          <div className="flex items-center gap-4">
            <p className="text-xs text-studio-gray/50 font-light text-center">
              &copy; {new Date().getFullYear()} FUZZ FREQUENCY. All rights reserved.
            </p>
            <button
              onClick={handleScrollTop}
              className="p-2.5 rounded-full bg-white/5 border border-white/10 hover:border-accent-pink/40 hover:bg-white/10 text-studio-gray hover:text-white transition-all focus:outline-none"
              aria-label="Scroll to top of the page"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          </div>
        </div>

      </div>
    </footer>
  );
}
