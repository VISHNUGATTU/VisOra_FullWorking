import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  Clock,
  Cpu,
  HeartPulse,
  Radar,
  ScanFace,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";

const SCENARIOS = [
  {
    id: "sweep",
    label: "Initial Sweep (+14m)",
    icon: ScanFace,
    badge: "Autonomous Capture Synced",
    badgeTone: "border-emerald-400/30 bg-emerald-500/15 text-emerald-300",
    dotTone: "bg-emerald-400",
    triggerLabel: "Stochastic Trigger: +14 min",
    actionPill: "Telegram Audit Card Sent",
    actionTone: "from-[#0891B2] to-[#10B981]",
    kpis: [
      { label: "Verified Attendance", value: "58", suffix: "/ 60 (96.7%)", accent: "text-[#060C1D]", box: "border-slate-200/80 bg-[#F4F7FC]" },
      { label: "Anti-Spoof Liveness", value: "100%", suffix: "rPPG + Thermal", accent: "text-emerald-700", box: "border-emerald-200/70 bg-emerald-50/60" },
      { label: "FAISS Vector Search", value: "1.18 ms", suffix: "6,000+ index", accent: "text-[#312E81]", box: "border-blue-200/70 bg-blue-50/60" },
    ],
    rows: [
      { roll: "23071A6201", name: "Ananya Reddy", method: "ArcFace 512D · rPPG 74 BPM · 36.6°C", time: "09:14 AM", status: "Verified Present" },
      { roll: "23071A6208", name: "Karthik Varma", method: "ArcFace 512D · rPPG 71 BPM · 36.4°C", time: "09:14 AM", status: "Verified Present" },
      { roll: "23071A6219", name: "Divya Nair", method: "ArcFace 512D · rPPG 76 BPM · 36.5°C", time: "09:14 AM", status: "Verified Present" },
      { roll: "23071A6227", name: "Rohan Mehta", method: "Not detected in lecture window", time: "—", status: "Absent" },
    ],
  },
  {
    id: "latecomer",
    label: "Latecomer Dwell (+26m)",
    icon: Clock,
    badge: "Doorway Reactivation Active",
    badgeTone: "border-cyan-400/30 bg-cyan-500/15 text-cyan-300",
    dotTone: "bg-cyan-400",
    triggerLabel: "Dwell Verification: ≥ 15 min",
    actionPill: "Roster Auto-Updated",
    actionTone: "from-[#2563EB] to-[#06B6D4]",
    kpis: [
      { label: "Verified Attendance", value: "59", suffix: "/ 60 (98.3%)", accent: "text-[#060C1D]", box: "border-slate-200/80 bg-[#F4F7FC]" },
      { label: "Latecomer Qualified", value: "18 min", suffix: "continuous dwell", accent: "text-[#0891B2]", box: "border-cyan-200/70 bg-cyan-50/60" },
      { label: "Optical Tracker", value: "ByteTrack", suffix: "Kalman + LK Flow", accent: "text-[#312E81]", box: "border-blue-200/70 bg-blue-50/60" },
    ],
    rows: [
      { roll: "23071A6219", name: "Divya Nair", method: "Doorway Reactivation · 18m Dwell Verified", time: "09:26 AM", status: "Late Accepted" },
      { roll: "23071A6201", name: "Ananya Reddy", method: "Continuous Kalman Track #04 · Active", time: "09:14 AM", status: "Verified Present" },
      { roll: "23071A6208", name: "Karthik Varma", method: "Continuous Kalman Track #11 · Active", time: "09:14 AM", status: "Verified Present" },
      { roll: "23071A6227", name: "Rohan Mehta", method: "Transient passerby (< 2m) ignored", time: "—", status: "Absent" },
    ],
  },
  {
    id: "spoof",
    label: "Spoof Blocked",
    icon: ShieldAlert,
    badge: "Dual-Layer PAD Veto",
    badgeTone: "border-rose-400/35 bg-rose-500/15 text-rose-300",
    dotTone: "bg-rose-400",
    triggerLabel: "MiniFASNet + rPPG Guard",
    actionPill: "Security Event Logged",
    actionTone: "from-[#312E81] to-[#2563EB]",
    kpis: [
      { label: "Proxy Attempts Blocked", value: "100%", suffix: "0 false accepts", accent: "text-rose-700", box: "border-rose-200/70 bg-rose-50/60" },
      { label: "Liveness Confidence", value: "0.994", suffix: "Dual-Scale ONNX", accent: "text-emerald-700", box: "border-emerald-200/70 bg-emerald-50/60" },
      { label: "Audit Trail", value: "SHA-256", suffix: "Immutable Log", accent: "text-[#312E81]", box: "border-blue-200/70 bg-blue-50/60" },
    ],
    rows: [
      { roll: "23071A6227", name: "Rohan Mehta", method: "Phone Replay Detected · Flat rPPG (0.3 dB)", time: "09:18 AM", status: "Spoof Blocked" },
      { roll: "23071A6201", name: "Ananya Reddy", method: "Genuine Capillary Pulse · 74 BPM", time: "09:14 AM", status: "Verified Present" },
      { roll: "23071A6208", name: "Karthik Varma", method: "Genuine Capillary Pulse · 71 BPM", time: "09:14 AM", status: "Verified Present" },
      { roll: "23071A6219", name: "Divya Nair", method: "Genuine Capillary Pulse · 76 BPM", time: "09:26 AM", status: "Late Accepted" },
    ],
  },
];

