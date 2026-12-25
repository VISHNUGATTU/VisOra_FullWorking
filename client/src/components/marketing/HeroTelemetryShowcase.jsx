import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  Clock,
  Radar,
  ScanFace,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const SCENARIOS = [
  {
    id: "sweep",
    label: "Initial Sweep (+14m)",
    icon: ScanFace,
    badge: "Autonomous Capture Synced",
    badgeTone: "border-emerald-400/30 bg-emerald-500/15 text-emerald-300",
    dotTone: "bg-emerald-400",
    visualTitle: "SAHI 4K Multi-Face Sweep",
    visualStat: "58 / 60 Verified · 1.18 ms FAISS",
    visualSummary:
      "Randomized +14m offset eliminates premeditated attendance while matching full lecture rows simultaneously.",
    kpis: [
      { label: "Verified", value: "96.7%", sub: "58 / 60 seated", accent: "text-[#060C1D]" },
      { label: "Liveness", value: "100%", sub: "rPPG + Thermal", accent: "text-emerald-700" },
      { label: "Search", value: "1.18 ms", sub: "6,000+ index", accent: "text-[#2563EB]" },
    ],
    rows: [
      { roll: "23071A6201", name: "Ananya Reddy", photo: "/demo-faces/student-1.jpg", match: "99.4%", meta: "512D Match · 74 BPM · 36.6°C", time: "09:14 AM", status: "Verified Present" },
      { roll: "23071A6208", name: "Karthik Varma", photo: "/demo-faces/student-2.jpg", match: "98.9%", meta: "512D Match · 71 BPM · 36.4°C", time: "09:14 AM", status: "Verified Present" },
      { roll: "23071A6219", name: "Divya Nair", photo: "/demo-faces/student-3.jpg", match: "97.8%", meta: "512D Match · 76 BPM · 36.5°C", time: "09:14 AM", status: "Verified Present" },
      { roll: "23071A6227", name: "Rohan Mehta", photo: "/demo-faces/spoof-phone.jpg", match: "—", meta: "Not detected in lecture window", time: "—", status: "Absent" },
    ],
  },
  {
    id: "latecomer",
    label: "Latecomer Dwell (+26m)",
    icon: Clock,
    badge: "Doorway Reactivation Active",
    badgeTone: "border-cyan-400/30 bg-cyan-500/15 text-cyan-300",
    dotTone: "bg-cyan-400",
    visualTitle: "Doorway Entry + 15m Dwell Engine",
    visualStat: "18m Continuous Presence Verified",
    visualSummary:
      "Optical ByteTrack + Kalman filter confirms latecomers remain seated ≥15 min before crediting attendance.",
    kpis: [
      { label: "Updated Roster", value: "98.3%", sub: "59 / 60 verified", accent: "text-[#060C1D]" },
      { label: "Dwell Lock", value: "18 min", sub: "≥ 15m threshold", accent: "text-[#0891B2]" },
      { label: "Tracker", value: "Kalman", sub: "ByteTrack + LK", accent: "text-[#312E81]" },
    ],
    rows: [
      { roll: "23071A6219", name: "Divya Nair", photo: "/demo-faces/student-3.jpg", match: "97.8%", meta: "Doorway Trigger · 18m Dwell Confirmed", time: "09:26 AM", status: "Late Accepted" },
      { roll: "23071A6201", name: "Ananya Reddy", photo: "/demo-faces/student-1.jpg", match: "99.4%", meta: "Continuous Kalman Track #04", time: "09:14 AM", status: "Verified Present" },
      { roll: "23071A6208", name: "Karthik Varma", photo: "/demo-faces/student-2.jpg", match: "98.9%", meta: "Continuous Kalman Track #11", time: "09:14 AM", status: "Verified Present" },
      { roll: "23071A6227", name: "Rohan Mehta", photo: "/demo-faces/spoof-phone.jpg", match: "—", meta: "Transient passerby (< 2m) ignored", time: "—", status: "Absent" },
    ],
  },
  {
    id: "spoof",
    label: "Spoof Blocked",
    icon: ShieldAlert,
    badge: "Dual-Layer PAD Veto",
    badgeTone: "border-rose-400/35 bg-rose-500/15 text-rose-300",
    dotTone: "bg-rose-400",
    visualTitle: "MiniFASNet + rPPG Spoof Rejection",
    visualStat: "Phone Replay Vetoed · 0.3 dB SNR",
    visualSummary:
      "Dual-scale anti-spoofing ONNX + capillary blood-volume pulse rejects screen replays, photos, and masks.",
    kpis: [
      { label: "Spoofs Blocked", value: "100%", sub: "0 false accepts", accent: "text-rose-700" },
      { label: "PAD Score", value: "0.994", sub: "Dual-Scale ONNX", accent: "text-emerald-700" },
      { label: "Audit Proof", value: "SHA-256", sub: "Telegram logged", accent: "text-[#312E81]" },
    ],
    rows: [
      { roll: "23071A6227", name: "Rohan Mehta (Phone)", photo: "/demo-faces/spoof-phone.jpg", match: "12.4%", meta: "Phone Replay · Flat rPPG (0.3 dB)", time: "09:18 AM", status: "Spoof Blocked" },
      { roll: "23071A6201", name: "Ananya Reddy", photo: "/demo-faces/student-1.jpg", match: "99.4%", meta: "Genuine Capillary Pulse · 74 BPM", time: "09:14 AM", status: "Verified Present" },
      { roll: "23071A6208", name: "Karthik Varma", photo: "/demo-faces/student-2.jpg", match: "98.9%", meta: "Genuine Capillary Pulse · 71 BPM", time: "09:14 AM", status: "Verified Present" },
      { roll: "23071A6219", name: "Divya Nair", photo: "/demo-faces/student-3.jpg", match: "97.8%", meta: "Genuine Capillary Pulse · 76 BPM", time: "09:26 AM", status: "Late Accepted" },
    ],
  },
];

