import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  CheckCircle2,
  Cpu,
  HeartPulse,
  ScanFace,
  ShieldAlert,
  ShieldCheck,
  Aperture,
} from "lucide-react";

const DEMO_SUBJECTS = [
  {
    id: "ananya",
    name: "Ananya Reddy",
    shortName: "Ananya",
    roll: "23071A6201",
    dept: "CSE · Year 3",
    photo: "/demo-faces/student-1.jpg",
    matchPct: 99.4,
    bpm: "74 BPM",
    temp: "36.6°C",
    snr: "4.4 dB",
    latency: "1.14 ms",
    status: "VERIFIED PRESENT",
    spoof: false,
    tone: "emerald",
    landmarks: [
      { cx: 39, cy: 40 },
      { cx: 63, cy: 38 },
      { cx: 52, cy: 52 },
      { cx: 43, cy: 64 },
      { cx: 61, cy: 63 },
    ],
  },
  {
    id: "karthik",
    name: "Karthik Varma",
    shortName: "Karthik",
    roll: "23071A6208",
    dept: "AI & DS · Year 3",
    photo: "/demo-faces/student-2.jpg",
    matchPct: 98.9,
    bpm: "71 BPM",
    temp: "36.4°C",
    snr: "4.1 dB",
    latency: "1.18 ms",
    status: "VERIFIED PRESENT",
    spoof: false,
    tone: "cyan",
    landmarks: [
      { cx: 38, cy: 52 },
      { cx: 62, cy: 52 },
      { cx: 50, cy: 64 },
      { cx: 41, cy: 76 },
      { cx: 59, cy: 76 },
    ],
  },
  {
    id: "divya",
    name: "Divya Nair",
    shortName: "Divya",
    roll: "23071A6219",
    dept: "ECE · Year 2",
    photo: "/demo-faces/student-3.jpg",
    matchPct: 97.8,
    bpm: "76 BPM",
    temp: "36.5°C",
    snr: "3.9 dB",
    latency: "1.21 ms",
    status: "LATE · 18m DWELL",
    spoof: false,
    tone: "blue",
    landmarks: [
      { cx: 42, cy: 38 },
      { cx: 57, cy: 38 },
      { cx: 50, cy: 46 },
      { cx: 44, cy: 54 },
      { cx: 56, cy: 54 },
    ],
  },
  {
    id: "spoof",
    name: "Phone Replay Attack",
    shortName: "Spoof Test",
    roll: "PAD VETO",
    dept: "Screen Spoof Blocked",
    photo: "/demo-faces/spoof-phone.jpg",
    matchPct: 12.4,
    bpm: "0 BPM",
    temp: "29.1°C",
    snr: "0.3 dB",
    latency: "0.94 ms",
    status: "SPOOF BLOCKED",
    spoof: true,
    tone: "rose",
    landmarks: [
      { cx: 42, cy: 42 },
      { cx: 59, cy: 40 },
      { cx: 51, cy: 53 },
      { cx: 44, cy: 64 },
      { cx: 58, cy: 63 },
    ],
  },
];

/**
 * Live photorealistic face-scanning HUD stage for the Split Executive Hero.
 * Displays real generated/curated portraits from /demo-faces/ with an animated optical
 * laser sweep, 5-point SCRFD facial landmarks, live match % count-up animation, and rPPG pulse wave.
 */