const PIPELINE_STEPS = [
  { icon: ScanFace, label: "SCRFD + SAHI 4K" },
  { icon: Cpu, label: "ArcFace 512D + FAISS" },
  { icon: HeartPulse, label: "MiniFASNet + rPPG" },
  { icon: CheckCircle2, label: "Auto-Tick Roster" },
];

const HeroTelemetryShowcase = () => {
  const [activeIdx, setActiveIdx] = useState(0);
  const [userLocked, setUserLocked] = useState(false);

  // Subtle auto-demo cycle until visitor interacts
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
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.65, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
      className="mx-auto mt-14 max-w-5xl"
    >
      {/* Subtle Kinetic Aura Outer Halo */}
      <div className="relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-2 rounded-[30px] bg-gradient-to-r from-[#312E81]/20 via-[#2563EB]/15 to-[#06B6D4]/20 blur-xl"
        />

        <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-[0_28px_70px_-24px_rgba(6,12,29,0.24)]">
          {/* Midnight Sapphire Browser Chrome Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#060C1D] px-5 py-3.5 text-white">
            <div className="flex items-center gap-2.5">
              <img src="/visora-logo.svg" alt="" className="h-5 w-5" />
              <span className="rounded-md border border-white/15 bg-white/[0.06] px-2.5 py-0.5 font-mono text-[11px] font-medium text-cyan-200">
                visora.cloud / faculty / neural-hud
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase transition-colors duration-300 ${scenario.badgeTone}`}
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

          {/* Interactive Scenario Switcher + Live Pipeline Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-[#F4F7FC] px-5 py-3">
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Simulate live classroom scenarios">
              {SCENARIOS.map((s, idx) => {
                const Icon = s.icon;
                const active = idx === activeIdx;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelect(idx)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                      active
                        ? "bg-[#060C1D] text-white shadow-sm"
                        : "border border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-[#2563EB]"
                    }`}
                  >
                    <Icon size={13} className={active ? "text-cyan-300" : "text-slate-400"} />
                    {s.label}
                  </button>
                );
              })}
            </div>

            <div className="hidden items-center gap-2 font-mono text-[10px] font-semibold text-slate-500 lg:flex">
              {PIPELINE_STEPS.map((step, i) => {
                const PIcon = step.icon;
                return (
                  <React.Fragment key={step.label}>
                    <span className="inline-flex items-center gap-1 text-slate-600">
                      <PIcon size={12} className="text-[#2563EB]" />
                      {step.label}
                    </span>
                    {i < PIPELINE_STEPS.length - 1 && <span className="text-slate-300">→</span>}
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          {/* Animated Product UI Body */}
          <div className="p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                  CS-304 · Artificial Intelligence &amp; Vision · Section A
                </p>
                <h2 className="mt-1 font-display text-lg font-bold text-[#060C1D] sm:text-xl">
                  Autonomous Lecture Roster — Real-Time Biometric Verification
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F4F7FC] px-3 py-1.5 font-mono text-xs font-semibold text-slate-700">
                  <Radar size={13} className="text-[#2563EB]" />
                  {scenario.triggerLabel}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r px-3 py-1.5 text-xs font-semibold text-white shadow-sm ${scenario.actionTone}`}
                >
                  <ShieldCheck size={13} />
                  {scenario.actionPill}
                </span>
              </div>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={scenario.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              >
                {/* KPI Row */}
                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  {scenario.kpis.map((kpi) => (
                    <div key={kpi.label} className={`rounded-2xl border p-4 ${kpi.box}`}>
                      <p className="text-xs font-semibold text-slate-500">{kpi.label}</p>
                      <p className={`mt-1 font-display text-2xl font-bold ${kpi.accent}`}>
                        {kpi.value}{" "}
                        <span className="text-xs font-medium text-slate-500">{kpi.suffix}</span>
                      </p>
                    </div>
                  ))}
                </div>

                {/* Live Roster Table */}
                <div className="mt-5 overflow-x-auto rounded-2xl border border-slate-200/90">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-[#F4F7FC] font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th scope="col" className="px-4 py-3">Roll No</th>
                        <th scope="col" className="px-4 py-3">Student</th>
                        <th scope="col" className="px-4 py-3">Verification Telemetry</th>
                        <th scope="col" className="px-4 py-3">Timestamp</th>
                        <th scope="col" className="px-4 py-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {scenario.rows.map((row) => (
                        <tr key={row.roll} className="transition-colors hover:bg-blue-50/40">
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-semibold text-slate-600">
                            {row.roll}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-semibold text-[#060C1D]">
                            {row.name}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">{row.method}</td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500">
                            {row.time}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                row.status === "Spoof Blocked"
                                  ? "border-rose-300 bg-rose-100 text-rose-800"
                                  : row.status === "Absent"
                                  ? "border-rose-200 bg-rose-50 text-rose-700"
                                  : row.status === "Late Accepted"
                                  ? "border-amber-200 bg-amber-50 text-amber-800"
                                  : "border-emerald-200 bg-emerald-50 text-emerald-700"
                              }`}
                            >
                              {row.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.div>
  );
};

export default HeroTelemetryShowcase;
