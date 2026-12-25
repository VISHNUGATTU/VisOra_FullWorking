import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Camera,
  CheckCircle2,
  Clock,
  Cpu,
  HeartPulse,
  Layers,
  Send,
  ShieldCheck,
  Wifi,
} from "lucide-react";

const DEPLOYMENT_STEPS = [
  {
    step: "01",
    sla: "Day 1 · 30 Min Setup",
    icon: Camera,
    accent: "from-[#312E81] to-[#2563EB]",
    pill: "border-blue-200 bg-blue-50 text-[#2563EB]",
    title: "Connect Existing Cameras & Timetables",
    shortDesc: "Zero new kiosks, zero rewiring, zero civil work.",
    description:
      "Point VisOra to your existing 1080p/4K RTSP classroom IP cameras (Hikvision, Dahua, Axis, or ONVIF) and import your institutional schedule. Campus hardware capex drops to ₹0.",
    outcomes: [
      "Direct RTSP / ONVIF stream ingest",
      "Automatic timetable synchronization",
      "Cloud SaaS, Hybrid Edge, or Air-Gapped Docker",
    ],
  },
  {
    step: "02",
    sla: "Live · < 1.5 ms Inference",
    icon: Cpu,
    accent: "from-[#2563EB] to-[#06B6D4]",
    pill: "border-cyan-200 bg-cyan-50 text-[#0891B2]",
    title: "Autonomous AI Verifies Silently",
    shortDesc: "Stochastic capture defeats proxy & buddy rings.",
    description:
      "At an unpredictable offset into each lecture, VisOra runs SAHI 4K tiling, 512D ArcFace matching, Dual-Scale MiniFASNet + rPPG pulse anti-spoofing, and 15-minute continuous dwell tracking.",
    outcomes: [
      "Sub-millisecond FAISS search across 6,000+ seats",
      "Capillary rPPG pulse & thermal spoof veto",
      "Doorway reactivation for verified latecomers",
    ],
  },
  {
    step: "03",
    sla: "Real-Time + 23:59 EOD",
    icon: CheckCircle2,
    accent: "from-[#0891B2] to-[#10B981]",
    pill: "border-emerald-200 bg-emerald-50 text-emerald-700",
    title: "Instant Portal Sync & Executive Audit",
    shortDesc: "Zero manual roll calls. 100% auditable ledgers.",
    description:
      "Faculty open their portal to find verified students auto-ticked with one-click override. Unfinalized lectures auto-commit at 23:59, and SHA-256 signed audit cards dispatch live to Telegram.",
    outcomes: [
      "Pre-ticked faculty rosters with override control",
      "Automated 23:59 End-of-Day reconciliation",
      "Cryptographically signed executive Telegram cards",
    ],
  },
];

