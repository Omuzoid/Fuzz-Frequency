"use client";

import React, { useRef, useState, useEffect } from "react";
import {
  Upload,
  Tv,
  Image as ImageIcon,
  Play,
  Pause,
  Download,
  Video,
  FileText,
  Music,
  Maximize2,
  Sparkles,
  Sliders,
  CheckCircle2,
  Settings
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface VisualizerParams {
  activeTemplate: string;
  logoUrl: string | null;
  bgUrl: string | null;
  aura: number;
  shake: number;
  glow: number;
}

interface RemixParams {
  pitch: number;
  speed: number;
  bass: number;
  reverb: number;
  muffle: number;
  fade: number;
  volume: number;
}

// WAV encoder function to convert AudioBuffer to stereo/mono 16-bit signed PCM WAV Blob client-side
function bufferToWav(buffer: AudioBuffer) {
  const numOfChan = buffer.numberOfChannels;
  const length = buffer.length * numOfChan * 2 + 44;
  const bufferArr = new ArrayBuffer(length);
  const view = new DataView(bufferArr);
  const channels: Float32Array[] = [];
  let offset = 0;
  let pos = 0;

  // Write WAV headers
  setUint32(0x46464952); // "RIFF"
  setUint32(length - 8); // file length - 8
  setUint32(0x45564157); // "WAVE"

  setUint32(0x20746d66); // "fmt " chunk
  setUint32(16);         // chunk length
  setUint16(1);          // sample format (raw PCM)
  setUint16(numOfChan);
  setUint32(buffer.sampleRate);
  setUint32(buffer.sampleRate * numOfChan * 2); // byte rate
  setUint16(numOfChan * 2);                     // block align
  setUint16(16);                                // bits per sample

  setUint32(0x61746164); // "data" chunk
  setUint32(length - pos - 4); // chunk length

  // write interleaved data
  for (let i = 0; i < buffer.numberOfChannels; i++) {
    channels.push(buffer.getChannelData(i));
  }

  while (pos < length) {
    for (let i = 0; i < numOfChan; i++) {
      let sample = Math.max(-1, Math.min(1, channels[i][offset] || 0));
      sample = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
      view.setInt16(pos, sample, true);
      pos += 2;
    }
    offset++;
  }

  return new Blob([bufferArr], { type: "audio/wav" });

  function setUint16(data: number) {
    view.setUint16(pos, data, true);
    pos += 2;
  }

  function setUint32(data: number) {
    view.setUint32(pos, data, true);
    pos += 4;
  }
}

interface VisualizerStudioProps {
  visualizerParams: VisualizerParams;
  setVisualizerParams: React.Dispatch<React.SetStateAction<VisualizerParams>>;
  remixParams: RemixParams;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  audioFile: File | null;
  setAudioFile: (file: File | null) => void;
  audioUrl: string | null;
  setAudioUrl: (url: string | null) => void;
  audioStreamRef?: React.MutableRefObject<MediaStream | null>;
}

export default function VisualizerStudio({
  visualizerParams,
  setVisualizerParams,
  remixParams,
  isPlaying,
  setIsPlaying,
  analyserRef,
  audioFile,
  setAudioFile,
  audioUrl,
  setAudioUrl,
  audioStreamRef,
}: VisualizerStudioProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  
  // State for image uploads
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [bgFile, setBgFile] = useState<File | null>(null);
  
  // Loading dialog exports
  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportType, setExportType] = useState<string>("");
  const [exportSuccess, setExportSuccess] = useState(false);

  // Cached image objects for canvas rendering
  const logoImageRef = useRef<HTMLImageElement | null>(null);
  const bgImageRef = useRef<HTMLImageElement | null>(null);

  const templates = [
    { id: "circle-spectrum", name: "Circle Spectrum", desc: "Radial expanding frequency bars" },
    { id: "monstercat-bars", name: "Monstercat Bars", desc: "Linear vertical frequency bars" },
    { id: "polartone-wave", name: "Polartone Wave", desc: "Wavy orbiting concentric rings" },
    { id: "starfield-space", name: "Starfield Space", desc: "Deep space shooting particle stars" },
    { id: "audio-wave", name: "Audio Wave", desc: "Liquid fluid oscilloscope wave" },
    { id: "lue-glow", name: "LUE Glow", desc: "Orbits of soft light and glowing blobs" },
    { id: "not-nation-circle", name: "Not Nation Circle", desc: "Concentric rings of pulsing dot chains" },
    { id: "signature", name: "Signature", desc: "Centered logo with custom signatures" },
  ];

  // Load image objects when URLs change
  useEffect(() => {
    if (visualizerParams.logoUrl) {
      const img = new Image();
      img.src = visualizerParams.logoUrl;
      img.onload = () => {
        logoImageRef.current = img;
      };
    } else {
      logoImageRef.current = null;
    }
  }, [visualizerParams.logoUrl]);

  useEffect(() => {
    if (visualizerParams.bgUrl) {
      const img = new Image();
      img.src = visualizerParams.bgUrl;
      img.onload = () => {
        bgImageRef.current = img;
      };
    } else {
      bgImageRef.current = null;
    }
  }, [visualizerParams.bgUrl]);

  // Main Canvas Rendering Engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animationId: number;
    let tick = 0;
    
    // Starfield setup
    const stars: Array<{ x: number; y: number; z: number; color: string }> = Array.from({ length: 150 }).map(() => ({
      x: (Math.random() - 0.5) * 1000,
      y: (Math.random() - 0.5) * 1000,
      z: Math.random() * 1000,
      color: Math.random() > 0.5 ? "#FF007F" : "#8B5CF6",
    }));

    const render = () => {
      tick += 1;
      
      const width = canvas.width;
      const height = canvas.height;
      const centerX = width / 2;
      const centerY = height / 2;

      // Extract real time-domain & frequency spectrum data if analyser is loaded
      const analyser = analyserRef.current;
      const bufferLength = analyser ? analyser.frequencyBinCount : 128;
      const dataArray = new Uint8Array(bufferLength);
      const timeDataArray = new Uint8Array(bufferLength);
      
      if (analyser && isPlaying) {
        analyser.getByteFrequencyData(dataArray as any);
        analyser.getByteTimeDomainData(timeDataArray as any);
      }

      // Compute normalized bass energy (first 8 frequency bins)
      let sumBass = 0;
      const bassBins = Math.min(8, bufferLength);
      for (let i = 0; i < bassBins; i++) {
        sumBass += dataArray[i] || 0;
      }
      const bassNormalized = sumBass / (bassBins * 255 || 1);

      // Base energy calculated from bass, volume, and play status
      const shakeMultiplier = visualizerParams.shake / 50;
      const pulseEnergy = isPlaying
        ? (analyser 
            ? 1.0 + bassNormalized * 0.25 * shakeMultiplier 
            : 1.0 + (remixParams.bass / 100) * 0.4 + Math.sin(tick * 0.15) * 0.15)
        : 1.0 + Math.sin(tick * 0.04) * 0.04;

      // 1. Draw Background Art
      if (bgImageRef.current) {
        ctx.drawImage(bgImageRef.current, 0, 0, width, height);
        // Overlay a dark screen filter
        ctx.fillStyle = "rgba(7, 10, 19, 0.75)";
        ctx.fillRect(0, 0, width, height);
      } else {
        // Draw standard deep space mesh gradient
        const bgGrad = ctx.createRadialGradient(centerX, centerY, 50, centerX, centerY, Math.max(width, height) * 0.7);
        bgGrad.addColorStop(0, "#0E1424");
        bgGrad.addColorStop(1, "#070A13");
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);

        // Draw synthwave grid line structures
        ctx.strokeStyle = "rgba(139, 92, 246, 0.05)";
        ctx.lineWidth = 1;
        for (let i = 0; i < width; i += 40) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i, height);
          ctx.stroke();
        }
        for (let i = 0; i < height; i += 40) {
          ctx.beginPath();
          ctx.moveTo(0, i);
          ctx.lineTo(width, i);
          ctx.stroke();
        }
      }

      // 2. Draw Aura background glow behind logo
      if (visualizerParams.aura > 0) {
        ctx.save();
        const auraRadius = (120 + visualizerParams.aura * 1.5) * pulseEnergy;
        const auraGrad = ctx.createRadialGradient(centerX, centerY, 40, centerX, centerY, auraRadius);
        auraGrad.addColorStop(0, "rgba(255, 0, 127, 0.35)");
        auraGrad.addColorStop(0.5, "rgba(139, 92, 246, 0.12)");
        auraGrad.addColorStop(1, "rgba(7, 10, 19, 0)");
        ctx.fillStyle = auraGrad;
        ctx.beginPath();
        ctx.arc(centerX, centerY, auraRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 3. Draw Selected Spectrogram Template
      ctx.save();
      const template = visualizerParams.activeTemplate;
      const glowAmt = visualizerParams.glow;
      ctx.shadowBlur = glowAmt * 0.3;
      ctx.shadowColor = "#FF007F";

      if (template === "circle-spectrum") {
        const numBars = 100;
        const radius = 110 * pulseEnergy;
        ctx.lineWidth = 3;
        
        for (let i = 0; i < numBars; i++) {
          const angle = (i / numBars) * Math.PI * 2 + (tick * 0.003);
          
          let val = Math.sin(i * 0.3 + tick * 0.08) * Math.cos(i * 0.05) * 0.5 + 0.5;
          if (analyser && isPlaying) {
            const binIndex = Math.floor((i / numBars) * bufferLength * 0.85);
            val = (dataArray[binIndex] || 0) / 255;
          }

          const bassBoost = (remixParams.bass / 100) * 40;
          const barHeight = Math.max(5, (val * 70 + (analyser ? 0 : bassBoost)) * (isPlaying ? 1.0 : 0.2) * (glowAmt / 50));
          
          const startX = centerX + Math.cos(angle) * radius;
          const startY = centerY + Math.sin(angle) * radius;
          const endX = centerX + Math.cos(angle) * (radius + barHeight);
          const endY = centerY + Math.sin(angle) * (radius + barHeight);

          // Linear color gradient moving outward
          const barGrad = ctx.createLinearGradient(startX, startY, endX, endY);
          barGrad.addColorStop(0, "#8B5CF6");
          barGrad.addColorStop(1, "#FF007F");

          ctx.strokeStyle = barGrad;
          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.lineTo(endX, endY);
          ctx.stroke();
        }
      } else if (template === "monstercat-bars") {
        const numBars = 60;
        const barWidth = (width / numBars) * 0.85;
        const barSpacing = (width / numBars) * 0.15;
        ctx.lineWidth = barWidth;

        for (let i = 0; i < numBars; i++) {
          let val = Math.sin(i * 0.15 + tick * 0.1) * Math.cos(i * 0.05) * 0.6 + 0.4;
          if (analyser && isPlaying) {
            const binIndex = Math.floor((i / numBars) * bufferLength * 0.9);
            val = (dataArray[binIndex] || 0) / 255;
          }

          const bassBoost = (remixParams.bass / 100) * 60;
          const barHeight = Math.max(8, (val * 140 + (analyser ? 0 : bassBoost)) * (isPlaying ? 1.2 : 0.15) * (glowAmt / 50));
          
          const x = i * (barWidth + barSpacing) + barWidth / 2;
          const startY = height;
          const endY = height - barHeight;

          const barGrad = ctx.createLinearGradient(x, startY, x, endY);
          barGrad.addColorStop(0, "#8B5CF6");
          barGrad.addColorStop(1, "#FF007F");

          ctx.strokeStyle = barGrad;
          ctx.beginPath();
          ctx.moveTo(x, startY);
          ctx.lineTo(x, endY);
          ctx.stroke();
        }
      } else if (template === "polartone-wave") {
        const rings = 3;
        for (let r = 0; r < rings; r++) {
          const radius = (90 + r * 35) * pulseEnergy;
          ctx.lineWidth = 2;
          ctx.strokeStyle = r % 2 === 0 ? "#FF007F" : "#8B5CF6";
          ctx.beginPath();
          const points = 120;
          
          for (let i = 0; i <= points; i++) {
            const angle = (i / points) * Math.PI * 2;
            
            let waveOffset = Math.sin(i * 0.25 - tick * 0.08 * (r + 1)) * 12 * (isPlaying ? 1 : 0.15);
            if (analyser && isPlaying) {
              const binIndex = Math.floor((i / points) * bufferLength);
              const timeVal = (timeDataArray[binIndex] - 128) / 128; // -1.0 to 1.0
              waveOffset = timeVal * 25 * (r + 1) * (1.0 + bassNormalized);
            }

            const currentR = radius + waveOffset;
            const x = centerX + Math.cos(angle) * currentR;
            const y = centerY + Math.sin(angle) * currentR;
            if (i === 0) {
              ctx.moveTo(x, y);
            } else {
              ctx.lineTo(x, y);
            }
          }
          ctx.closePath();
          ctx.stroke();
        }
      } else if (template === "starfield-space") {
        stars.forEach((star) => {
          const speedMultiplier = analyser && isPlaying ? 1.0 + bassNormalized * 3.0 : 1.0;
          star.z -= 4 * (isPlaying ? remixParams.speed * 2 * speedMultiplier : 0.5);
          if (star.z <= 0) {
            star.z = 1000;
            star.x = (Math.random() - 0.5) * 1000;
            star.y = (Math.random() - 0.5) * 1000;
          }

          const k = 128.0 / star.z;
          const px = star.x * k + centerX;
          const py = star.y * k + centerY;

          if (px >= 0 && px <= width && py >= 0 && py <= height) {
            const size = (1.5 - star.z / 1000) * 4 * pulseEnergy;
            ctx.fillStyle = star.color;
            ctx.beginPath();
            ctx.arc(px, py, size, 0, Math.PI * 2);
            ctx.fill();
          }
        });
      } else if (template === "audio-wave") {
        ctx.lineWidth = 3;
        ctx.strokeStyle = "linear-gradient";
        const waveGrad = ctx.createLinearGradient(0, centerY, width, centerY);
        waveGrad.addColorStop(0, "#8B5CF6");
        waveGrad.addColorStop(0.5, "#FF007F");
        waveGrad.addColorStop(1, "#8B5CF6");
        ctx.strokeStyle = waveGrad;
        ctx.beginPath();

        for (let i = 0; i < width; i += 5) {
          let waveHeightVal = Math.sin(i * 0.015 + tick * 0.1) * 
                              Math.cos(i * 0.003 - tick * 0.02) * 
                              (50 + (remixParams.bass / 100) * 20) * 
                              (isPlaying ? 1.0 : 0.1);
          if (analyser && isPlaying) {
            const binIndex = Math.floor((i / width) * bufferLength);
            const timeVal = (timeDataArray[binIndex] - 128) / 128; // -1.0 to 1.0
            waveHeightVal = timeVal * 110 * (1.0 + (remixParams.bass / 100) * 0.5);
          }

          const y = centerY + waveHeightVal;
          if (i === 0) {
            ctx.moveTo(i, y);
          } else {
            ctx.lineTo(i, y);
          }
        }
        ctx.stroke();
      } else if (template === "lue-glow") {
        const numBlobs = 6;
        for (let i = 0; i < numBlobs; i++) {
          const angle = (i / numBlobs) * Math.PI * 2 + (tick * 0.01);
          const dist = (120 + Math.sin(tick * 0.05 + i) * 25) * pulseEnergy;
          const x = centerX + Math.cos(angle) * dist;
          const y = centerY + Math.sin(angle) * dist;
          
          let freqFactor = 1.0;
          if (analyser && isPlaying) {
            const binIndex = Math.floor((i / numBlobs) * bufferLength * 0.5);
            freqFactor = 0.5 + (dataArray[binIndex] / 255) * 1.5;
          }

          const blobRad = (30 + (remixParams.bass / 100) * 15) * pulseEnergy * freqFactor;
          const blobGrad = ctx.createRadialGradient(x, y, 0, x, y, blobRad);
          blobGrad.addColorStop(0, i % 2 === 0 ? "rgba(255, 0, 127, 0.45)" : "rgba(139, 92, 246, 0.45)");
          blobGrad.addColorStop(1, "rgba(7, 10, 19, 0)");
          ctx.fillStyle = blobGrad;
          ctx.beginPath();
          ctx.arc(x, y, blobRad, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (template === "not-nation-circle") {
        const totalDots = 60;
        const ringRad1 = 130 * pulseEnergy;
        const ringRad2 = 150 * pulseEnergy;

        ctx.shadowBlur = 10;
        ctx.shadowColor = "#FF007F";

        for (let i = 0; i < totalDots; i++) {
          // Inner dot ring moving clockwise
          const a1 = (i / totalDots) * Math.PI * 2 + (tick * 0.005);
          const x1 = centerX + Math.cos(a1) * ringRad1;
          const y1 = centerY + Math.sin(a1) * ringRad1;
          
          let freqVal = 0;
          if (analyser && isPlaying) {
            const binIndex = Math.floor((i / totalDots) * bufferLength * 0.85);
            freqVal = dataArray[binIndex] || 0;
          }

          const dotSize1 = Math.max(2, (analyser && isPlaying ? (freqVal / 255) * 6 + 2 : Math.sin(i * 0.5 + tick * 0.1) * 3 + 3));

          ctx.fillStyle = "#FF007F";
          ctx.beginPath();
          ctx.arc(x1, y1, dotSize1, 0, Math.PI * 2);
          ctx.fill();

          // Outer dot ring moving counter-clockwise
          const a2 = (i / totalDots) * Math.PI * 2 - (tick * 0.005);
          const x2 = centerX + Math.cos(a2) * ringRad2;
          const y2 = centerY + Math.sin(a2) * ringRad2;
          const dotSize2 = Math.max(2, (analyser && isPlaying ? (freqVal / 255) * 6 + 2 : Math.cos(i * 0.5 + tick * 0.1) * 3 + 3));

          ctx.fillStyle = "#8B5CF6";
          ctx.beginPath();
          ctx.arc(x2, y2, dotSize2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (template === "signature") {
        // Double signature outer bounding boxes
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(255, 0, 127, 0.2)";
        ctx.strokeRect(centerX - 130 * pulseEnergy, centerY - 130 * pulseEnergy, 260 * pulseEnergy, 260 * pulseEnergy);

        ctx.strokeStyle = "rgba(139, 92, 246, 0.2)";
        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(tick * 0.002);
        ctx.strokeRect(-140 * pulseEnergy, -140 * pulseEnergy, 280 * pulseEnergy, 280 * pulseEnergy);
        ctx.restore();

        // High frequency signature waves
        ctx.lineWidth = 2;
        ctx.strokeStyle = "#FF007F";
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 2; a += 0.05) {
          const indexRatio = a / (Math.PI * 2);
          let val = Math.sin(a * 15 + tick * 0.2) * 12 * (isPlaying ? 1.0 : 0.1);
          if (analyser && isPlaying) {
            const binIndex = Math.floor(indexRatio * bufferLength * 0.8);
            val = ((dataArray[binIndex] || 0) / 255) * 35;
          }

          const r = 115 * pulseEnergy + val;
          const x = centerX + Math.cos(a) * r;
          const y = centerY + Math.sin(a) * r;
          if (a === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.stroke();
      }

      ctx.restore();

      // 4. Draw Central Logo Frame with vibration/shake
      ctx.save();
      let shakeX = 0;
      let shakeY = 0;

      if (isPlaying && visualizerParams.shake > 0) {
        const currentBassNormalized = analyser && isPlaying ? bassNormalized : (remixParams.bass / 100);
        const shakeIntensity = (visualizerParams.shake / 100) * currentBassNormalized * 20;
        shakeX = (Math.random() - 0.5) * shakeIntensity;
        shakeY = (Math.random() - 0.5) * shakeIntensity;
      }

      ctx.translate(centerX + shakeX, centerY + shakeY);

      // Rotating disc shape
      const discRot = tick * (isPlaying ? 0.015 * remixParams.speed : 0.002);
      ctx.rotate(discRot);

      const logoRadius = 70 * pulseEnergy;
      
      // Draw Circular boundary border
      const borderGrad = ctx.createLinearGradient(-logoRadius, -logoRadius, logoRadius, logoRadius);
      borderGrad.addColorStop(0, "#8B5CF6");
      borderGrad.addColorStop(1, "#FF007F");
      ctx.strokeStyle = borderGrad;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, logoRadius, 0, Math.PI * 2);
      ctx.stroke();

      // Crop image to circle or draw vector fallback
      ctx.beginPath();
      ctx.arc(0, 0, logoRadius - 2, 0, Math.PI * 2);
      ctx.clip();

      if (logoImageRef.current) {
        ctx.drawImage(
          logoImageRef.current,
          -logoRadius,
          -logoRadius,
          logoRadius * 2,
          logoRadius * 2
        );
      } else {
        // Draw vector music vinyl disc pattern
        ctx.fillStyle = "#111827";
        ctx.fillRect(-logoRadius * 1.5, -logoRadius * 1.5, logoRadius * 3, logoRadius * 3);
        
        ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
        ctx.lineWidth = 1;
        for (let r = 10; r < logoRadius; r += 12) {
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Draw spinning center vinyl hub design
        ctx.fillStyle = "#FF007F";
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      
      animationId = requestAnimationFrame(render);
    };

    render();

    return () => cancelAnimationFrame(animationId);
  }, [visualizerParams, remixParams, isPlaying]);

  // Handle Logo Upload
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setLogoFile(file);
      if (visualizerParams.logoUrl) URL.revokeObjectURL(visualizerParams.logoUrl);
      setVisualizerParams((prev) => ({
        ...prev,
        logoUrl: URL.createObjectURL(file),
      }));
    }
  };

  // Handle Background Upload
  const handleBgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setBgFile(file);
      if (visualizerParams.bgUrl) URL.revokeObjectURL(visualizerParams.bgUrl);
      setVisualizerParams((prev) => ({
        ...prev,
        bgUrl: URL.createObjectURL(file),
      }));
    }
  };

  // Handle Audio Upload directly from visualizer page
  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.type.startsWith("audio/")) {
        if (audioUrl) {
          URL.revokeObjectURL(audioUrl);
        }
        setIsPlaying(false);
        setAudioFile(file);
        setAudioUrl(URL.createObjectURL(file));
      }
    }
  };

  // Export compilation triggers (handles actual file download rendering)
  const triggerExport = async (type: "video" | "mp3" | "config") => {
    setExportType(type);
    setExportProgress(0);
    setExporting(true);
    setExportSuccess(false);

    if (type === "config") {
      setExportProgress(50);
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ remixParams, visualizerParams }, null, 2));
      const downloadAnchor = document.createElement("a");
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", "fuzz_frequency_studio_profile.json");
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      setExportProgress(100);
      setExportSuccess(true);
      setTimeout(() => setExporting(false), 1000);
      return;
    }

    if (type === "mp3") {
      try {
        const sampleRate = analyserRef.current?.context.sampleRate || 44100;
        let duration = 15;
        let sourceBuffer: AudioBuffer | null = null;

        if (audioFile) {
          const arrayBuffer = await audioFile.arrayBuffer();
          const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
          const tempCtx = new AudioContextClass();
          sourceBuffer = await tempCtx.decodeAudioData(arrayBuffer);
          duration = sourceBuffer.duration;
          tempCtx.close();
        }

        const speedVal = remixParams.speed || 1.0;
        const adjustedDuration = duration / speedVal;
        const bounceDuration = Math.min(adjustedDuration, 120);

        const OfflineAudioContextClass = window.OfflineAudioContext || (window as any).webkitOfflineAudioContext;
        const offlineCtx = new OfflineAudioContextClass(
          sourceBuffer ? sourceBuffer.numberOfChannels : 2,
          sampleRate * bounceDuration,
          sampleRate
        );

        // DSP Nodes
        const bassFilter = offlineCtx.createBiquadFilter();
        bassFilter.type = "lowshelf";
        bassFilter.frequency.value = 150;
        const bassGain = (remixParams.bass - 50) * 0.3;
        bassFilter.gain.setValueAtTime(bassGain, 0);

        const muffleFilter = offlineCtx.createBiquadFilter();
        muffleFilter.type = "lowpass";
        const muffleFreq = 20000 - (remixParams.muffle / 100) * 19650;
        muffleFilter.frequency.setValueAtTime(muffleFreq, 0);

        const reverbDelay = offlineCtx.createDelay(1.0);
        reverbDelay.delayTime.value = 0.25;
        const reverbFeedback = offlineCtx.createGain();
        const feedbackVal = (remixParams.reverb / 100) * 0.7;
        reverbFeedback.gain.setValueAtTime(feedbackVal, 0);
        const reverbMix = offlineCtx.createGain();
        const wetMix = (remixParams.reverb / 100) * 0.6;
        reverbMix.gain.setValueAtTime(wetMix, 0);

        reverbDelay.connect(reverbFeedback);
        reverbFeedback.connect(reverbDelay);

        const volumeGain = offlineCtx.createGain();
        const gainVal = (remixParams.volume / 100) * (1.0 - remixParams.fade / 100);
        volumeGain.gain.setValueAtTime(gainVal, 0);

        // Connect graph
        bassFilter.connect(muffleFilter);
        muffleFilter.connect(reverbMix);
        reverbMix.connect(reverbDelay);
        reverbDelay.connect(volumeGain);
        muffleFilter.connect(volumeGain);
        volumeGain.connect(offlineCtx.destination);

        if (sourceBuffer) {
          const bufferSource = offlineCtx.createBufferSource();
          bufferSource.buffer = sourceBuffer;
          bufferSource.playbackRate.value = speedVal;
          const semitones = Math.log2(remixParams.pitch) * 12;
          bufferSource.detune.value = semitones * 100;
          bufferSource.connect(bassFilter);
          bufferSource.start(0);
        } else {
          // Phonk synth
          const notes = [
            55.00, 55.00, 65.41, 73.42, 
            82.41, 82.41, 98.00, 73.42, 
            55.00, 55.00, 65.41, 73.42,
            110.0, 98.00, 82.41, 73.42
          ];
          const stepDuration = 0.250 / speedVal;
          const totalSteps = Math.floor(bounceDuration / stepDuration);

          for (let step = 0; step < totalSteps; step++) {
            const noteTime = step * stepDuration;
            const noteIndex = step % notes.length;
            const baseFreq = notes[noteIndex];

            const osc = offlineCtx.createOscillator();
            const oscGain = offlineCtx.createGain();

            osc.type = "sawtooth";
            osc.frequency.setValueAtTime(baseFreq * remixParams.pitch, noteTime);

            if (noteIndex % 4 !== 0) {
              osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.5 * remixParams.pitch, noteTime + 0.2);
            }

            oscGain.gain.setValueAtTime(0.01, noteTime);
            oscGain.gain.linearRampToValueAtTime(0.25, noteTime + 0.02);
            oscGain.gain.exponentialRampToValueAtTime(0.001, noteTime + 0.22);

            osc.connect(oscGain);
            oscGain.connect(bassFilter);

            osc.start(noteTime);
            osc.stop(noteTime + 0.23);
          }
        }

        const interval = setInterval(() => {
          setExportProgress((p) => Math.min(p + Math.floor(Math.random() * 15) + 5, 95));
        }, 100);

        const renderedBuffer = await offlineCtx.startRendering();
        clearInterval(interval);
        setExportProgress(100);
        setExportSuccess(true);

        const wavBlob = bufferToWav(renderedBuffer);
        const downloadUrl = URL.createObjectURL(wavBlob);
        const downloadAnchor = document.createElement("a");
        downloadAnchor.href = downloadUrl;
        const nameSuffix = audioFile ? audioFile.name.replace(/\.[^/.]+$/, "") : "synth_loop";
        downloadAnchor.download = `fuzz_frequency_master_${nameSuffix}.wav`;
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
        URL.revokeObjectURL(downloadUrl);

        setTimeout(() => setExporting(false), 1200);
      } catch (err) {
        console.error("Offline render bounce in visualizer failed:", err);
        setExporting(false);
      }
      return;
    }

    if (type === "video") {
      try {
        const canvas = canvasRef.current;
        if (!canvas) {
          setExporting(false);
          return;
        }

        const canvasStream = (canvas as any).captureStream ? (canvas as any).captureStream(30) : null;
        if (!canvasStream) {
          alert("Canvas stream capture is not supported in this browser.");
          setExporting(false);
          return;
        }

        if (audioStreamRef && audioStreamRef.current) {
          const audioTracks = audioStreamRef.current.getAudioTracks();
          if (audioTracks.length > 0) {
            canvasStream.addTrack(audioTracks[0].clone());
          }
        }

        const chunks: Blob[] = [];
        const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
          ? 'video/webm;codecs=vp9,opus'
          : 'video/webm';

        const recorder = new MediaRecorder(canvasStream, { mimeType });
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) {
            chunks.push(e.data);
          }
        };

        recorder.onstop = () => {
          const videoBlob = new Blob(chunks, { type: mimeType });
          const videoUrl = URL.createObjectURL(videoBlob);
          const downloadAnchor = document.createElement("a");
          downloadAnchor.href = videoUrl;
          downloadAnchor.download = "fuzz_frequency_visualizer.webm";
          document.body.appendChild(downloadAnchor);
          downloadAnchor.click();
          downloadAnchor.remove();
          URL.revokeObjectURL(videoUrl);
        };

        recorder.start();

        const totalDurationMs = 6000;
        const intervalTime = 100;
        let elapsed = 0;

        const timer = setInterval(() => {
          elapsed += intervalTime;
          const ratio = Math.min((elapsed / totalDurationMs) * 100, 100);
          setExportProgress(Math.floor(ratio));

          if (elapsed >= totalDurationMs) {
            clearInterval(timer);
            recorder.stop();
            setExportSuccess(true);
            setTimeout(() => setExporting(false), 1500);
          }
        }, intervalTime);

      } catch (err) {
        console.error("Visualizer WebM capture failed:", err);
        setExporting(false);
      }
    }
  };

  const activeTemplateName = templates.find((t) => t.id === visualizerParams.activeTemplate)?.name || "";

  return (
    <section id="visualizer-studio" className="py-12 hw-accel relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header Block */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
          <div>
            <h2 className="text-sm font-bold text-accent-pink uppercase tracking-widest font-orbitron flex items-center gap-1.5 mb-2 shadow-glow-pink w-max px-2 py-0.5 rounded bg-accent-pink/5">
              <Tv className="w-4 h-4" />
              VISUAL STUDIO
            </h2>
            <h3 className="text-3xl font-extrabold text-white leading-tight">
              Spectrogram Engine Workspace
            </h3>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => triggerExport("config")}
              className="flex items-center gap-2 bg-white/5 hover:bg-white/10 text-studio-white px-5 py-2.5 rounded-xl border border-white/5 hover:border-white/15 transition-all text-sm font-medium"
            >
              <FileText className="w-4 h-4 text-accent-violet" />
              Save Config Profile
            </button>
          </div>
        </div>

        {/* Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Column Left: Visualizer canvas screen (8 columns on large screens) */}
          <div className="lg:col-span-8 space-y-6">
            
            {/* Aspect Video Visualizer monitor */}
            <div className="relative aspect-video w-full bg-black rounded-3xl overflow-hidden border border-white/10 shadow-2xl flex items-center justify-center group">
              <canvas
                ref={canvasRef}
                width={854}
                height={480}
                className="w-full h-full object-cover"
              />

              {/* Float Overlay Indicator Badge */}
              <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/10 text-[10px] font-mono text-studio-gray flex items-center gap-1.5 pointer-events-none select-none">
                <span className="w-1.5 h-1.5 rounded-full bg-accent-pink animate-ping" />
                <span>TEMPLATE: {activeTemplateName.toUpperCase()}</span>
                <span>|</span>
                <span>RENDERER: WEBGL_2D</span>
              </div>

              {/* Screen overlay effects bounds */}
              <div className="absolute inset-0 border-[3px] border-white/5 rounded-3xl pointer-events-none" />
            </div>

            {/* Visualizer Parameters Card Deck */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              {/* Card 1: Asset Uploading logo */}
              <div className="glassmorphism p-5 rounded-3xl flex flex-col justify-between min-h-[160px]">
                <div>
                  <h4 className="font-orbitron text-xs font-bold text-studio-gray uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-accent-pink" />
                    CENTER LOGO IMAGE
                  </h4>
                  <p className="text-[11px] text-studio-gray/60 font-light mb-4">
                    Overlay a custom PNG or JPEG center logo track.
                  </p>
                </div>
                
                <div className="relative">
                  <input
                    type="file"
                    id="logo-upload"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                  <label
                    htmlFor="logo-upload"
                    className="flex items-center justify-center gap-2 w-full bg-black/40 hover:bg-black/60 border border-white/10 hover:border-white/20 py-2.5 rounded-xl text-xs font-medium cursor-pointer text-studio-white transition-all text-center"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {logoFile ? "Replace Logo" : "Upload PNG/JPEG"}
                  </label>
                  {logoFile && (
                    <div className="text-[9px] font-mono text-accent-pink mt-1.5 text-center truncate">
                      {logoFile.name}
                    </div>
                  )}
                </div>
              </div>

              {/* Card 2: Asset Uploading Background */}
              <div className="glassmorphism p-5 rounded-3xl flex flex-col justify-between min-h-[160px]">
                <div>
                  <h4 className="font-orbitron text-xs font-bold text-studio-gray uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-accent-violet" />
                    BACKGROUND ART
                  </h4>
                  <p className="text-[11px] text-studio-gray/60 font-light mb-4">
                    Replace default space mesh with background art.
                  </p>
                </div>
                
                <div className="relative">
                  <input
                    type="file"
                    id="bg-upload"
                    accept="image/*"
                    onChange={handleBgUpload}
                    className="hidden"
                  />
                  <label
                    htmlFor="bg-upload"
                    className="flex items-center justify-center gap-2 w-full bg-black/40 hover:bg-black/60 border border-white/10 hover:border-white/20 py-2.5 rounded-xl text-xs font-medium cursor-pointer text-studio-white transition-all text-center"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {bgFile ? "Replace Art" : "Upload PNG/JPEG"}
                  </label>
                  {bgFile && (
                    <div className="text-[9px] font-mono text-accent-violet mt-1.5 text-center truncate">
                      {bgFile.name}
                    </div>
                  )}
                </div>
              </div>

              {/* Card 3: Visualizer Audio Source Upload */}
              <div className="glassmorphism p-5 rounded-3xl flex flex-col justify-between min-h-[160px]">
                <div>
                  <h4 className="font-orbitron text-[10px] font-bold text-studio-gray uppercase tracking-widest mb-1 flex items-center gap-1.5">
                    <Music className="w-3 h-3 text-accent-pink animate-pulse" />
                    VISUALIZER AUDIO
                  </h4>
                  <p className="text-[10px] text-studio-gray/60 font-light mb-3 truncate max-w-full">
                    {audioFile ? audioFile.name : "Driving with live Synth loop"}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="relative">
                    <input
                      type="file"
                      id="visualizer-audio-upload"
                      accept="audio/*"
                      onChange={handleAudioUpload}
                      className="hidden"
                    />
                    <label
                      htmlFor="visualizer-audio-upload"
                      className="flex items-center justify-center gap-1.5 w-full bg-black/40 hover:bg-black/60 border border-white/10 hover:border-white/20 py-2 rounded-xl text-[10px] font-semibold cursor-pointer text-studio-white transition-all text-center"
                    >
                      <Upload className="w-3 h-3 text-accent-pink" />
                      {audioFile ? "Change Audio Track" : "Upload Audio Track"}
                    </label>
                  </div>

                  <button
                    onClick={() => setIsPlaying(!isPlaying)}
                    className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-accent-violet to-accent-pink text-white font-bold py-2 rounded-xl text-xs shadow-glow transition-all active:scale-95"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5 fill-white" /> : <Play className="w-3.5 h-3.5 fill-white" />}
                    {isPlaying ? "Pause Stream" : "Play Stream"}
                  </button>
                </div>
              </div>

            </div>

          </div>

          {/* Column Right: Controls & Options (4 columns) */}
          <div className="lg:col-span-4 space-y-6">
            
            {/* Template Selector list */}
            <div className="glassmorphism p-6 rounded-3xl">
              <h4 className="font-orbitron text-xs font-bold text-studio-gray uppercase tracking-widest mb-4">
                ENGINE VISUAL TEMPLATES
              </h4>
              
              <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto pr-1">
                {templates.map((tpl) => {
                  const isSelected = visualizerParams.activeTemplate === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      onClick={() => setVisualizerParams(prev => ({ ...prev, activeTemplate: tpl.id }))}
                      className={`flex flex-col items-start px-4 py-3 rounded-xl border text-left transition-all ${
                        isSelected
                          ? "bg-gradient-to-r from-accent-violet/10 to-accent-pink/10 border-accent-pink shadow-glow-pink"
                          : "bg-black/20 border-white/5 hover:border-white/10"
                      }`}
                    >
                      <span className={`text-xs font-bold font-orbitron tracking-wide ${isSelected ? "text-white" : "text-studio-gray"}`}>
                        {tpl.name}
                      </span>
                      <span className="text-[10px] text-studio-gray/60 mt-0.5 font-light">
                        {tpl.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Visual Modifier Sliders */}
            <div className="glassmorphism p-6 rounded-3xl space-y-5">
              <h4 className="font-orbitron text-xs font-bold text-studio-gray uppercase tracking-widest mb-1">
                EFFECT MODIFIERS
              </h4>
              <p className="text-[11px] text-studio-gray/60 font-light mb-4">
                Tweak live parameters governing render thresholds.
              </p>

              {/* Aura Slider */}
              <div>
                <div className="flex justify-between text-xs font-mono text-studio-gray mb-1.5">
                  <span>AURORA GLOW RADIUS</span>
                  <span>{visualizerParams.aura}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={visualizerParams.aura}
                  onChange={(e) => setVisualizerParams(prev => ({ ...prev, aura: parseInt(e.target.value) }))}
                  className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-accent-pink"
                />
              </div>

              {/* Shake Slider */}
              <div>
                <div className="flex justify-between text-xs font-mono text-studio-gray mb-1.5">
                  <span>ELASTIC VIBRATION SHAKE</span>
                  <span>{visualizerParams.shake}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={visualizerParams.shake}
                  onChange={(e) => setVisualizerParams(prev => ({ ...prev, shake: parseInt(e.target.value) }))}
                  className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-accent-pink"
                />
              </div>

              {/* Glow Slider */}
              <div>
                <div className="flex justify-between text-xs font-mono text-studio-gray mb-1.5">
                  <span>SPECTRUM LINE GLOW THICKNESS</span>
                  <span>{visualizerParams.glow}%</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={visualizerParams.glow}
                  onChange={(e) => setVisualizerParams(prev => ({ ...prev, glow: parseInt(e.target.value) }))}
                  className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-accent-pink"
                />
              </div>

            </div>

            {/* Export Deck buttons */}
            <div className="glassmorphism p-6 rounded-3xl space-y-3">
              <h4 className="font-orbitron text-xs font-bold text-studio-gray uppercase tracking-widest mb-1">
                COMPILATION EXPORTS
              </h4>
              <p className="text-[11px] text-studio-gray/60 font-light mb-4">
                Compile video or capture customized audio tracks.
              </p>

              <button
                onClick={() => triggerExport("video")}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-accent-violet to-accent-pink text-white font-bold py-3.5 rounded-xl text-xs shadow-glow hover:scale-[1.01] active:scale-[0.99] transition-all"
              >
                <Video className="w-4 h-4" />
                Compile Visualizer Video (.webm)
              </button>

              <button
                onClick={() => triggerExport("mp3")}
                className="w-full flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 text-studio-white font-semibold py-3.5 rounded-xl text-xs border border-white/10 hover:border-white/20 active:scale-[0.99] transition-all"
              >
                <Music className="w-4 h-4 text-accent-pink" />
                Download Master Track (.wav)
              </button>
            </div>

          </div>

        </div>

      </div>

      {/* Exporting Modal Overlay */}
      <AnimatePresence>
        {exporting && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-studio-black/85 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-studio-navy border border-white/10 p-8 rounded-3xl max-w-md w-full text-center space-y-6 shadow-2xl relative overflow-hidden"
            >
              {/* Border shine glow line */}
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-accent-violet to-accent-pink" />

              {!exportSuccess ? (
                <>
                  <div className="w-16 h-16 rounded-full bg-accent-pink/10 flex items-center justify-center mx-auto animate-bounce shadow-glow-pink">
                    <Settings className="w-8 h-8 text-accent-pink animate-spin" style={{ animationDuration: "5s" }} />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xl font-bold font-orbitron text-white">
                      COMPILING WORKSPACE
                    </h3>
                    <p className="text-sm text-studio-gray">
                      {exportType === "video" 
                        ? "Rendering WebGL frames & mixing audio buffers..." 
                        : exportType === "mp3"
                        ? "Encoding DSP audio nodes to floating master..."
                        : "Serializing studio dashboard state parameters..."
                      }
                    </p>
                  </div>
                  
                  {/* Progress bar container */}
                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-xs font-mono text-studio-gray px-1">
                      <span>PROGRESS</span>
                      <span>{exportProgress}%</span>
                    </div>
                    <div className="w-full h-2.5 bg-white/5 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-accent-violet to-accent-pink shadow-glow" 
                        style={{ width: `${exportProgress}%` }}
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <motion.div 
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center mx-auto shadow-glow-green"
                  >
                    <CheckCircle2 className="w-8 h-8 text-green-500" />
                  </motion.div>
                  <div className="space-y-2">
                    <h3 className="text-xl font-bold font-orbitron text-white">
                      EXPORT COMPLETE
                    </h3>
                    <p className="text-sm text-studio-gray">
                      {exportType === "video" 
                        ? "Video compiled and saved successfully!" 
                        : exportType === "mp3"
                        ? "Master track rendered and ready in audio downloads folder."
                        : "JSON profile file saved."
                      }
                    </p>
                  </div>
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
