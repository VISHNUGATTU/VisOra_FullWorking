import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Bot,
  CheckCircle2,
  Cpu,
  HeartPulse,
  Layers,
  Lock,
  Radar,
  ScanEye,
  ScanFace,
  Send,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";

const SAHI_TILES = [
  { id: 0, label: "Tile 01 · Front Left", pos: "left-0 top-0", count: "38 faces" },
  { id: 1, label: "Tile 02 · Front Right", pos: "right-0 top-0", count: "41 faces" },
  { id: 2, label: "Tile 03 · Rear Left", pos: "left-0 bottom-0", count: "32 faces" },
  { id: 3, label: "Tile 04 · Rear Right", pos: "right-0 bottom-0", count: "31 faces" },
];

// Positioned cleanly over visible students across front, mid, and back rows of /demo-faces/classroom-crowd.jpg
const CROWD_DETECTIONS = [
  { id: "d1", left: "37%", top: "73%", w: "7%", h: "14%", conf: "99.2%", tile: 2 },
  { id: "d2", left: "43%", top: "68%", w: "6.5%", h: "13%", conf: "98.8%", tile: 2 },
  { id: "d3", left: "51%", top: "67%", w: "6.2%", h: "12%", conf: "98.4%", tile: 3 },
  { id: "d4", left: "26%", top: "55%", w: "5.5%", h: "11%", conf: "97.6%", tile: 0 },
  { id: "d5", left: "59%", top: "57%", w: "5.5%", h: "11%", conf: "97.9%", tile: 1 },
  { id: "d6", left: "73%", top: "58%", w: "5.2%", h: "10.5%", conf: "96.8%", tile: 1 },
  { id: "d7", left: "44%", top: "48%", w: "4.6%", h: "9.5%", conf: "96.5%", tile: 0 },
  { id: "d8", left: "64%", top: "46%", w: "4.5%", h: "9%", conf: "96.2%", tile: 1 },
];