const RolloutStepsSection = () => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [userLocked, setUserLocked] = useState(false);

  useEffect(() => {
    if (userLocked) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % DEPLOYMENT_STEPS.length);
    }, 5200);
    return () => clearInterval(timer);
  }, [userLocked]);

  const active = DEPLOYMENT_STEPS[activeIdx];

  const handleSelect = (idx) => {
    setUserLocked(true);
    setActiveIdx(idx);
  };

  return (
    <section id="how-it-works" className="border-y border-slate-200/80 bg-white py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-blue-50/70 px-3.5 py-1 text-xs font-semibold text-[#2563EB]">
              <Layers size={14} />
              Rapid Enterprise Rollout
            </span>
            <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#060C1D] sm:text-4xl">
              Go live across your campus in 3 engineered stages.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-6 text-slate-500">
            Select any deployment stage to inspect how VisOra integrates into your existing campus
            infrastructure.
          </p>
        </div>

        {/* Interactive 2-Column Enterprise Architecture Stepper */}
        <div className="mt-12 grid items-stretch gap-8 lg:grid-cols-[0.95fr_1.05fr]">
          {/* LEFT: Interactive Step Selector Rail */}
          <div className="flex flex-col justify-between gap-3.5">
            {DEPLOYMENT_STEPS.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === activeIdx;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => handleSelect(idx)}
                  className={`group relative flex w-full items-start gap-4 overflow-hidden rounded-2xl border p-5 text-left transition-all duration-200 ${
                    isSelected
                      ? "border-[#2563EB]/45 bg-[#F4F7FC] shadow-visora-md"
                      : "border-slate-200/80 bg-white hover:border-blue-200 hover:bg-[#F4F7FC]/50"
                  }`}
                >
                  {/* Active Left Aura Indicator Bar */}
                  <span
                    className={`absolute inset-y-0 left-0 w-1 transition-all duration-300 ${
                      isSelected ? `bg-gradient-to-b ${item.accent}` : "bg-transparent"
                    }`}
                  />

                  <div
                    className={`mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-transform duration-300 ${
                      isSelected
                        ? `bg-gradient-to-br text-white shadow-md ${item.accent}`
                        : "border border-slate-200 bg-[#F4F7FC] text-slate-500 group-hover:text-[#2563EB]"
                    }`}
                  >
                    <Icon size={20} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-extrabold uppercase tracking-wider text-[#2563EB]">
                        Stage {item.step}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold ${item.pill}`}
                      >
                        {item.sla}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-display text-lg font-bold text-[#060C1D]">
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs leading-5 text-slate-600">
                      {isSelected ? item.description : item.shortDesc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* RIGHT: Large Rich Interactive Midnight Sapphire Visual Blueprint Stage */}
          <div className="visora-dark-hero flex flex-col justify-between overflow-hidden rounded-3xl border border-white/10 p-6 text-white shadow-2xl shadow-[#060C1D]/25 sm:p-7">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-2.5">
                <img src="/visora-logo.svg" alt="" className="h-6 w-6" />
                <div>
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                    STAGE {active.step} ARCHITECTURE BLUEPRINT
                  </p>
                  <p className="text-sm font-bold text-white">{active.title}</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-emerald-300">
                <Clock size={11} /> {active.sla}
              </span>
            </div>

            {/* Dynamic Visual Stage Body */}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={active.step}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="my-5 flex-1"
              >
                {/* STAGE 01 VISUAL: Real Modern Lecture Hall Photo + RTSP Stream Bridge */}
                {active.step === "01" && (
                  <div className="space-y-4">
                    <div className="relative aspect-[16/9] overflow-hidden rounded-2xl border border-cyan-400/30 bg-[#050A18]">
                      <img
                        src="/demo-faces/lecture-hall.jpg"
                        alt="Existing university lecture hall camera view"
                        className="h-full w-full object-cover brightness-[0.84]"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060C1D]/85 via-transparent to-[#060C1D]/40" />

                      {/* Ceiling Camera Sightline Tag */}
                      <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-[#060C1D]/85 px-2.5 py-1 font-mono text-[10px] font-bold text-cyan-200 backdrop-blur-md">
                        <Wifi size={12} className="animate-pulse text-emerald-400" />
                        RTSP://10.24.0.18:554/stream1 · CONNECTED
                      </div>

                      {/* Zero Hardware Callout */}
                      <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/15 bg-[#060C1D]/85 px-3.5 py-2 backdrop-blur-md">
                        <span className="text-xs font-bold text-white">
                          Existing Ceiling IP Cameras Active
                        </span>
                        <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                          ₹0 New Biometric Kiosks
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* STAGE 02 VISUAL: Live Multi-Stage Neural Verification Pipeline with Real Faces */}
                {active.step === "02" && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-3 gap-3">
                      {[
                        { img: "/demo-faces/student-1.jpg", name: "Ananya R.", tag: "99.4% · 74 BPM", ok: true },
                        { img: "/demo-faces/student-2.jpg", name: "Karthik V.", tag: "98.9% · 71 BPM", ok: true },
                        { img: "/demo-faces/spoof-phone.jpg", name: "Phone Replay", tag: "PAD VETO ✗", ok: false },
                      ].map((card, i) => (
                        <div
                          key={card.name}
                          className={`relative overflow-hidden rounded-2xl border bg-[#050A18] ${
                            card.ok ? "border-emerald-400/45" : "border-rose-500/60"
                          }`}
                        >
                          <img src={card.img} alt={card.name} className="h-32 w-full object-cover" />
                          <motion.div
                            animate={{ top: ["0%", "94%", "0%"] }}
                            transition={{ duration: 2.8, repeat: Infinity, delay: i * 0.4, ease: "easeInOut" }}
                            className={`pointer-events-none absolute inset-x-0 h-[2px] ${
                              card.ok
                                ? "bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.9)]"
                                : "bg-rose-400 shadow-[0_0_10px_rgba(251,113,133,0.9)]"
                            }`}
                          />
                          <div className="bg-[#060C1D]/90 px-2.5 py-2">
                            <p className="truncate text-[11px] font-bold text-white">{card.name}</p>
                            <p
                              className={`font-mono text-[9px] font-bold ${
                                card.ok ? "text-emerald-300" : "text-rose-300"
                              }`}
                            >
                              {card.tag}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 font-mono text-[11px]">
                      <span className="inline-flex items-center gap-1.5 text-cyan-300">
                        <HeartPulse size={14} className="animate-pulse text-emerald-400" />
                        ArcFace 512D → MiniFASNet + rPPG → 15m Dwell
                      </span>
                      <span className="font-bold text-emerald-300">1.18 ms avg</span>
                    </div>
                  </div>
                )}

                {/* STAGE 03 VISUAL: Pre-Ticked Portal + Live Signed Telegram Audit Card */}
                {active.step === "03" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                      <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                        Faculty Portal · Auto-Ticked
                      </p>
                      <div className="mt-3 space-y-2">
                        {[
                          { img: "/demo-faces/student-1.jpg", name: "Ananya Reddy", state: "Present" },
                          { img: "/demo-faces/student-2.jpg", name: "Karthik Varma", state: "Present" },
                          { img: "/demo-faces/student-3.jpg", name: "Divya Nair", state: "Late OK" },
                        ].map((row) => (
                          <div
                            key={row.name}
                            className="flex items-center justify-between rounded-xl border border-white/10 bg-[#050A18]/80 px-2.5 py-2"
                          >
                            <div className="flex items-center gap-2">
                              <img src={row.img} alt={row.name} className="h-7 w-7 rounded-lg object-cover" />
                              <span className="text-xs font-semibold text-white">{row.name}</span>
                            </div>
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-300">
                              <CheckCircle2 size={10} /> {row.state}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-col justify-between rounded-2xl border border-emerald-400/25 bg-[#050A18]/90 p-4">
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-emerald-300">
                            <Send size={11} /> Telegram Dispatch
                          </span>
                          <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-300">
                            COMMITTED
                          </span>
                        </div>
                        <p className="mt-3 font-display text-xl font-extrabold text-white">
                          58 / 60 Present
                        </p>
                        <p className="mt-1 font-mono text-[10px] text-slate-400">
                          CS-304 · Artificial Intelligence · Sec A
                        </p>
                      </div>

                      <div className="mt-4 space-y-1.5 border-t border-white/10 pt-3 font-mono text-[10px]">
                        <div className="flex justify-between">
                          <span className="text-slate-400">EOD Sync:</span>
                          <span className="text-cyan-300">23:59 Worker Active</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">SHA-256:</span>
                          <span className="text-emerald-300">8f4a...9c1d ✓</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>

            {/* Bottom Key Outcomes Checklist for Selected Stage */}
            <div className="grid gap-2 border-t border-white/10 pt-4 sm:grid-cols-3">
              {active.outcomes.map((point) => (
                <div key={point} className="flex items-start gap-1.5 text-[11px] text-slate-300">
                  <ShieldCheck size={13} className="mt-0.5 shrink-0 text-cyan-300" />
                  <span>{point}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default RolloutStepsSection;