const HeroVisionStage = () => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [userLocked, setUserLocked] = useState(false);
  const [displayPct, setDisplayPct] = useState(DEMO_SUBJECTS[0].matchPct);
  const [scanPhase, setScanPhase] = useState("LOCKED");

  const subject = DEMO_SUBJECTS[activeIdx];

  // Auto-cycle smoothly across all 4 subjects until visitor clicks one
  useEffect(() => {
    if (userLocked) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % DEMO_SUBJECTS.length);
    }, 4200);
    return () => clearInterval(timer);
  }, [userLocked]);

  // Animated match % count-up each time active subject changes
  useEffect(() => {
    setScanPhase("SCANNING");
    const target = subject.matchPct;
    const startVal = subject.spoof ? 48.0 : 62.0;
    const duration = 680;
    const startTime = performance.now();
    let rafId;

    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const val = startVal + (target - startVal) * eased;
      setDisplayPct(Number(val.toFixed(1)));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setScanPhase("LOCKED");
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeIdx, subject.matchPct, subject.spoof]);

  const handleSelect = (idx) => {
    setUserLocked(true);
    setActiveIdx(idx);
  };

  const isSpoof = subject.spoof;
  const accentRing = isSpoof
    ? "border-rose-400/70"
    : subject.tone === "cyan"
    ? "border-cyan-400/75"
    : subject.tone === "blue"
    ? "border-blue-400/75"
    : "border-emerald-400/75";

  const accentBeam = isSpoof
    ? "via-rose-400 shadow-[0_0_20px_rgba(251,113,133,0.95)]"
    : "via-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.95)]";

  const accentBar = isSpoof
    ? "from-rose-600 to-rose-400"
    : "from-[#312E81] via-[#2563EB] to-[#10B981]";

  return (
    <div className="relative mx-auto w-full max-w-[570px]">
      {/* Subtle Chromatic Ambient Halo */}
      <div
        aria-hidden="true"
        className={`animate-aura-pulse pointer-events-none absolute -inset-4 rounded-[34px] bg-gradient-to-tr blur-2xl transition-colors duration-500 ${
          isSpoof
            ? "from-rose-600/30 via-[#312E81]/30 to-rose-500/25"
            : "from-[#312E81]/35 via-[#2563EB]/25 to-[#06B6D4]/30"
        }`}
      />

      {/* Midnight Sapphire Optical Scanner Console */}
      <div className="visora-dark-hero relative overflow-hidden rounded-[28px] border border-white/15 p-4 text-white shadow-[0_32px_80px_-20px_rgba(6,12,29,0.58)] sm:p-5">
        {/* Top Camera Bar */}
        <div className="mb-4 flex items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-400/30 bg-white/[0.06] p-1">
              <img src="/visora-logo.svg" alt="VisOra" className="h-full w-full object-contain" />
            </div>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                VISORA NEURAL HUD · CAM-04
              </p>
              <p className="text-[10px] text-slate-400">
                Live ArcFace 512D + Capillary rPPG Verification
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-bold uppercase transition-colors ${
              isSpoof
                ? "border-rose-400/35 bg-rose-500/20 text-rose-300"
                : "border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
            }`}
          >
            <span className="relative flex h-2 w-2">
              <span
                className={`visora-ping absolute inline-flex h-full w-full rounded-full opacity-70 ${
                  isSpoof ? "bg-rose-400" : "bg-emerald-400"
                }`}
              />
              <span
                className={`relative inline-flex h-2 w-2 rounded-full ${
                  isSpoof ? "bg-rose-400" : "bg-emerald-400"
                }`}
              />
            </span>
            {scanPhase === "SCANNING" ? "SCANNING..." : isSpoof ? "PAD VETO" : "LIVE LOCK"}
          </span>
        </div>

        {/* Main 2-Column Live Face Scan Area */}
        <div className="grid gap-4 sm:grid-cols-[0.94fr_1.06fr] sm:items-stretch">
          {/* LEFT: Photorealistic Live Scanning Portrait Viewport */}
          <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-white/15 bg-[#050A18] sm:aspect-auto sm:min-h-[258px]">
            <motion.img
              key={subject.id}
              src={subject.photo}
              alt={subject.name}
              initial={{ opacity: 0.35, scale: 1.03 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="h-full w-full object-cover object-center"
            />

            {/* Subtle Dark Optical Vignette */}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060C1D]/85 via-transparent to-[#060C1D]/35" />

            {/* Continuous Animated Vertical Optical Scan Laser + Trail */}
            <motion.div
              key={`beam-${subject.id}`}
              aria-hidden="true"
              animate={{ top: ["6%", "88%", "6%"] }}
              transition={{ duration: 3.1, repeat: Infinity, ease: "easeInOut" }}
              className="pointer-events-none absolute inset-x-0 z-20"
            >
              <div className={`h-[2px] w-full bg-gradient-to-r from-transparent to-transparent ${accentBeam}`} />
              <div
                className={`h-8 w-full bg-gradient-to-b to-transparent ${
                  isSpoof ? "from-rose-400/20" : "from-cyan-400/20"
                }`}
              />
            </motion.div>

            {/* Face Detection Bounding Box + Corner Reticles + 5-Point SCRFD Landmarks */}
            <div
              className={`pointer-events-none absolute inset-[12%] z-10 rounded-xl border transition-colors duration-300 ${accentRing}`}
            >
              <CornerBrackets color={isSpoof ? "border-rose-400" : "border-cyan-300"} />

              {/* 5-Point Facial Geometry Mesh */}
              <svg viewBox="0 0 100 100" className="h-full w-full" fill="none" aria-hidden="true">
                <motion.polyline
                  points={subject.landmarks.map((p) => `${p.cx},${p.cy}`).join(" ")}
                  stroke={isSpoof ? "#FB7185" : "#22D3EE"}
                  strokeOpacity="0.45"
                  strokeWidth="0.8"
                  strokeDasharray="2 2"
                />
                {subject.landmarks.map((pt, i) => (
                  <motion.circle
                    key={i}
                    cx={pt.cx}
                    cy={pt.cy}
                    r="1.9"
                    fill={isSpoof ? "#FDA4AF" : "#67E8F9"}
                    animate={{ opacity: [0.45, 1, 0.45], r: [1.5, 2.2, 1.5] }}
                    transition={{ duration: 1.8, repeat: Infinity, delay: i * 0.15 }}
                  />
                ))}
              </svg>
            </div>

            {/* Top-Left Live Detection Pill */}
            <div className="absolute left-2.5 top-2.5 z-20 inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#060C1D]/80 px-2 py-1 font-mono text-[9px] font-bold text-cyan-200 backdrop-blur-md">
              <ScanFace size={11} className={isSpoof ? "text-rose-400" : "text-cyan-300"} />
              SCRFD-500M
            </div>

            {/* Bottom Match Tag Overlay */}
            <div className="absolute inset-x-2.5 bottom-2.5 z-20 flex items-center justify-between rounded-xl border border-white/15 bg-[#060C1D]/85 px-3 py-1.5 backdrop-blur-md">
              <span className="truncate text-[11px] font-bold text-white">{subject.name}</span>
              <span
                className={`ml-2 shrink-0 font-mono text-[11px] font-extrabold ${
                  isSpoof ? "text-rose-400" : "text-emerald-300"
                }`}
              >
                {displayPct.toFixed(1)}%
              </span>
            </div>
          </div>

          {/* RIGHT: Live Match % Readout + Biometric Telemetry Stack */}
          <div className="flex flex-col justify-between gap-3">
            {/* Big Animated Match Confidence Card */}
            <div
              className={`rounded-2xl border p-4 transition-colors duration-300 ${
                isSpoof
                  ? "border-rose-400/30 bg-rose-500/[0.10]"
                  : "border-white/10 bg-white/[0.05]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-300">
                  {isSpoof ? "Liveness / PAD Score" : "512D Identity Match"}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold ${
                    isSpoof
                      ? "bg-rose-500/25 text-rose-200"
                      : "bg-emerald-500/20 text-emerald-300"
                  }`}
                >
                  {isSpoof ? <ShieldAlert size={10} /> : <CheckCircle2 size={10} />}
                  {subject.status}
                </span>
              </div>

              <div className="mt-2 flex items-baseline justify-between">
                <span
                  className={`font-display text-4xl font-extrabold tabular-nums tracking-tight ${
                    isSpoof ? "text-rose-300" : "visora-gradient-text-dark"
                  }`}
                >
                  {displayPct.toFixed(1)}%
                </span>
                <span className="font-mono text-[10px] font-semibold text-slate-400">
                  {subject.roll}
                </span>
              </div>

              {/* Animated Cosine Confidence Bar */}
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
                <motion.div
                  key={`bar-${subject.id}`}
                  initial={{ width: isSpoof ? "48%" : "30%" }}
                  animate={{ width: `${subject.matchPct}%` }}
                  transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
                  className={`h-full rounded-full bg-gradient-to-r ${accentBar}`}
                />
              </div>

              <p className="mt-2 text-[11px] font-medium text-slate-300">{subject.dept}</p>
            </div>

            {/* Live rPPG Pulse & Anti-Spoof Telemetry Card */}
            <div className="rounded-2xl border border-white/10 bg-[#050A18]/90 p-3.5">
              <div className="mb-1.5 flex items-center justify-between font-mono text-[10px]">
                <span className="inline-flex items-center gap-1.5 font-bold text-slate-200">
                  <HeartPulse
                    size={13}
                    className={isSpoof ? "text-rose-400" : "animate-pulse text-emerald-400"}
                  />
                  rPPG Capillary Pulse
                </span>
                <span className={isSpoof ? "font-bold text-rose-300" : "font-bold text-emerald-300"}>
                  {subject.bpm} · {subject.snr}
                </span>
              </div>

              <svg viewBox="0 0 210 28" className="h-7 w-full" fill="none" aria-hidden="true">
                {isSpoof ? (
                  <path
                    d="M 0 14 L 210 14"
                    stroke="#FB7185"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                  />
                ) : (
                  <motion.path
                    d="M 0 15 L 26 15 L 33 4 L 40 25 L 47 9 L 54 15 L 92 15 L 99 4 L 106 25 L 113 9 L 120 15 L 158 15 L 165 4 L 172 25 L 179 9 L 186 15 L 210 15"
                    stroke="#34D399"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0.2 }}
                    animate={{ pathLength: [0.2, 1, 1] }}
                    transition={{ duration: 2.3, repeat: Infinity, ease: "easeInOut" }}
                  />
                )}
              </svg>

              <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2 font-mono text-[10px] text-slate-400">
                <span className="inline-flex items-center gap-1 text-cyan-300">
                  <Cpu size={11} /> FAISS {subject.latency}
                </span>
                <span>Thermal: {subject.temp}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Interactive Face Switcher Strip (Click any person to scan live!) */}
        <div className="mt-4 border-t border-white/10 pt-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <Aperture size={11} className="text-cyan-300" />
              Click any subject to run live biometric scan
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-300">
              <ShieldCheck size={11} /> Auto-Synced 58/60
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {DEMO_SUBJECTS.map((item, idx) => {
              const active = idx === activeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(idx)}
                  className={`group flex items-center gap-2 rounded-xl border p-1.5 text-left transition-all ${
                    active
                      ? item.spoof
                        ? "border-rose-400/60 bg-rose-500/20 shadow-sm"
                        : "border-cyan-400/60 bg-cyan-400/15 shadow-sm"
                      : "border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.07]"
                  }`}
                >
                  <img
                    src={item.photo}
                    alt={item.shortName}
                    className="h-8 w-8 shrink-0 rounded-lg object-cover ring-1 ring-white/20"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[10px] font-bold text-white">{item.shortName}</p>
                    <p
                      className={`font-mono text-[9px] font-bold ${
                        item.spoof ? "text-rose-300" : "text-emerald-300"
                      }`}
                    >
                      {item.spoof ? "Vetoed" : `${item.matchPct}%`}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

const CornerBrackets = ({ color = "border-cyan-300" }) => (
  <>
    <span className={`pointer-events-none absolute -left-[2px] -top-[2px] h-3.5 w-3.5 rounded-tl-lg border-l-2 border-t-2 ${color}`} />
    <span className={`pointer-events-none absolute -right-[2px] -top-[2px] h-3.5 w-3.5 rounded-tr-lg border-r-2 border-t-2 ${color}`} />
    <span className={`pointer-events-none absolute -bottom-[2px] -left-[2px] h-3.5 w-3.5 rounded-bl-lg border-b-2 border-l-2 ${color}`} />
    <span className={`pointer-events-none absolute -bottom-[2px] -right-[2px] h-3.5 w-3.5 rounded-br-lg border-b-2 border-r-2 ${color}`} />
  </>
);

export default HeroVisionStage;
