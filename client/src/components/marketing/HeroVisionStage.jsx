import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Activity,
  CheckCircle2,
  Cpu,
  HeartPulse,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wifi,
} from "lucide-react";

const LIVE_FEED_EVENTS = [
  {
    id: 1,
    name: "Ananya Reddy",
    roll: "23071A6201",
    badge: "99.4% Match · 74 BPM",
    tone: "emerald",
  },
  {
    id: 2,
    name: "Karthik Varma",
    roll: "23071A6208",
    badge: "98.9% Match · 71 BPM",
    tone: "cyan",
  },
  {
    id: 3,
    name: "Phone Replay Blocked",
    roll: "PAD VETO",
    badge: "Flat rPPG · Spoof Denied",
    tone: "rose",
  },
];

/**
 * Above-the-fold animated Autonomous Vision HUD stage for the Marketing Split Hero.
 * Visually communicates multi-face classroom recognition, rPPG anti-spoofing, and
 * sub-millisecond FAISS verification within 1 second — clean, disciplined, zero clutter.
 */
const HeroVisionStage = () => {
  const [pulseIdx, setPulseIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setPulseIdx((prev) => (prev + 1) % LIVE_FEED_EVENTS.length);
    }, 3200);
    return () => clearInterval(timer);
  }, []);

  const activeEvent = LIVE_FEED_EVENTS[pulseIdx];

  return (
    <div className="relative mx-auto w-full max-w-[560px]">
      {/* Ambient Kinetic Iris Chromatic Backglow */}
      <div
        aria-hidden="true"
        className="animate-aura-pulse pointer-events-none absolute -inset-4 rounded-[34px] bg-gradient-to-tr from-[#312E81]/35 via-[#2563EB]/25 to-[#06B6D4]/30 blur-2xl"
      />

      {/* Main Midnight Sapphire Vision Console Frame */}
      <div className="visora-dark-hero relative overflow-hidden rounded-[28px] border border-white/15 p-4 text-white shadow-[0_32px_80px_-20px_rgba(6,12,29,0.55)] sm:p-5">
        {/* Top HUD Status Bar */}
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-400/30 bg-white/[0.06] p-1">
              <img src="/visora-logo.svg" alt="VisOra" className="h-full w-full object-contain" />
            </div>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                CAM-04 · LECTURE HALL A
              </p>
              <p className="text-[10px] text-slate-400">4K RTSP Stream · SAHI Tiling Active</p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-emerald-300">
            <span className="relative flex h-2 w-2">
              <span className="visora-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            LIVE AUDIT
          </span>
        </div>

        {/* Interactive Optical Camera Viewport */}
        <div className="relative h-[250px] overflow-hidden rounded-2xl border border-cyan-400/20 bg-[#050A18] sm:h-[268px]">
          {/* Precision Optical Grid */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                "linear-gradient(rgba(34,211,238,0.22) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.22) 1px, transparent 1px)",
              backgroundSize: "32px 32px",
            }}
          />

          {/* Subtle Central Kinetic Iris Watermark Reticle */}
          <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            <div className="visora-shutter-orbit h-44 w-44 rounded-full border border-dashed border-cyan-400/15" />
            <div className="visora-shutter-orbit-reverse absolute inset-5 rounded-full border border-blue-400/15" />
          </div>

          {/* Animated Optical Laser Scan Sweep */}
          <motion.div
            aria-hidden="true"
            animate={{ top: ["4%", "92%", "4%"] }}
            transition={{ duration: 4.8, repeat: Infinity, ease: "easeInOut" }}
            className="pointer-events-none absolute inset-x-0 z-20 h-[2px] bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_18px_rgba(34,211,238,0.95)]"
          />

          {/* Simulated Multi-Student Biometric Lock Targets */}
          {/* Target 1: Verified Present (Left-Upper) */}
          <motion.div
            animate={{ y: [0, -3, 0] }}
            transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
            className="absolute left-[8%] top-[18%] z-10 w-[132px] rounded-xl border border-emerald-400/55 bg-emerald-500/[0.08] p-2.5 backdrop-blur-sm"
          >
            <CornerBrackets color="border-emerald-400" />
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9px] font-bold text-emerald-300">ID #01</span>
              <CheckCircle2 size={12} className="text-emerald-400" />
            </div>
            {/* Stylized Abstract Silhouette Head & Biometric Landmarks */}
            <div className="my-2 flex items-center justify-center">
              <div className="relative flex h-11 w-11 items-center justify-center rounded-full border border-emerald-400/40 bg-emerald-500/10">
                <svg viewBox="0 0 40 40" className="h-8 w-8" fill="none">
                  <circle cx="20" cy="15" r="6.5" stroke="#34D399" strokeWidth="1.6" />
                  <path d="M9 33 C11 26, 29 26, 31 33" stroke="#34D399" strokeWidth="1.6" strokeLinecap="round" />
                  <circle cx="17.5" cy="14.5" r="1.1" fill="#A7F3D0" />
                  <circle cx="22.5" cy="14.5" r="1.1" fill="#A7F3D0" />
                  <circle cx="20" cy="17.8" r="0.9" fill="#34D399" />
                </svg>
              </div>
            </div>
            <p className="truncate text-[10px] font-bold text-white">Ananya R.</p>
            <p className="font-mono text-[9px] text-emerald-300">99.4% · 74 BPM</p>
          </motion.div>

          {/* Target 2: Verified Present (Center-Lower) */}
          <motion.div
            animate={{ y: [0, 3, 0] }}
            transition={{ duration: 3.9, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
            className="absolute left-[38%] top-[36%] z-10 w-[132px] rounded-xl border border-cyan-400/55 bg-cyan-500/[0.08] p-2.5 backdrop-blur-sm"
          >
            <CornerBrackets color="border-cyan-400" />
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9px] font-bold text-cyan-300">ID #08</span>
              <ShieldCheck size={12} className="text-cyan-300" />
            </div>
            <div className="my-2 flex items-center justify-center">
              <div className="relative flex h-11 w-11 items-center justify-center rounded-full border border-cyan-400/40 bg-cyan-500/10">
                <svg viewBox="0 0 40 40" className="h-8 w-8" fill="none">
                  <circle cx="20" cy="15" r="6.5" stroke="#22D3EE" strokeWidth="1.6" />
                  <path d="M9 33 C11 26, 29 26, 31 33" stroke="#22D3EE" strokeWidth="1.6" strokeLinecap="round" />
                  <circle cx="17.5" cy="14.5" r="1.1" fill="#BAE6FD" />
                  <circle cx="22.5" cy="14.5" r="1.1" fill="#BAE6FD" />
                  <circle cx="20" cy="17.8" r="0.9" fill="#22D3EE" />
                </svg>
              </div>
            </div>
            <p className="truncate text-[10px] font-bold text-white">Karthik V.</p>
            <p className="font-mono text-[9px] text-cyan-300">98.9% · 71 BPM</p>
          </motion.div>

          {/* Target 3: Spoof Vetoed (Right-Upper) */}
          <motion.div
            animate={{ opacity: [0.82, 1, 0.82] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
            className="absolute right-[6%] top-[14%] z-10 w-[124px] rounded-xl border border-rose-400/60 bg-rose-500/[0.10] p-2.5 backdrop-blur-sm"
          >
            <CornerBrackets color="border-rose-400" />
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9px] font-bold text-rose-300">PAD VETO</span>
              <ShieldAlert size={12} className="text-rose-400" />
            </div>
            <div className="my-2 flex items-center justify-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-rose-400/45 bg-rose-500/15 font-mono text-[9px] font-bold text-rose-300">
                SCREEN
              </div>
            </div>
            <p className="truncate text-[10px] font-bold text-rose-200">Replay Blocked</p>
            <p className="font-mono text-[9px] text-rose-300/90">0.3 dB · No Pulse</p>
          </motion.div>

          {/* Bottom-Left Live rPPG Micro-Oscilloscope Overlay */}
          <div className="absolute bottom-3 left-3 z-20 flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#060C1D]/90 px-3 py-1.5 backdrop-blur-md">
            <HeartPulse size={14} className="animate-pulse text-emerald-400" />
            <svg viewBox="0 0 92 20" className="h-4 w-20" fill="none" aria-hidden="true">
              <motion.path
                d="M 0 11 L 14 11 L 19 3 L 24 18 L 29 7 L 34 11 L 52 11 L 57 3 L 62 18 L 67 7 L 72 11 L 92 11"
                stroke="#34D399"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0.2 }}
                animate={{ pathLength: [0.2, 1, 1] }}
                transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
              />
            </svg>
            <span className="font-mono text-[10px] font-bold text-emerald-300">74 BPM</span>
          </div>

          {/* Bottom-Right Live Vector Speed Badge */}
          <div className="absolute bottom-3 right-3 z-20 flex items-center gap-1.5 rounded-xl border border-cyan-400/25 bg-[#060C1D]/90 px-2.5 py-1.5 font-mono text-[10px] font-bold text-cyan-300 backdrop-blur-md">
            <Cpu size={12} />
            FAISS 1.18 ms
          </div>
        </div>

        {/* Bottom Live Event Ticker + Instant Executive KPIs */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[1.25fr_0.75fr]">
          {/* Animated Event Stream */}
          <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activeEvent.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.24 }}
                className="flex min-w-0 items-center gap-2.5"
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                    activeEvent.tone === "rose"
                      ? "bg-rose-500/20 text-rose-300"
                      : activeEvent.tone === "cyan"
                      ? "bg-cyan-500/20 text-cyan-300"
                      : "bg-emerald-500/20 text-emerald-300"
                  }`}
                >
                  {activeEvent.tone === "rose" ? (
                    <ShieldAlert size={14} />
                  ) : (
                    <Activity size={14} />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-white">{activeEvent.name}</p>
                  <p className="truncate font-mono text-[10px] text-slate-400">
                    {activeEvent.roll} · {activeEvent.badge}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>
            <Wifi size={14} className="shrink-0 text-cyan-400/70" />
          </div>

          {/* Live Attendance Pill */}
          <div className="flex items-center justify-between rounded-2xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2.5">
            <div>
              <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-emerald-300">
                Auto-Synced
              </p>
              <p className="font-display text-lg font-extrabold leading-tight text-white">
                58<span className="text-xs font-semibold text-emerald-300">/60</span>
              </p>
            </div>
            <Sparkles size={16} className="text-emerald-300" />
          </div>
        </div>
      </div>
    </div>
  );
};

const CornerBrackets = ({ color = "border-cyan-400" }) => (
  <>
    <span className={`pointer-events-none absolute -left-[1px] -top-[1px] h-2.5 w-2.5 rounded-tl-md border-l-2 border-t-2 ${color}`} />
    <span className={`pointer-events-none absolute -right-[1px] -top-[1px] h-2.5 w-2.5 rounded-tr-md border-r-2 border-t-2 ${color}`} />
    <span className={`pointer-events-none absolute -bottom-[1px] -left-[1px] h-2.5 w-2.5 rounded-bl-md border-b-2 border-l-2 ${color}`} />
    <span className={`pointer-events-none absolute -bottom-[1px] -right-[1px] h-2.5 w-2.5 rounded-br-md border-b-2 border-r-2 ${color}`} />
  </>
);

export default HeroVisionStage;
