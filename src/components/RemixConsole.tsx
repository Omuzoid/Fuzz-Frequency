"use client";

import React, { useRef, useState, useEffect } from "react";
import {
  Upload,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  Music,
  Sliders,
  Disc,
  SlidersHorizontal,
  Volume2,
  Tv,
  Info,
  Download,
  CheckCircle2
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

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

// Web Audio DSP granular buffers for Jungle Pitch Shifter
function createFadeBuffer(context: AudioContext, activeTime: number, fadeTime: number) {
  const length1 = activeTime * context.sampleRate;
  const length2 = (activeTime - 2 * fadeTime) * context.sampleRate;
  const length = length1 + length2;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const p = buffer.getChannelData(0);
  
  const fadeLength = fadeTime * context.sampleRate;
  const fadeIndex1 = fadeLength;
  const fadeIndex2 = length1 - fadeLength;
  
  for (let i = 0; i < length1; ++i) {
    let value;
    if (i < fadeIndex1) {
      value = Math.sqrt(i / fadeLength);
    } else if (i >= fadeIndex2) {
      value = Math.sqrt(1 - (i - fadeIndex2) / fadeLength);
    } else {
      value = 1;
    }
    p[i] = value;
  }
  
  for (let i = length1; i < length; ++i) {
    p[i] = 0;
  }
  
  return buffer;
}

function createDelayTimeBuffer(context: AudioContext, activeTime: number, fadeTime: number, shiftUp: boolean) {
  const length1 = activeTime * context.sampleRate;
  const length2 = (activeTime - 2 * fadeTime) * context.sampleRate;
  const length = length1 + length2;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const p = buffer.getChannelData(0);
  
  for (let i = 0; i < length1; ++i) {
    if (shiftUp) {
      p[i] = (length1 - i) / length;
    } else {
      p[i] = i / length1;
    }
  }
  
  for (let i = length1; i < length; ++i) {
    p[i] = 0;
  }
  
  return buffer;
}

function getMultiplier(x: number) {
  if (x < 0) {
    return x / 12;
  } else {
    // Smooth linear mapping to prevent sudden pitch jumps at x = 0
    return x / 6;
  }
}

class Jungle {
  context: AudioContext;
  input: GainNode;
  output: GainNode;
  
  mod1: AudioBufferSourceNode;
  mod2: AudioBufferSourceNode;
  mod3: AudioBufferSourceNode;
  mod4: AudioBufferSourceNode;
  
  mod1Gain: GainNode;
  mod2Gain: GainNode;
  mod3Gain: GainNode;
  mod4Gain: GainNode;
  
  modGain1: GainNode;
  modGain2: GainNode;
  
  fade1: AudioBufferSourceNode;
  fade2: AudioBufferSourceNode;
  
  mix1: GainNode;
  mix2: GainNode;
  
  delay1: DelayNode;
  delay2: DelayNode;

  constructor(context: AudioContext) {
    this.context = context;
    
    this.input = context.createGain();
    this.output = context.createGain();
    
    // Smooth, low-latency pitch shifting grains (40ms instead of 100ms to eliminate echo/metallic artifacts)
    const delayTimeVal = 0.040;
    const fadeTimeVal = 0.020;
    const bufferTimeVal = 0.040;
    
    this.mod1 = context.createBufferSource();
    this.mod2 = context.createBufferSource();
    this.mod3 = context.createBufferSource();
    this.mod4 = context.createBufferSource();
    
    const shiftDownBuffer = createDelayTimeBuffer(context, bufferTimeVal, fadeTimeVal, false);
    const shiftUpBuffer = createDelayTimeBuffer(context, bufferTimeVal, fadeTimeVal, true);
    
    this.mod1.buffer = shiftDownBuffer;
    this.mod2.buffer = shiftDownBuffer;
    this.mod3.buffer = shiftUpBuffer;
    this.mod4.buffer = shiftUpBuffer;
    
    this.mod1.loop = true;
    this.mod2.loop = true;
    this.mod3.loop = true;
    this.mod4.loop = true;
    
    this.mod1Gain = context.createGain();
    this.mod2Gain = context.createGain();
    this.mod3Gain = context.createGain();
    this.mod4Gain = context.createGain();
    
    this.mod3Gain.gain.value = 0;
    this.mod4Gain.gain.value = 0;
    
    this.mod1.connect(this.mod1Gain);
    this.mod2.connect(this.mod2Gain);
    this.mod3.connect(this.mod3Gain);
    this.mod4.connect(this.mod4Gain);
    
    this.modGain1 = context.createGain();
    this.modGain2 = context.createGain();
    
    this.delay1 = context.createDelay();
    this.delay2 = context.createDelay();
    
    this.mod1Gain.connect(this.modGain1);
    this.mod2Gain.connect(this.modGain2);
    this.mod3Gain.connect(this.modGain1);
    this.mod4Gain.connect(this.modGain2);
    
    this.modGain1.connect(this.delay1.delayTime);
    this.modGain2.connect(this.delay2.delayTime);
    
    this.fade1 = context.createBufferSource();
    this.fade2 = context.createBufferSource();
    const fadeBuffer = createFadeBuffer(context, bufferTimeVal, fadeTimeVal);
    this.fade1.buffer = fadeBuffer;
    this.fade2.buffer = fadeBuffer;
    this.fade1.loop = true;
    this.fade2.loop = true;
    
    this.mix1 = context.createGain();
    this.mix2 = context.createGain();
    this.mix1.gain.value = 0;
    this.mix2.gain.value = 0;
    
    this.fade1.connect(this.mix1.gain);
    this.fade2.connect(this.mix2.gain);
    
    this.input.connect(this.delay1);
    this.input.connect(this.delay2);
    
    this.delay1.connect(this.mix1);
    this.delay2.connect(this.mix2);
    
    this.mix1.connect(this.output);
    this.mix2.connect(this.output);
    
    const t = context.currentTime + 0.050;
    const t2 = t + bufferTimeVal - fadeTimeVal;
    this.mod1.start(t);
    this.mod2.start(t2);
    this.mod3.start(t);
    this.mod4.start(t2);
    this.fade1.start(t);
    this.fade2.start(t2);
    
    this.setDelay(delayTimeVal);
  }
  
  setDelay(delayTime: number) {
    const time = this.context.currentTime;
    this.modGain1.gain.setTargetAtTime(0.5 * delayTime, time, 0.015);
    this.modGain2.gain.setTargetAtTime(0.5 * delayTime, time, 0.015);
  }
  
  setPitchOffset(mult: number) {
    const time = this.context.currentTime;
    if (mult > 0) {
      this.mod1Gain.gain.setTargetAtTime(0, time, 0.015);
      this.mod2Gain.gain.setTargetAtTime(0, time, 0.015);
      this.mod3Gain.gain.setTargetAtTime(1, time, 0.015);
      this.mod4Gain.gain.setTargetAtTime(1, time, 0.015);
    } else {
      this.mod1Gain.gain.setTargetAtTime(1, time, 0.015);
      this.mod2Gain.gain.setTargetAtTime(1, time, 0.015);
      this.mod3Gain.gain.setTargetAtTime(0, time, 0.015);
      this.mod4Gain.gain.setTargetAtTime(0, time, 0.015);
    }
    const delayTimeVal = 0.040;
    this.setDelay(delayTimeVal * Math.abs(mult));
  }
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

interface RemixConsoleProps {
  remixParams: RemixParams;
  setRemixParams: React.Dispatch<React.SetStateAction<RemixParams>>;
  audioFile: File | null;
  setAudioFile: (file: File | null) => void;
  audioUrl: string | null;
  setAudioUrl: (url: string | null) => void;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  analyserRef: React.MutableRefObject<AnalyserNode | null>;
  audioStreamRef?: React.MutableRefObject<MediaStream | null>;
}

export default function RemixConsole({
  remixParams,
  setRemixParams,
  audioFile,
  setAudioFile,
  audioUrl,
  setAudioUrl,
  isPlaying,
  setIsPlaying,
  analyserRef,
  audioStreamRef,
}: RemixConsoleProps) {
  const [dragActive, setDragActive] = useState(false);
  const [progress, setProgress] = useState(0);
  const [trackDuration, setTrackDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  
  // Compiling state variables
  const [compilingAudio, setCompilingAudio] = useState(false);
  const [compileProgress, setCompileProgress] = useState(0);
  
  // Web Audio Context refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  
  // DSP node refs
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const pitchShifterRef = useRef<Jungle | null>(null);
  const pitchShifterDryGainRef = useRef<GainNode | null>(null);
  const pitchShifterWetGainRef = useRef<GainNode | null>(null);
  const bassFilterRef = useRef<BiquadFilterNode | null>(null);
  const muffleFilterRef = useRef<BiquadFilterNode | null>(null);
  const reverbDelayRef = useRef<DelayNode | null>(null);
  const reverbFeedbackRef = useRef<GainNode | null>(null);
  const reverbMixRef = useRef<GainNode | null>(null);
  const volumeGainRef = useRef<GainNode | null>(null);

  // Synth Oscillator Scheduler refs (runs when no file is loaded)
  const synthIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const synthStepRef = useRef<number>(0);

  // Preset genre configurations
  const genrePresets = [
    { name: "Nightcore", pitch: 1.3, speed: 1.25, bass: 50, reverb: 20, muffle: 0, fade: 0, volume: 80 },
    { name: "Phonk", pitch: 0.9, speed: 0.95, bass: 95, reverb: 35, muffle: 10, fade: 0, volume: 90 },
    { name: "Trap", pitch: 1.0, speed: 1.05, bass: 80, reverb: 30, muffle: 0, fade: 0, volume: 80 },
    { name: "Drill", pitch: 0.95, speed: 0.97, bass: 90, reverb: 15, muffle: 0, fade: 0, volume: 80 },
    { name: "Techno", pitch: 1.0, speed: 1.15, bass: 85, reverb: 25, muffle: 5, fade: 0, volume: 85 },
    { name: "Rock", pitch: 1.0, speed: 1.0, bass: 65, reverb: 10, muffle: 0, fade: 0, volume: 80 },
    { name: "Muffle R&B", pitch: 0.85, speed: 0.9, bass: 50, reverb: 65, muffle: 80, fade: 0, volume: 75 }
  ];

  // Initialize Web Audio graph
  const initAudio = () => {
    if (audioCtxRef.current) return;

    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioContextClass();
      audioCtxRef.current = ctx;

      // Create Pitch Shifter
      const pitchShifter = new Jungle(ctx);
      pitchShifterRef.current = pitchShifter;

      const pitchShifterDry = ctx.createGain();
      pitchShifterDry.gain.value = 1.0;
      pitchShifterDryGainRef.current = pitchShifterDry;

      const pitchShifterWet = ctx.createGain();
      pitchShifterWet.gain.value = 0.0;
      pitchShifterWetGainRef.current = pitchShifterWet;

      // Create DSP nodes
      const bassFilter = ctx.createBiquadFilter();
      bassFilter.type = "lowshelf";
      bassFilter.frequency.value = 150; // bass shelf
      bassFilterRef.current = bassFilter;

      const muffleFilter = ctx.createBiquadFilter();
      muffleFilter.type = "lowpass";
      muffleFilterRef.current = muffleFilter;

      // Reverb delay-loop simulation
      const reverbDelay = ctx.createDelay(1.0);
      reverbDelay.delayTime.value = 0.25; // 250ms feedback delay
      const reverbFeedback = ctx.createGain();
      reverbFeedback.gain.value = 0.3; // feedback gain
      const reverbMix = ctx.createGain();
      reverbMix.gain.value = 0.2; // dry/wet mix

      reverbDelayRef.current = reverbDelay;
      reverbFeedbackRef.current = reverbFeedback;
      reverbMixRef.current = reverbMix;

      // Setup feedback loop
      reverbDelay.connect(reverbFeedback);
      reverbFeedback.connect(reverbDelay);

      const volumeGain = ctx.createGain();
      volumeGainRef.current = volumeGain;

      // Analyser Node creation
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyserRef.current = analyser;

      // Connect pitch shifter paths
      pitchShifter.output.connect(pitchShifterWet);
      pitchShifterDry.connect(bassFilter);
      pitchShifterWet.connect(bassFilter);

      // Connect DSP graph: Source -> Bass -> Muffle -> Volume -> Analyser -> Destination
      // And branch Muffle -> ReverbMix -> ReverbDelay -> Volume (wet mix path)
      bassFilter.connect(muffleFilter);
      
      // Wet path
      muffleFilter.connect(reverbMix);
      reverbMix.connect(reverbDelay);
      reverbDelay.connect(volumeGain);

      // Dry path
      muffleFilter.connect(volumeGain);

      // Final output to Analyser and Destination
      volumeGain.connect(analyser);
      analyser.connect(ctx.destination);

      // Connect to shared media stream destination for video capture
      if (audioStreamRef) {
        try {
          const mediaDest = ctx.createMediaStreamDestination();
          volumeGain.connect(mediaDest);
          audioStreamRef.current = mediaDest.stream;
        } catch (err) {
          console.warn("Could not create MediaStreamAudioDestinationNode:", err);
        }
      }
    } catch (e) {
      console.error("Web Audio API is not supported in this browser:", e);
    }
  };

  // Connect HTML Audio Element once it exists and context is ready
  useEffect(() => {
    if (!audioUrl || !audioCtxRef.current || !audioElementRef.current) return;
    const ctx = audioCtxRef.current;

    if (sourceNodeRef.current) {
      sourceNodeRef.current.disconnect();
    }

    try {
      const srcNode = ctx.createMediaElementSource(audioElementRef.current);
      sourceNodeRef.current = srcNode;

      if (pitchShifterRef.current && pitchShifterDryGainRef.current) {
        srcNode.connect(pitchShifterRef.current.input);
        srcNode.connect(pitchShifterDryGainRef.current);
      } else if (bassFilterRef.current) {
        srcNode.connect(bassFilterRef.current);
      }
    } catch (err) {
      console.warn("Audio element already connected or source creation failed:", err);
    }
  }, [audioUrl, audioCtxRef.current]);

  // Sync parameters with DSP Nodes
  useEffect(() => {
    if (!audioCtxRef.current) return;
    const ctx = audioCtxRef.current;
    const time = ctx.currentTime;

    // 1. Decoupled Pitch & Speed
    // Change Speed on Audio Element (preservesPitch = true ensures pitch is NOT shifted by speed changes!)
    if (audioElementRef.current) {
      audioElementRef.current.preservesPitch = true;
      audioElementRef.current.playbackRate = Math.max(0.1, Math.min(remixParams.speed, 4.0));
    }

    // Set Pitch Shifter Node wet/dry levels
    if (pitchShifterRef.current && pitchShifterDryGainRef.current && pitchShifterWetGainRef.current) {
      const diff = Math.abs(remixParams.pitch - 1.0);
      if (diff < 0.01) {
        // Bypass shifter entirely for pristine audio at normal pitch
        pitchShifterDryGainRef.current.gain.setValueAtTime(1.0, time);
        pitchShifterWetGainRef.current.gain.setValueAtTime(0.0, time);
      } else {
        // Shift pitch! Route through Jungle DSP
        pitchShifterDryGainRef.current.gain.setValueAtTime(0.0, time);
        pitchShifterWetGainRef.current.gain.setValueAtTime(1.0, time);
        
        const semitones = Math.log2(remixParams.pitch) * 12;
        const mult = getMultiplier(semitones);
        pitchShifterRef.current.setPitchOffset(mult);
      }
    }

    // 2. Bass Boost low-shelf gain (Mapped from 0..100)
    // 50 is center (0dB). 0 is -15dB, 100 is +15dB
    if (bassFilterRef.current) {
      const bassGain = (remixParams.bass - 50) * 0.3; // range [-15dB, 15dB]
      bassFilterRef.current.gain.setValueAtTime(bassGain, time);
    }

    // 3. Muffle Low-pass filter (Mapped from 0..100)
    // 0 is full bypass (20000Hz), 100 is heavy muffle (350Hz)
    if (muffleFilterRef.current) {
      const freq = 20000 - (remixParams.muffle / 100) * 19650;
      muffleFilterRef.current.frequency.setValueAtTime(freq, time);
    }

    // 4. Reverb simulation
    if (reverbFeedbackRef.current && reverbMixRef.current) {
      const wetMix = (remixParams.reverb / 100) * 0.6; // max wet mix 60%
      const feedback = (remixParams.reverb / 100) * 0.7; // max feedback 70%
      reverbMixRef.current.gain.setValueAtTime(wetMix, time);
      reverbFeedbackRef.current.gain.setValueAtTime(feedback, time);
    }

    // 5. Volume Gain node (Mapped from 0..100)
    if (volumeGainRef.current) {
      const gainVal = (remixParams.volume / 100) * (1.0 - remixParams.fade / 100);
      volumeGainRef.current.gain.setValueAtTime(gainVal, time);
    }
  }, [remixParams]);

  // Offline rendering and compilation download of the remixed track
  const handleDownloadRemix = async () => {
    if (!audioCtxRef.current) {
      initAudio();
    }
    
    setCompileProgress(0);
    setCompilingAudio(true);

    try {
      const sampleRate = audioCtxRef.current?.sampleRate || 44100;
      let duration = 15; // default 15 seconds for Phonk loop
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
      const bounceDuration = Math.min(adjustedDuration, 120); // cap at 2 mins

      const OfflineAudioContextClass = window.OfflineAudioContext || (window as any).webkitOfflineAudioContext;
      const offlineCtx = new OfflineAudioContextClass(
        sourceBuffer ? sourceBuffer.numberOfChannels : 2,
        sampleRate * bounceDuration,
        sampleRate
      );

      // Recreate DSP Nodes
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

      // Connect DSP graph: Source -> Bass -> Muffle -> Volume -> Destination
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
        // Phonk synth loop sequence bounce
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

      // Simulate compile progress
      const progressInterval = setInterval(() => {
        setCompileProgress((prev) => Math.min(prev + Math.floor(Math.random() * 15) + 5, 95));
      }, 100);

      const renderedBuffer = await offlineCtx.startRendering();
      clearInterval(progressInterval);
      setCompileProgress(100);

      const wavBlob = bufferToWav(renderedBuffer);
      const downloadUrl = URL.createObjectURL(wavBlob);
      const downloadAnchor = document.createElement("a");
      downloadAnchor.href = downloadUrl;
      
      const fileNameSuffix = audioFile ? audioFile.name.replace(/\.[^/.]+$/, "") : "phonk_synth_loop";
      downloadAnchor.download = `fuzz_frequency_remix_${fileNameSuffix}.wav`;
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      URL.revokeObjectURL(downloadUrl);

      setTimeout(() => {
        setCompilingAudio(false);
      }, 1500);

    } catch (err) {
      console.error("Offline audio render bounce failed:", err);
      setCompilingAudio(false);
    }
  };

  // Clean up synth loops
  const stopSynth = () => {
    if (synthIntervalRef.current) {
      clearInterval(synthIntervalRef.current);
      synthIntervalRef.current = null;
    }
  };

  // Synth step scheduler: plays cool phonk/techno melody when no audio file is uploaded
  const startSynth = () => {
    if (!audioCtxRef.current) return;
    stopSynth();

    const ctx = audioCtxRef.current;
    
    // 120 BPM: 8th note is 250ms
    const stepDuration = 250 / (remixParams.speed || 1);
    
    // Melody notes (midi equivalent frequencies): Phonk Synth Hook
    // A minor / C major: A1(55), C2(65.41), D2(73.42), E2(82.41), G2(98)
    const notes = [
      55.00, 55.00, 65.41, 73.42, 
      82.41, 82.41, 98.00, 73.42, 
      55.00, 55.00, 65.41, 73.42,
      110.0, 98.00, 82.41, 73.42
    ];

    synthIntervalRef.current = setInterval(() => {
      if (audioCtxRef.current?.state === "suspended") {
        audioCtxRef.current.resume();
      }

      const activeCtx = audioCtxRef.current;
      if (!activeCtx) return;

      const time = activeCtx.currentTime;
      const noteIndex = synthStepRef.current % notes.length;
      const baseFreq = notes[noteIndex];

      // Schedule synth oscillator
      const osc = activeCtx.createOscillator();
      const oscGain = activeCtx.createGain();

      osc.type = "sawtooth";
      // Scale frequency by pitch slider
      osc.frequency.setValueAtTime(baseFreq * remixParams.pitch, time);

      // Slide frequency on transition (portamento)
      if (noteIndex % 4 !== 0) {
        osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.5 * remixParams.pitch, time + 0.2);
      }

      // Envelope: Fast attack, sharp decay
      oscGain.gain.setValueAtTime(0.01, time);
      oscGain.gain.linearRampToValueAtTime(0.25, time + 0.02);
      oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

      osc.connect(oscGain);
      
      // Feed synth into the filter graph with pitch shifting support
      if (pitchShifterRef.current && pitchShifterDryGainRef.current) {
        oscGain.connect(pitchShifterRef.current.input);
        oscGain.connect(pitchShifterDryGainRef.current);
      } else if (bassFilterRef.current) {
        oscGain.connect(bassFilterRef.current);
      }

      osc.start(time);
      osc.stop(time + 0.23);

      synthStepRef.current += 1;
      
      // Simulate progress bar movement for synth loop (16 steps = 1 bar)
      setProgress((synthStepRef.current % 16) / 16);
    }, stepDuration);
  };

  // Sync playback status for both local tracks and synthesizer loop
  useEffect(() => {
    if (isPlaying) {
      initAudio();
      if (audioCtxRef.current?.state === "suspended") {
        audioCtxRef.current.resume();
      }

      if (audioFile) {
        stopSynth();
        if (audioElementRef.current) {
          audioElementRef.current.play().catch(e => console.log("Play failed:", e));
        }
      } else {
        startSynth();
      }
    } else {
      stopSynth();
      if (audioElementRef.current) {
        audioElementRef.current.pause();
      }
    }
    return () => stopSynth();
  }, [isPlaying, audioFile, remixParams.speed, remixParams.pitch]);

  // Handle HTML Audio element updates
  const handleTimeUpdate = () => {
    if (audioElementRef.current) {
      const cur = audioElementRef.current.currentTime;
      setCurrentTime(cur);
      if (trackDuration > 0) {
        setProgress(cur / trackDuration);
      }
    }
  };

  const handleLoadedMetadata = () => {
    if (audioElementRef.current) {
      setTrackDuration(audioElementRef.current.duration);
    }
  };

  const handleAudioEnded = () => {
    setIsPlaying(false);
    setProgress(0);
    setCurrentTime(0);
  };

  // Drag and Drop File Handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith("audio/")) {
        loadAudioFile(file);
      }
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      loadAudioFile(e.target.files[0]);
    }
  };

  const loadAudioFile = (file: File) => {
    // Revoke previous URL to avoid memory leak
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    
    stopSynth();
    setIsPlaying(false);
    setProgress(0);
    setCurrentTime(0);
    setAudioFile(file);
    setAudioUrl(URL.createObjectURL(file));
  };

  const handlePresetSelect = (preset: typeof genrePresets[0]) => {
    setRemixParams({
      pitch: preset.pitch,
      speed: preset.speed,
      bass: preset.bass,
      reverb: preset.reverb,
      muffle: preset.muffle,
      fade: preset.fade,
      volume: preset.volume,
    });
  };

  const togglePlayback = () => {
    setIsPlaying(!isPlaying);
  };

  const resetAllSliders = () => {
    setRemixParams({
      pitch: 1.0,
      speed: 1.0,
      bass: 50,
      reverb: 20,
      muffle: 0,
      fade: 0,
      volume: 80,
    });
  };

  const handleSliderChange = (key: keyof RemixParams, value: number) => {
    setRemixParams((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  // Format seconds to MM:SS
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  // Generate responsive wave display bar chain calculations
  const totalWaveBars = 40;
  const generateWaveHeight = (index: number, realDataArray?: Uint8Array) => {
    if (realDataArray && isPlaying) {
      // Map index to frequency bin
      const bin = Math.floor((index / totalWaveBars) * realDataArray.length * 0.85);
      const val = (realDataArray[bin] || 0) / 255;
      
      const bassBoost = (remixParams.bass / 100) * 35;
      const height = Math.max(10, Math.min(100, val * 90 + bassBoost));
      return `${height}%`;
    }

    // Generate organic wave pattern scaled by sliders (Fallback/Idle state)
    const baseVal = Math.sin(index * 0.4) * Math.cos(index * 0.1) * 0.5 + 0.5;
    
    // Amplify height if bass is high
    const bassFactor = 1.0 + (remixParams.bass / 100) * 0.8;
    
    // Muffle makes it flat
    const muffleFactor = Math.max(0.25, 1.0 - (remixParams.muffle / 100) * 0.7);

    // Reverb stretches notes out
    const reverbFactor = 1.0 + (remixParams.reverb / 100) * 0.2;

    const noise = isPlaying ? Math.sin((Date.now() * 0.015 * (remixParams.speed || 1)) + index) * 0.25 : 0;
    
    const heightPercentage = Math.max(10, Math.min(100, (baseVal * bassFactor * muffleFactor * reverbFactor + noise) * 70));
    return `${heightPercentage}%`;
  };

  const [waveHeights, setWaveHeights] = useState<string[]>([]);
  
  useEffect(() => {
    // Run rendering ticker loop for frequencies
    let rafId: number;
    const updateWave = () => {
      let dataArray: Uint8Array | undefined;
      if (analyserRef.current && isPlaying) {
        const analyser = analyserRef.current;
        dataArray = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(dataArray as any);
      }
      const heights = Array.from({ length: totalWaveBars }).map((_, i) => generateWaveHeight(i, dataArray));
      setWaveHeights(heights);
      rafId = requestAnimationFrame(updateWave);
    };
    rafId = requestAnimationFrame(updateWave);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, remixParams]);

  return (
    <section id="remix-console" className="py-12 hw-accel relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Header Block */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
          <div>
            <h2 className="text-sm font-bold text-accent-pink uppercase tracking-widest font-orbitron flex items-center gap-1.5 mb-2 shadow-glow-pink w-max px-2 py-0.5 rounded bg-accent-pink/5">
              <Sliders className="w-4 h-4" />
              REMUX CONTROLS
            </h2>
            <h3 className="text-3xl font-extrabold text-white leading-tight">
              Remix Deck & DSP Workspace
            </h3>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={resetAllSliders}
              className="flex items-center gap-2 bg-white/5 hover:bg-white/10 text-studio-gray hover:text-white px-5 py-2.5 rounded-xl border border-white/5 hover:border-white/15 transition-all text-sm font-medium"
            >
              <RotateCcw className="w-4 h-4" />
              Reset Decks
            </button>
            <div className="h-6 w-[1px] bg-white/10 hidden sm:block" />
            <div className="text-xs font-mono text-studio-gray hidden sm:flex items-center gap-2">
              <Info className="w-3.5 h-3.5 text-accent-violet" />
              Upload local .mp3 / .wav to customize
            </div>
          </div>
        </div>

        {/* Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          
          {/* Card 1: Track Ingestion / File upload */}
          <div className="lg:col-span-8 glassmorphism p-6 rounded-3xl flex flex-col justify-between min-h-[340px] relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-[200px] h-[200px] bg-accent-violet/5 rounded-full blur-[80px] group-hover:bg-accent-violet/10 transition-all pointer-events-none" />

            <div>
              <div className="flex justify-between items-start mb-6">
                <div>
                  <h4 className="font-orbitron text-xs font-bold text-studio-gray uppercase tracking-widest">
                    ACTIVE DECK STREAMING
                  </h4>
                  <p className="text-xl font-bold text-white mt-1 max-w-[90%] truncate">
                    {audioFile ? audioFile.name : "PHONK SYNTHESIZER SEQUENCE LOOP"}
                  </p>
                </div>
                <Disc className={`w-8 h-8 text-accent-pink/80 ${isPlaying ? "animate-spin" : ""}`} style={{ animationDuration: "3s" }} />
              </div>

              {/* Drag Zone */}
              <div
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                className={`relative border-2 border-dashed rounded-2xl p-6 text-center transition-all ${
                  dragActive
                    ? "border-accent-pink bg-accent-pink/5 scale-[1.01]"
                    : "border-white/10 hover:border-white/20 bg-black/20"
                }`}
              >
                <input
                  type="file"
                  id="audio-upload"
                  accept="audio/*"
                  onChange={handleFileInput}
                  className="hidden"
                />
                <label
                  htmlFor="audio-upload"
                  className="cursor-pointer flex flex-col items-center gap-2 text-studio-gray hover:text-white"
                >
                  <Upload className="w-10 h-10 text-accent-violet group-hover:scale-110 transition-all" />
                  <span className="text-sm font-medium">
                    Drag and drop audio file, or <span className="text-accent-pink underline">browse</span>
                  </span>
                  <span className="text-xs text-studio-gray/60 font-light">
                    Supports .mp3, .wav, .ogg, .m4a
                  </span>
                </label>
              </div>
            </div>

            {/* Audio Node & HTML Audio tag */}
            {audioUrl && (
              <audio
                ref={audioElementRef}
                src={audioUrl}
                onTimeUpdate={handleTimeUpdate}
                onLoadedMetadata={handleLoadedMetadata}
                onEnded={handleAudioEnded}
                preload="metadata"
                className="hidden"
              />
            )}

            {/* Playback Controls & Progress */}
            <div className="mt-6 pt-6 border-t border-white/5">
              {/* Progress Slider */}
              <div className="w-full flex items-center justify-between text-xs font-mono text-studio-gray mb-2.5">
                <span>{formatTime(currentTime)}</span>
                <span>{audioFile ? formatTime(trackDuration) : "LOOP (∞)"}</span>
              </div>
              
              <div className="relative w-full h-2 bg-white/5 rounded-full overflow-hidden mb-6">
                <div
                  className="h-full bg-gradient-to-r from-accent-violet to-accent-pink shadow-glow"
                  style={{ width: `${progress * 100}%` }}
                />
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <button
                    onClick={togglePlayback}
                    className="flex items-center justify-center gap-2 bg-white text-black hover:bg-studio-white px-7 py-3 rounded-2xl font-bold transition-all shadow-lg active:scale-95 text-sm"
                    aria-label={isPlaying ? "Pause audio stream" : "Play audio stream"}
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="w-4 h-4 fill-black" />
                        Pause Stream
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-black" />
                        Play Stream
                      </>
                    )}
                  </button>

                  <button
                    onClick={handleDownloadRemix}
                    className="flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 text-studio-white px-6 py-3 rounded-2xl font-semibold border border-white/10 hover:border-white/20 transition-all active:scale-95 text-sm"
                    aria-label="Download remixed master track"
                  >
                    <Download className="w-4 h-4 text-accent-pink" />
                    Download Remix (.wav)
                  </button>
                </div>

                <div className="text-xs font-mono text-studio-gray bg-white/5 border border-white/5 px-4 py-2 rounded-xl flex items-center gap-2 w-fit">
                  <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                  {audioFile ? "SOURCE: MP3_DECK" : "SOURCE: SYNTH_GENERATOR"}
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Preset Genre Stencils */}
          <div className="lg:col-span-4 glassmorphism p-6 rounded-3xl flex flex-col justify-between min-h-[340px]">
            <div>
              <h4 className="font-orbitron text-xs font-bold text-studio-gray uppercase tracking-widest mb-4">
                GENRE PRESET STENCILS
              </h4>
              <p className="text-sm text-studio-gray/80 font-light mb-6">
                Apply custom instant DSP matrix stencils. This overrides existing slider parameters instantly.
              </p>

              <div className="flex flex-col gap-2">
                {genrePresets.map((preset) => {
                  const isActive = 
                    Math.abs(remixParams.pitch - preset.pitch) < 0.05 &&
                    Math.abs(remixParams.speed - preset.speed) < 0.05 &&
                    Math.abs(remixParams.bass - preset.bass) < 2 &&
                    Math.abs(remixParams.reverb - preset.reverb) < 2 &&
                    Math.abs(remixParams.muffle - preset.muffle) < 2;

                  return (
                    <button
                      key={preset.name}
                      onClick={() => handlePresetSelect(preset)}
                      className={`flex items-center justify-between px-4 py-3 rounded-xl border text-sm font-medium tracking-wide transition-all duration-300 ${
                        isActive
                          ? "bg-gradient-to-r from-accent-violet/20 to-accent-pink/20 border-accent-pink text-white shadow-glow-pink scale-[1.02]"
                          : "bg-black/20 border-white/5 hover:border-white/15 text-studio-gray hover:text-white"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-accent-pink" />
                        {preset.name}
                      </span>
                      <span className="text-[10px] font-mono text-accent-violet">
                        {preset.speed}x / {preset.pitch} pitch
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sliders Area (Bento panels) */}
          
          {/* Card 3: Pitch & Speed */}
          <div className="lg:col-span-4 glassmorphism p-6 rounded-3xl flex flex-col justify-between min-h-[220px]">
            <div>
              <h4 className="font-orbitron text-xs font-bold text-studio-gray uppercase tracking-widest mb-2 flex items-center justify-between">
                TEMPO & KEY
                <span className="text-[11px] font-mono text-accent-pink font-bold">
                  {remixParams.speed.toFixed(2)}x / {remixParams.pitch.toFixed(2)}pt
                </span>
              </h4>
              <p className="text-xs text-studio-gray/60 font-light mb-6">
                Adjust track speed scaling and pitch shift parameters independently.
              </p>

              <div className="space-y-5">
                {/* Speed Slider */}
                <div>
                  <div className="flex justify-between text-xs font-mono text-studio-gray mb-1.5">
                    <span>SPEED SCALING</span>
                    <span>{remixParams.speed.toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.05"
                    value={remixParams.speed}
                    onChange={(e) => handleSliderChange("speed", parseFloat(e.target.value))}
                    className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-accent-pink"
                  />
                </div>

                {/* Pitch Slider */}
                <div>
                  <div className="flex justify-between text-xs font-mono text-studio-gray mb-1.5">
                    <span>PITCH SHIFTING</span>
                    <span>{remixParams.pitch.toFixed(2)}pt</span>
                  </div>
                  <input
                    type="range"
                    min="0.5"
                    max="1.5"
                    step="0.05"
                    value={remixParams.pitch}
                    onChange={(e) => handleSliderChange("pitch", parseFloat(e.target.value))}
                    className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-accent-pink"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Card 4: Frequencies / Bass & Muffle */}
          <div className="lg:col-span-4 glassmorphism p-6 rounded-3xl flex flex-col justify-between min-h-[220px]">
            <div>
              <h4 className="font-orbitron text-xs font-bold text-studio-gray uppercase tracking-widest mb-2 flex items-center justify-between">
                FREQUENCY EQ
                <span className="text-[11px] font-mono text-accent-violet font-bold">
                  {remixParams.bass}% Bass / {remixParams.muffle}% Muffle
                </span>
              </h4>
              <p className="text-xs text-studio-gray/60 font-light mb-6">
                Tune the lowshelf and lowpass filters for heavier phonk bass or muffled ambient atmospheres.
              </p>

              <div className="space-y-5">
                {/* Bass Boost */}
                <div>
                  <div className="flex justify-between text-xs font-mono text-studio-gray mb-1.5">
                    <span>BASS BOOST</span>
                    <span>{remixParams.bass} dB</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={remixParams.bass}
                    onChange={(e) => handleSliderChange("bass", parseInt(e.target.value))}
                    className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-accent-pink"
                  />
                </div>

                {/* Muffle */}
                <div>
                  <div className="flex justify-between text-xs font-mono text-studio-gray mb-1.5">
                    <span>MUFFLE CUTOFF</span>
                    <span>{remixParams.muffle}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={remixParams.muffle}
                    onChange={(e) => handleSliderChange("muffle", parseInt(e.target.value))}
                    className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-accent-pink"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Card 5: Reverb, Volume & Fade */}
          <div className="lg:col-span-4 glassmorphism p-6 rounded-3xl flex flex-col justify-between min-h-[220px]">
            <div>
              <h4 className="font-orbitron text-xs font-bold text-studio-gray uppercase tracking-widest mb-2 flex items-center justify-between">
                SPACE & OUTPUT
                <span className="text-[11px] font-mono text-accent-pink font-bold">
                  {remixParams.reverb}% Rev / {remixParams.volume}% Vol
                </span>
              </h4>
              <p className="text-xs text-studio-gray/60 font-light mb-6">
                Apply stereo feedback delay lines and shape volume ramps for fading tracks.
              </p>

              <div className="space-y-4">
                {/* Reverb */}
                <div>
                  <div className="flex justify-between text-xs font-mono text-studio-gray mb-1">
                    <span>FEEDBACK REVERB</span>
                    <span>{remixParams.reverb}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={remixParams.reverb}
                    onChange={(e) => handleSliderChange("reverb", parseInt(e.target.value))}
                    className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-accent-pink"
                  />
                </div>

                {/* Volume */}
                <div>
                  <div className="flex justify-between text-xs font-mono text-studio-gray mb-1">
                    <span>MASTER GAIN</span>
                    <span>{remixParams.volume}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={remixParams.volume}
                    onChange={(e) => handleSliderChange("volume", parseInt(e.target.value))}
                    className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-accent-pink"
                  />
                </div>

                {/* Fade */}
                <div>
                  <div className="flex justify-between text-xs font-mono text-studio-gray mb-1">
                    <span>CROSS FADE OUT</span>
                    <span>{remixParams.fade}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={remixParams.fade}
                    onChange={(e) => handleSliderChange("fade", parseInt(e.target.value))}
                    className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-accent-pink"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Card 6: Mock Waveform Track */}
          <div className="lg:col-span-12 glassmorphism p-6 rounded-3xl flex flex-col justify-between min-h-[140px]">
            <div>
              <div className="flex justify-between items-center mb-4">
                <h4 className="font-orbitron text-xs font-bold text-studio-gray uppercase tracking-widest">
                  DECK SPECTROGRAM WAVEFORM TRACK
                </h4>
                <div className="flex items-center gap-4 text-xs font-mono text-studio-gray">
                  <span>PITCH: {remixParams.pitch.toFixed(2)}x</span>
                  <span>SPEED: {remixParams.speed.toFixed(2)}x</span>
                  <span>BASS: +{(remixParams.bass - 50).toFixed(0)}dB</span>
                </div>
              </div>

              {/* Dynamic Waveform Visual */}
              <div className="w-full flex items-center justify-between gap-1.5 h-20 px-2 bg-black/35 rounded-2xl overflow-hidden border border-white/5">
                {waveHeights.map((height, i) => (
                  <div
                    key={i}
                    style={{ height }}
                    className={`w-full rounded-full transition-all duration-150 ${
                      isPlaying
                        ? "bg-gradient-to-t from-accent-violet to-accent-pink shadow-glow"
                        : "bg-studio-gray/30"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

        </div>

      </div>
      
      {/* Compiling Audio Modal Overlay */}
      <AnimatePresence>
        {compilingAudio && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-studio-black/85 backdrop-blur-md px-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-studio-navy border border-white/10 p-8 rounded-3xl max-w-md w-full text-center space-y-6 shadow-2xl relative overflow-hidden"
            >
              <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-accent-violet to-accent-pink" />
              {compileProgress < 100 ? (
                <>
                  <div className="w-16 h-16 rounded-full bg-accent-pink/10 flex items-center justify-center mx-auto animate-bounce shadow-glow-pink">
                    <Sliders className="w-8 h-8 text-accent-pink animate-spin" style={{ animationDuration: "5s" }} />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xl font-bold font-orbitron text-white uppercase tracking-wider">
                      RENDERING REMIX MASTER
                    </h3>
                    <p className="text-sm text-studio-gray">
                      Bouncing offline audio buffers & baking DSP filters...
                    </p>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center text-xs font-mono text-studio-gray px-1">
                      <span>PROGRESS</span>
                      <span>{compileProgress}%</span>
                    </div>
                    <div className="w-full h-2 bg-white/5 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-accent-violet to-accent-pink shadow-glow animate-pulse" 
                        style={{ width: `${compileProgress}%` }}
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center mx-auto shadow-glow-green">
                    <CheckCircle2 className="w-8 h-8 text-green-500 animate-pulse" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-xl font-bold font-orbitron text-white uppercase tracking-wider">
                      EXPORT COMPLETE
                    </h3>
                    <p className="text-sm text-studio-gray">
                      Remixed WAV track compiled and saved to downloads folder.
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