const HeroTelemetryShowcase = () => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [userLocked, setUserLocked] = useState(false);

  useEffect(() => {
    if (userLocked) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % SCENARIOS.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [userLocked]);

  const scenario = SCENARIOS[activeIdx];

  const handleSelect = (idx) => {
    setUserLocked(true);
    setActiveIdx(idx);
  };

  return (
    <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_24px_64px_-22px_rgba(6,12,29,0.18)]">
      {/* Top Dark Chrome Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#060C1D] px-5 py-3.5 text-white">
        <div className="flex items-center gap-2.5">
          <img src="/visora-logo.svg" alt="" className="h-5 w-5" />
          <span className="font-mono text-xs font-semibold text-cyan-200">
            VisOra Autonomous Verification Console
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase ${scenario.badgeTone}`}
          >
            <span className={`h-1.5 w-1.5 animate-pulse rounded-full ${scenario.dotTone}`} />
            {scenario.badge}
          </span>
          <Link
            to="/portal?role=faculty"
            className="text-xs font-semibold text-cyan-300 transition hover:text-cyan-200 hover:underline"
          >
            Open Live App →
          </Link>
        </div>
      </div>

      {/* Interactive Scenario Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-[#F4F7FC] px-5 py-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Simulate classroom scenarios">
          {SCENARIOS.map((s, idx) => {
            const Icon = s.icon;
            const active = idx === activeIdx;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => handleSelect(idx)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all ${
                  active
                    ? "bg-gradient-to-r from-[#312E81] via-[#2563EB] to-[#0891B2] text-white shadow-md shadow-blue-900/20"
                    : "border border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-[#2563EB]"
                }`}
              >
                <Icon size={14} />
                {s.label}
              </button>
            );
          })}
        </div>

        <span className="hidden items-center gap-1.5 font-mono text-[11px] font-semibold text-slate-500 md:inline-flex">
          <Sparkles size={13} className="text-[#06B6D4]" />
          Click any scenario to inspect real-time verification
        </span>
      </div>

      {/* Compact 2-Column Executive Split Console */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={scenario.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[0.88fr_1.12fr] lg:items-stretch"
        >
          {/* LEFT: Live Dark Visual Scenario Stage with Real Portraits */}
          <div className="visora-dark-hero flex flex-col justify-between rounded-2xl border border-white/10 p-5 text-white">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/25 bg-cyan-400/10 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-cyan-300">
                <Radar size={11} />
                Live Optical Scenario
              </span>
              <h3 className="mt-3 font-display text-lg font-bold text-white">
                {scenario.visualTitle}
              </h3>
              <p className="mt-1.5 text-xs leading-5 text-slate-300">{scenario.visualSummary}</p>
            </div>

            {/* Scenario-Specific Real-Face Visual */}
            <div className="my-5 rounded-2xl border border-white/10 bg-[#050A18]/90 p-3.5">
              {scenario.id === "sweep" && (
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { img: "/demo-faces/student-1.jpg", pct: "99.4%", label: "Row A" },
                    { img: "/demo-faces/student-2.jpg", pct: "98.9%", label: "Row B" },
                    { img: "/demo-faces/student-3.jpg", pct: "97.8%", label: "Row C" },
                  ].map((tile, i) => (
                    <div
                      key={tile.label}
                      className="relative overflow-hidden rounded-xl border border-emerald-400/40 bg-[#060C1D]"
                    >
                      <img src={tile.img} alt={tile.label} className="h-24 w-full object-cover" />
                      <motion.div
                        animate={{ top: ["0%", "95%", "0%"] }}
                        transition={{ duration: 2.6, repeat: Infinity, delay: i * 0.45, ease: "easeInOut" }}
                        className="pointer-events-none absolute inset-x-0 h-[2px] bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.9)]"
                      />
                      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-[#060C1D]/85 px-2 py-1 font-mono text-[9px] font-bold">
                        <span className="text-slate-300">{tile.label}</span>
                        <span className="text-emerald-300">{tile.pct}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {scenario.id === "latecomer" && (
                <div className="flex items-center gap-3.5">
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-cyan-400/55">
                    <img src="/demo-faces/student-3.jpg" alt="Divya Nair" className="h-full w-full object-cover" />
                    <span className="absolute bottom-1 right-1 rounded bg-[#060C1D]/85 px-1 font-mono text-[9px] font-bold text-cyan-300">
                      97.8%
                    </span>
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-[11px] font-bold text-cyan-300">
                        Track #19 · Divya Nair
                      </span>
                      <span className="rounded-full bg-cyan-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-200">
                        18m / 15m
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                      <motion.div
                        initial={{ width: "18%" }}
                        animate={{ width: "86%" }}
                        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
                        className="h-full rounded-full bg-gradient-to-r from-[#2563EB] via-[#06B6D4] to-[#10B981]"
                      />
                    </div>
                    <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                      <span>09:26 Doorway Entry</span>
                      <span className="text-emerald-300">Dwell Qualified ✓</span>
                    </div>
                  </div>
                </div>
              )}

              {scenario.id === "spoof" && (
                <div className="flex items-center gap-3.5">
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 border-rose-500/80">
                    <img src="/demo-faces/spoof-phone.jpg" alt="Spoof replay attempt" className="h-full w-full object-cover" />
                    <span className="absolute inset-x-0 bottom-0 bg-rose-600/90 py-0.5 text-center font-mono text-[8px] font-extrabold text-white">
                      BLOCKED
                    </span>
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-rose-300">
                        <ShieldAlert size={13} /> Screen Replay Veto
                      </span>
                      <span className="rounded-full bg-rose-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-300">
                        PAD 12.4%
                      </span>
                    </div>
                    <svg viewBox="0 0 180 18" className="h-4 w-full" fill="none">
                      <path d="M 0 9 L 180 9" stroke="#FB7185" strokeWidth="1.8" strokeDasharray="4 4" />
                    </svg>
                    <div className="flex items-center justify-between font-mono text-[10px] text-rose-200/90">
                      <span>rPPG SNR: 0.3 dB</span>
                      <span>No Capillary Pulse</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-white/10 pt-3 font-mono text-[11px]">
              <span className="text-cyan-300">{scenario.visualStat}</span>
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <ShieldCheck size={13} /> Encrypted
              </span>
            </div>
          </div>

          {/* RIGHT: Compact Business KPIs + Live Roster Feed with Real Avatars */}
          <div className="flex flex-col justify-between gap-4">
            <div className="grid grid-cols-3 gap-3">
              {scenario.kpis.map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-2xl border border-slate-200/80 bg-[#F4F7FC] p-3.5"
                >
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    {kpi.label}
                  </p>
                  <p className={`mt-1 font-display text-xl font-extrabold sm:text-2xl ${kpi.accent}`}>
                    {kpi.value}
                  </p>
                  <p className="text-[11px] font-medium text-slate-500">{kpi.sub}</p>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              {scenario.rows.map((row) => (
                <div
                  key={row.roll}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-sm transition hover:border-blue-200 hover:bg-[#F4F7FC]/60"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={row.photo}
                      alt={row.name}
                      className={`h-9 w-9 shrink-0 rounded-xl object-cover ring-2 ${
                        row.status === "Spoof Blocked"
                          ? "ring-rose-300"
                          : row.status === "Absent"
                          ? "opacity-50 grayscale ring-slate-200"
                          : "ring-emerald-200"
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold text-[#2563EB]">
                          {row.roll}
                        </span>
                        <span className="truncate text-sm font-bold text-[#060C1D]">
                          {row.name}
                        </span>
                        {row.match !== "—" && (
                          <span
                            className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                              row.status === "Spoof Blocked"
                                ? "bg-rose-50 text-rose-700"
                                : "bg-blue-50 text-[#2563EB]"
                            }`}
                          >
                            {row.match}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500">{row.meta}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="hidden font-mono text-[11px] text-slate-400 sm:inline">
                      {row.time}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                        row.status === "Spoof Blocked"
                          ? "border-rose-300 bg-rose-100 text-rose-800"
                          : row.status === "Absent"
                          ? "border-rose-200 bg-rose-50 text-rose-700"
                          : row.status === "Late Accepted"
                          ? "border-amber-200 bg-amber-50 text-amber-800"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {row.status === "Verified Present" && <CheckCircle2 size={11} />}
                      {row.status === "Spoof Blocked" && <ShieldAlert size={11} />}
                      {row.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

export default HeroTelemetryShowcase;