const ProductCapabilitiesSection = () => {
  const [activeTile, setActiveTile] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveTile((prev) => (prev + 1) % SAHI_TILES.length);
    }, 2400);
    return () => clearInterval(timer);
  }, []);

  return (
    <section id="product" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
      {/* Section Header */}
      <div className="mx-auto max-w-2xl text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-[#2563EB]">
          <ScanEye size={14} className="text-[#06B6D4]" />
          Built for Real Classrooms
        </span>
        <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#060C1D] sm:text-4xl">
          Everything your institution needs to automate attendance.
        </h2>
        <p className="mt-3 text-base leading-7 text-slate-600">
          Engineered from the ground up to recognize dense lecture halls, block spoofing attacks,
          defeat proxy rings, and automate end-of-day audit compliance.
        </p>
      </div>

      {/* ================= FLAGSHIP VISUAL SHOWCASE #1: HIGH-DENSITY CROWD RECOGNITION ================= */}
      <div className="mt-12 overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-visora-md">
        <div className="grid items-stretch lg:grid-cols-[1.18fr_0.82fr]">
          {/* LEFT: Real Auditorium Crowd Photo + Animated SAHI Slicing & Multi-Face Lock Overlay */}
          <div className="relative flex flex-col justify-between bg-[#060C1D] p-4 sm:p-5">
            {/* Top HUD Header */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-white">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                  AUDITORIUM-01 · 4K SAHI ADAPTIVE TILING
                </span>
              </div>
              <span className="rounded-lg border border-cyan-400/25 bg-cyan-400/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-cyan-200">
                142 Faces · 1.18 ms FAISS
              </span>
            </div>

            {/* Real Auditorium Photograph with Live Vision Overlay */}
            <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl border border-cyan-400/25 bg-[#050A18]">
              <img
                src="/demo-faces/classroom-crowd.jpg"
                alt="High-density university lecture hall scanned by VisOra SAHI tiling"
                className="h-full w-full object-cover object-center brightness-[0.86] contrast-[1.06]"
              />

              {/* Subtle Dark Optical Tint */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060C1D]/70 via-transparent to-[#060C1D]/30" />

              {/* 2×2 SAHI Overlapping Patch Grid */}
              <div className="pointer-events-none absolute inset-0 grid grid-cols-2 grid-rows-2">
                {SAHI_TILES.map((tile) => {
                  const isActive = tile.id === activeTile;
                  return (
                    <div
                      key={tile.id}
                      className={`relative border transition-all duration-300 ${
                        isActive
                          ? "border-cyan-400/80 bg-cyan-400/[0.08] shadow-[inset_0_0_24px_rgba(34,211,238,0.22)]"
                          : "border-white/15 bg-transparent"
                      }`}
                    >
                      <span
                        className={`absolute left-2 top-2 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold transition-colors ${
                          isActive
                            ? "bg-cyan-400 text-[#060C1D]"
                            : "bg-[#060C1D]/75 text-slate-300"
                        }`}
                      >
                        {tile.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Animated Optical Sweep Line */}
              <motion.div
                aria-hidden="true"
                animate={{ left: ["0%", "98%", "0%"] }}
                transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
                className="pointer-events-none absolute inset-y-0 z-10 w-[2px] bg-gradient-to-b from-transparent via-cyan-300 to-transparent shadow-[0_0_16px_rgba(34,211,238,0.95)]"
              />

              {/* Live Glowing Face Detection Bounding Boxes Across Front, Mid & Back Rows */}
              {CROWD_DETECTIONS.map((box, idx) => {
                const highlighted = box.tile === activeTile;
                return (
                  <motion.div
                    key={box.id}
                    animate={{
                      opacity: highlighted ? 1 : 0.72,
                      scale: highlighted ? 1.04 : 1,
                    }}
                    transition={{ duration: 0.3, delay: idx * 0.02 }}
                    style={{ left: box.left, top: box.top, width: box.w, height: box.h }}
                    className={`pointer-events-none absolute z-20 rounded-md border-[1.5px] ${
                      highlighted
                        ? "border-emerald-400 bg-emerald-400/15 shadow-[0_0_12px_rgba(52,211,153,0.7)]"
                        : "border-cyan-400/80 bg-cyan-400/10"
                    }`}
                  >
                    <span
                      className={`absolute -top-4 left-0 whitespace-nowrap rounded px-1 font-mono text-[8px] font-extrabold ${
                        highlighted
                          ? "bg-emerald-400 text-[#060C1D]"
                          : "bg-[#060C1D]/85 text-cyan-200"
                      }`}
                    >
                      {box.conf}
                    </span>
                  </motion.div>
                );
              })}
            </div>

            {/* Interactive Tile Selector Pills */}
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SAHI_TILES.map((tile) => {
                const isActive = tile.id === activeTile;
                return (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => setActiveTile(tile.id)}
                    className={`rounded-xl border px-2.5 py-1.5 text-left font-mono text-[10px] transition ${
                      isActive
                        ? "border-cyan-400/60 bg-cyan-400/15 text-cyan-200"
                        : "border-white/10 bg-white/[0.03] text-slate-400 hover:border-white/25 hover:text-white"
                    }`}
                  >
                    <span className="block font-bold">{tile.label.split(" · ")[1]}</span>
                    <span className="text-[9px] text-emerald-300">{tile.count} locked</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* RIGHT: Executive Capability Narrative */}
          <div className="flex flex-col justify-between p-6 sm:p-8">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-cyan-50 text-[#2563EB]">
                  <ScanFace size={23} />
                </div>
                <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 font-mono text-[11px] font-bold text-[#2563EB]">
                  ZERO KIOSK QUEUES
                </span>
              </div>

              <h3 className="mt-5 font-display text-2xl font-extrabold leading-tight text-[#060C1D]">
                High-Density Crowd Recognition Without Bottlenecks
              </h3>
              <p className="mt-3 text-sm leading-7 text-slate-600">
                Standard facial recognition fails on back-row students. VisOra dynamically slices
                1080p and 4K lecture-hall feeds into overlapping SAHI patches, aligns tiny distant
                faces via SCRFD, and resolves 512-D ArcFace embeddings across 6,000+ campus
                identities in under 1.5 ms via FAISS.
              </p>

              <ul className="mt-5 space-y-2.5 text-xs font-semibold text-slate-700">
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
                  Recovers back-row faces as small as 24×24 pixels via 20% tile overlap
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
                  Weighted Boxes Fusion (WBF) deduplicates cross-tile detections cleanly
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
                  Zero corridor queues—every student verified simultaneously at their seat
                </li>
              </ul>
            </div>

            <div className="mt-6 flex flex-wrap gap-2 border-t border-slate-100 pt-5">
              {["512D ArcFace", "FAISS IndexFlatIP", "SAHI 4K Tiling", "Kalman + LK Tracking"].map(
                (tag) => (
                  <span
                    key={tag}
                    className="rounded-lg border border-slate-200 bg-[#F4F7FC] px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-700"
                  >
                    {tag}
                  </span>
                )
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ================= SUPPORTING 3 VISUAL CAPABILITY CARDS ================= */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Card 2: Capillary Pulse Anti-Spoofing (Real Photo vs Spoof Comparison) */}
        <article className="visora-card group flex flex-col justify-between p-6 hover:-translate-y-1 hover:border-emerald-300/80 hover:shadow-visora-md">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                <ShieldCheck size={21} />
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-[10px] font-bold text-emerald-700">
                <HeartPulse size={12} className="animate-pulse" />
                DUAL-LAYER PAD
              </span>
            </div>

            <h3 className="mt-4 font-display text-lg font-bold text-[#060C1D]">
              Capillary Pulse Anti-Spoofing
            </h3>
            <p className="mt-2 text-xs leading-6 text-slate-600">
              Extracts cardiac blood-volume pulse (CHROM rPPG, SNR &gt; 2.0 dB) and fuses Dual-Scale
              MiniFASNet ONNX &amp; Thermal IR—automatically rejecting phone replays and photos.
            </p>

            {/* Real Genuine vs Phone Replay Visual Comparison */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200/80 bg-[#060C1D] p-3 text-white">
              <div className="space-y-1.5">
                <div className="relative h-24 overflow-hidden rounded-xl border border-emerald-400/50">
                  <img
                    src="/demo-faces/student-1.jpg"
                    alt="Live genuine student"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-emerald-600/90 py-0.5 text-center font-mono text-[9px] font-bold">
                    LIVE · 74 BPM ✓
                  </span>
                </div>
                <svg viewBox="0 0 110 18" className="h-4 w-full" fill="none">
                  <motion.path
                    d="M 0 10 L 18 10 L 24 2 L 30 17 L 36 6 L 42 10 L 68 10 L 74 2 L 80 17 L 86 6 L 92 10 L 110 10"
                    stroke="#34D399"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    initial={{ pathLength: 0.2 }}
                    animate={{ pathLength: [0.2, 1, 1] }}
                    transition={{ duration: 2.4, repeat: Infinity }}
                  />
                </svg>
              </div>

              <div className="space-y-1.5">
                <div className="relative h-24 overflow-hidden rounded-xl border border-rose-500/60">
                  <img
                    src="/demo-faces/spoof-phone.jpg"
                    alt="Blocked phone spoof replay"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute inset-x-0 bottom-0 bg-rose-600/90 py-0.5 text-center font-mono text-[9px] font-bold">
                    SPOOF VETO ✗
                  </span>
                </div>
                <svg viewBox="0 0 110 18" className="h-4 w-full" fill="none">
                  <path d="M 0 9 L 110 9" stroke="#FB7185" strokeWidth="1.8" strokeDasharray="3 3" />
                </svg>
              </div>
            </div>
          </div>

          <p className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <ShieldAlert size={13} /> Hard thermal veto (31°C – 41.5°C)
          </p>
        </article>

        {/* Card 3: Unpredictable Anti-Proxy Capture */}
        <article className="visora-card group flex flex-col justify-between p-6 hover:-translate-y-1 hover:border-cyan-300/80 hover:shadow-visora-md">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-cyan-200 bg-cyan-50 text-[#0891B2]">
                <Radar size={21} />
              </div>
              <span className="rounded-full border border-cyan-200 bg-cyan-50 px-2.5 py-1 font-mono text-[10px] font-bold text-[#0891B2]">
                15m DWELL LOCK
              </span>
            </div>

            <h3 className="mt-4 font-display text-lg font-bold text-[#060C1D]">
              Unpredictable Anti-Proxy Capture
            </h3>
            <p className="mt-2 text-xs leading-6 text-slate-600">
              APScheduler triggers capture at randomized offsets (10–25 min into class) while
              doorway reactivation &amp; 15-min dwell verify genuine presence.
            </p>

            {/* Visual Timeline with Real Student Avatars */}
            <div className="mt-4 space-y-2.5 rounded-2xl border border-slate-200/80 bg-[#F4F7FC] p-3.5">
              <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-3 py-2">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/demo-faces/student-2.jpg"
                    alt="Karthik Varma"
                    className="h-7 w-7 rounded-lg object-cover"
                  />
                  <div>
                    <p className="text-[11px] font-bold text-[#060C1D]">+14m Random Sweep</p>
                    <p className="font-mono text-[9px] text-slate-500">58 students locked</p>
                  </div>
                </div>
                <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-700">
                  PASS
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-cyan-200/80 bg-white px-3 py-2">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/demo-faces/student-3.jpg"
                    alt="Divya Nair"
                    className="h-7 w-7 rounded-lg object-cover"
                  />
                  <div>
                    <p className="text-[11px] font-bold text-[#060C1D]">+26m Doorway Entry</p>
                    <p className="font-mono text-[9px] text-[#0891B2]">18m continuous dwell</p>
                  </div>
                </div>
                <span className="rounded-md bg-cyan-50 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#0891B2]">
                  ACCEPTED
                </span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-[#312E81] via-[#2563EB] to-[#10B981]" />
              </div>
            </div>
          </div>

          <p className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-[#0891B2]">
            <CheckCircle2 size={13} /> Defeats early walk-outs &amp; buddy attendance
          </p>
        </article>

        {/* Card 4: Auto-Ticked Rosters & SHA-256 Audit Cards */}
        <article className="visora-card group flex flex-col justify-between p-6 hover:-translate-y-1 hover:border-indigo-300/80 hover:shadow-visora-md">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-indigo-200 bg-indigo-50 text-[#4F46E5]">
                <Bot size={21} />
              </div>
              <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-mono text-[10px] font-bold text-[#312E81]">
                23:59 EOD SYNC
              </span>
            </div>

            <h3 className="mt-4 font-display text-lg font-bold text-[#060C1D]">
              Auto-Ticked Rosters &amp; Audit Cards
            </h3>
            <p className="mt-2 text-xs leading-6 text-slate-600">
              Verified tracks auto-tick faculty checkboxes with override control, auto-commit at
              23:59, and dispatch SHA-256 cards live to Telegram.
            </p>

            {/* Realistic Telegram Audit Card Mini-Preview */}
            <div className="mt-4 rounded-2xl border border-white/10 bg-[#060C1D] p-3.5 text-white">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-cyan-300">
                  <Send size={11} /> VISORA TELEGRAM BOT
                </span>
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-300">
                  SIGNED
                </span>
              </div>
              <div className="mt-2.5 space-y-1.5 font-mono text-[10px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">Session:</span>
                  <span className="font-bold text-white">CS-304 · Sec A</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Attendance:</span>
                  <span className="font-bold text-emerald-300">58 / 60 (96.7%)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">SHA-256:</span>
                  <span className="text-cyan-300">8f4a2e...9c1d</span>
                </div>
              </div>
            </div>
          </div>

          <p className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-[#312E81]">
            <Lock size={13} /> Zero-lock memory buffer + tamper-evident logs
          </p>
        </article>
      </div>
    </section>
  );
};

export default ProductCapabilitiesSection;
