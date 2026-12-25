import React from "react";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Clock,
  Cpu,
  HeartPulse,
  Send,
  ShieldCheck,
} from "lucide-react";

const STEPS = [
  {
    step: "01",
    sla: "Day 1 · 30 Min Setup",
    icon: Camera,
    gradient: "from-[#312E81] to-[#2563EB]",
    title: "Connect Existing Cameras & Timetables",
    description:
      "Plug VisOra into standard 1080p/4K IP cameras and your institutional schedule—zero proprietary kiosks, fingerprint pads, or hardware capex.",
    visual: "connect",
  },
  {
    step: "02",
    sla: "Autonomous · < 1.5 ms",
    icon: Cpu,
    gradient: "from-[#2563EB] to-[#06B6D4]",
    title: "AI Verifies Silently in the Background",
    description:
      "At randomized offsets into each lecture, VisOra runs 512D ArcFace matching, capillary rPPG liveness, and 15-minute dwell verification.",
    visual: "verify",
  },
  {
    step: "03",
    sla: "Real-Time + 23:59 EOD",
    icon: CheckCircle2,
    gradient: "from-[#0891B2] to-[#10B981]",
    title: "Instant Roster Sync & Executive Audit",
    description:
      "Faculty get pre-ticked rosters with one-click override, unfinalized sessions auto-commit at 23:59, and SHA-256 cards dispatch to Telegram.",
    visual: "sync",
  },
];

const RolloutStepsSection = () => {
  return (
    <section id="how-it-works" className="border-y border-slate-200/80 bg-white py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: "some" }}
          transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col justify-between gap-4 md:flex-row md:items-end"
        >
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-blue-50/70 px-3.5 py-1 text-xs font-semibold text-[#2563EB]">
              <Clock size={14} />
              Rapid Enterprise Rollout
            </span>
            <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#060C1D] sm:text-4xl">
              Go live across your campus in 3 simple steps.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-6 text-slate-500">
            Zero civil work, zero hardware terminals—deploy over Cloud SaaS, Hybrid Edge, or
            On-Premise Docker.
          </p>
        </motion.div>

        {/* Clean 3-Card Grid with Crisp Inter-Card Directional Flow (Zero line-through overlap!) */}
        <div className="mt-12 grid items-stretch gap-6 lg:grid-cols-3">
          {STEPS.map((item, idx) => {
            const StepIcon = item.icon;
            return (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: "some" }}
                transition={{ duration: 0.38, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
                className="relative flex flex-col"
              >
                {/* Clean Floating Arrow Pill Between Cards on Desktop */}
                {idx < STEPS.length - 1 && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-5 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-blue-200 bg-white text-[#2563EB] shadow-md lg:flex"
                  >
                    <ArrowRight size={15} />
                  </div>
                )}

                <div className="visora-card group flex h-full flex-col justify-between overflow-hidden bg-white p-6 hover:-translate-y-1 hover:border-blue-300/80 hover:shadow-visora-md">
                  <div>
                    {/* Top Row: Step Icon + Clean SLA Badge */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div
                          className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-md transition-transform duration-300 group-hover:scale-105 ${item.gradient}`}
                        >
                          <StepIcon size={20} />
                        </div>
                        <span className="font-mono text-xs font-extrabold tracking-widest text-slate-400">
                          STEP {item.step}
                        </span>
                      </div>
                      <span className="rounded-full border border-slate-200 bg-[#F4F7FC] px-2.5 py-1 font-mono text-[10px] font-bold text-slate-600">
                        {item.sla}
                      </span>
                    </div>

                    {/* Bespoke Animated Workflow Visual */}
                    <div className="mt-5 rounded-2xl border border-slate-200/80 bg-[#060C1D] p-4 text-white">
                      {item.visual === "connect" && (
                        <div className="flex items-center justify-between gap-2">
                          <div className="rounded-xl border border-white/10 bg-white/[0.06] px-2.5 py-2 text-center">
                            <p className="font-mono text-[9px] font-bold text-cyan-300">RTSP 4K</p>
                            <p className="text-[10px] text-slate-300">CCTV Feed</p>
                          </div>
                          <div className="relative flex-1 px-1">
                            <div className="h-[2px] w-full bg-white/15" />
                            <motion.span
                              animate={{ left: ["0%", "88%", "0%"] }}
                              transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
                              className="absolute -top-[3px] h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.9)]"
                            />
                          </div>
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/35 bg-white/[0.07] p-1.5">
                            <img src="/visora-logo.svg" alt="" className="h-full w-full" />
                          </div>
                          <div className="relative flex-1 px-1">
                            <div className="h-[2px] w-full bg-white/15" />
                            <motion.span
                              animate={{ left: ["0%", "88%", "0%"] }}
                              transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
                              className="absolute -top-[3px] h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)]"
                            />
                          </div>
                          <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-2 text-center">
                            <p className="font-mono text-[9px] font-bold text-emerald-300">₹0 HW</p>
                            <p className="text-[10px] text-emerald-200">Zero Kiosk</p>
                          </div>
                        </div>
                      )}

                      {item.visual === "verify" && (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between font-mono text-[10px]">
                            <span className="inline-flex items-center gap-1.5 text-cyan-300">
                              <HeartPulse size={12} className="animate-pulse text-emerald-400" />
                              512D + rPPG + Dwell
                            </span>
                            <span className="text-emerald-300">99.4% CONF</span>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5">
                            {["ArcFace ✓", "rPPG ✓", "15m Dwell ✓"].map((tag, i) => (
                              <motion.div
                                key={tag}
                                animate={{ opacity: [0.65, 1, 0.65] }}
                                transition={{ duration: 2.2, repeat: Infinity, delay: i * 0.45 }}
                                className="rounded-lg border border-cyan-400/25 bg-cyan-400/10 py-1.5 text-center font-mono text-[9px] font-bold text-cyan-200"
                              >
                                {tag}
                              </motion.div>
                            ))}
                          </div>
                        </div>
                      )}

                      {item.visual === "sync" && (
                        <div className="flex items-center justify-between gap-3">
                          <div>
                            <p className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-emerald-300">
                              <ShieldCheck size={12} /> SHA-256 Audit Card
                            </p>
                            <p className="mt-0.5 text-[11px] font-semibold text-white">
                              58/60 Present · Auto-Committed
                            </p>
                          </div>
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-gradient-to-r from-[#0891B2] to-[#10B981] px-2.5 py-1.5 font-mono text-[10px] font-bold text-white">
                            <Send size={11} /> Dispatched
                          </span>
                        </div>
                      )}
                    </div>

                    <h3 className="mt-5 font-display text-lg font-bold text-[#060C1D]">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{item.description}</p>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default RolloutStepsSection;
