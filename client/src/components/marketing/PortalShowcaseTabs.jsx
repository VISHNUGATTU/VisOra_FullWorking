import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  BriefcaseBusiness,
  Camera,
  CheckSquare,
  Clock,
  GraduationCap,
  KeyRound,
  Send,
  ShieldCheck,
  BarChart3,
  Users,
} from "lucide-react";

const PORTAL_TABS = [
  {
    id: "faculty",
    label: "Faculty Live HUD",
    roleParam: "faculty",
    badge: "Claims 1e, 10f · Auto-Ticking & Override",
    icon: BriefcaseBusiness,
    accentClass: "text-[#0891B2]",
    pillClass: "border-cyan-200 bg-cyan-50 text-[#0F4C81]",
    ctaClass:
      "bg-gradient-to-r from-[#0F4C81] via-[#0891B2] to-[#10B981] text-white shadow-md shadow-cyan-900/20 hover:brightness-110",
    title: "Zero roll-call friction with instant biometric verification.",
    description:
      "Faculty open the attendance workspace to find verified students pre-ticked automatically from the deferred in-memory session buffer—with live rPPG liveness telemetry and full manual override before finalization.",
    highlights: [
      {
        icon: Camera,
        title: "Neural Attendance Scanner HUD",
        detail: "Live SCRFD + ArcFace 512D scanner with real-time bounding-box tracking.",
      },
      {
        icon: CheckSquare,
        title: "Autonomous Binary Checkboxes",
        detail: "Verified students auto-tick as Present with AI Verified badges and manual override.",
      },
      {
        icon: Send,
        title: "Instant Telegram Audit Cards",
        detail: "Automated dispatch with absent roll numbers and SHA-256 verification signatures.",
      },
    ],
    previewHeader: "CS-304 · Neural Systems · Section A",
    previewRows: [
      { roll: "23071A6201", name: "A. Karthik", status: "AI Verified", liveness: "rPPG 72 BPM", dwell: "48m", present: true },
      { roll: "23071A6208", name: "S. Divya", status: "Late Accepted", liveness: "rPPG 78 BPM", dwell: "19m", present: true },
      { roll: "23071A6214", name: "R. Pranav", status: "Absent", liveness: "—", dwell: "0m", present: false },
    ],
  },
  {
    id: "admin",
    label: "Admin Command Center",
    roleParam: "admin",
    badge: "Dual-Key Security · Institution-Wide Control",
    icon: ShieldCheck,
    accentClass: "text-[#4F46E5]",
    pillClass: "border-indigo-200 bg-indigo-50 text-[#312E81]",
    ctaClass:
      "bg-gradient-to-r from-[#312E81] via-[#4F46E5] to-[#2563EB] text-white shadow-md shadow-indigo-900/20 hover:brightness-110",
    title: "Centralized governance across departments, cohorts, and audit logs.",
    description:
      "Institutional administrators manage student & faculty directories, inspect system-wide attendance analytics, dispatch faculty alerts, and execute dual-key protected academic batch promotions.",
    highlights: [
      {
        icon: KeyRound,
        title: "Dual-Key Authentication",
        detail: "Primary and secondary security keys protect sensitive administrative operations.",
      },
      {
        icon: Users,
        title: "Batch & Roster Lifecycle",
        detail: "Bulk student/faculty onboarding, year promotion workflows, and FAISS enrollment.",
      },
      {
        icon: Activity,
        title: "23:59 EOD Auto-Commit Telemetry",
        detail: "Monitor unfinalized lectures, override logs, and cryptographic audit trails.",
      },
    ],
    previewHeader: "Institutional Governance · Live Overview",
    previewRows: [
      { roll: "ENG-DEPT", name: "142 Active Sessions", status: "98.2% Synced", liveness: "FAISS 1.1 ms", dwell: "EOD Active", present: true },
      { roll: "AI-DS", name: "48 Classrooms Online", status: "0 Spoof Alerts", liveness: "rPPG Nominal", dwell: "Verified", present: true },
      { roll: "PROMOTE", name: "Batch Promotion Guard", status: "Dual-Key Ready", liveness: "KEY 01 + 02", dwell: "Protected", present: true },
    ],
  },
  {
    id: "student",
    label: "Student Portal",
    roleParam: "student",
    badge: "Real-Time Transparency · Verified Logs",
    icon: GraduationCap,
    accentClass: "text-[#2563EB]",
    pillClass: "border-blue-200 bg-blue-50 text-[#1D4ED8]",
    ctaClass:
      "bg-gradient-to-r from-[#312E81] via-[#2563EB] to-[#0891B2] text-white shadow-md shadow-blue-900/20 hover:brightness-110",
    title: "Transparent presence records and live schedule visibility.",
    description:
      "Students view subject-wise attendance telemetry, inspect verified class schedules, audit absence histories, and receive notifications backed by tamper-evident institutional records.",
    highlights: [
      {
        icon: Clock,
        title: "Dwell-Time & Session Logs",
        detail: "Clear visibility into arrival qualification, late acceptance, and lecture history.",
      },
      {
        icon: BarChart3,
        title: "Subject Threshold Analytics",
        detail: "Instant breakdown of present/absent ratios across every enrolled course.",
      },
      {
        icon: ShieldCheck,
        title: "Tamper-Evident Records",
        detail: "Backed by SHA-256 verification cards and immutable institutional audit logs.",
      },
    ],
    previewHeader: "Student Telemetry · Semester IV",
    previewRows: [
      { roll: "CS-304", name: "Computer Vision & AI", status: "94.1% Present", liveness: "16 / 17 Classes", dwell: "On Track", present: true },
      { roll: "CS-308", name: "Distributed Systems", status: "90.0% Present", liveness: "18 / 20 Classes", dwell: "On Track", present: true },
      { roll: "CS-312", name: "Database Internals", status: "85.7% Present", liveness: "12 / 14 Classes", dwell: "Verified", present: true },
    ],
  },
];

const PortalShowcaseTabs = () => {
  const [activeId, setActiveId] = useState("faculty");
  const tabRefs = useRef([]);

  const handleKeyDown = (e, idx) => {
    let nextIdx = null;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % PORTAL_TABS.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + PORTAL_TABS.length) % PORTAL_TABS.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = PORTAL_TABS.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      setActiveId(PORTAL_TABS[nextIdx].id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-visora-md sm:p-8">
      {/* Accessible Tablist */}
      <div
        role="tablist"
        aria-label="VisOra Role Portals"
        className="no-scrollbar flex gap-2 overflow-x-auto border-b border-slate-200/80 pb-1"
      >
        {PORTAL_TABS.map((tab, idx) => {
          const Icon = tab.icon;
          const isSelected = activeId === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[idx] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setActiveId(tab.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`visora-tab relative flex shrink-0 items-center gap-2.5 px-4 py-3 text-sm font-bold transition-colors ${
                isSelected ? "text-[#060C1D]" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Icon size={17} className={isSelected ? tab.accentClass : "text-slate-400"} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div className="mt-7">
        {PORTAL_TABS.map((tab) => {
          const isSelected = activeId === tab.id;
          return (
            <div
              key={tab.id}
              role="tabpanel"
              aria-labelledby={`tab-${tab.id}`}
              hidden={!isSelected}
              tabIndex={isSelected ? 0 : undefined}
            >
              <div className="grid items-center gap-8 lg:grid-cols-[1.05fr_0.95fr]">
                <div>
                  <span
                    className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${tab.pillClass}`}
                  >
                    {tab.badge}
                  </span>

                  <h3 className="mt-4 font-display text-2xl font-bold tracking-tight text-[#060C1D] sm:text-3xl">
                    {tab.title}
                  </h3>

                  <p className="mt-3 text-sm leading-7 text-slate-600">{tab.description}</p>

                  <ul className="mt-6 space-y-3">
                    {tab.highlights.map((item) => {
                      const HIcon = item.icon;
                      return (
                        <li
                          key={item.title}
                          className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-[#F4F7FC] p-3.5 transition hover:border-blue-200"
                        >
                          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-white text-[#2563EB] shadow-sm">
                            <HIcon size={16} />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-[#060C1D]">{item.title}</p>
                            <p className="mt-0.5 text-xs leading-5 text-slate-600">{item.detail}</p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="mt-6">
                    <Link
                      to={`/portal?role=${tab.roleParam}`}
                      className={`inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition ${tab.ctaClass}`}
                    >
                      Open {tab.label.split(" ")[0]} Sign-In
                      <ArrowRight size={16} />
                    </Link>
                  </div>
                </div>

                {/* Midnight Sapphire Live HUD Snapshot */}
                <div className="visora-dark-hero rounded-2xl border border-white/10 p-5 text-white shadow-xl shadow-[#060C1D]/25">
                  <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="relative flex h-2.5 w-2.5">
                        <span className="visora-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
                        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-200">
                        {tab.previewHeader}
                      </span>
                    </div>
                    <span className="rounded-md border border-cyan-400/30 bg-cyan-400/10 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-300">
                      LIVE TELEMETRY
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {tab.previewRows.map((row) => (
                      <div
                        key={row.roll}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 backdrop-blur-sm transition hover:border-cyan-400/30 hover:bg-white/[0.07]"
                      >
                        <div>
                          <p className="font-mono text-[11px] font-medium text-cyan-300/80">{row.roll}</p>
                          <p className="text-sm font-semibold text-white">{row.name}</p>
                        </div>
                        <div className="text-right">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                              row.present
                                ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
                                : "border-rose-400/30 bg-rose-500/15 text-rose-300"
                            }`}
                          >
                            {row.status}
                          </span>
                          <p className="mt-1 font-mono text-[10px] text-slate-400">
                            {row.liveness} · {row.dwell}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default PortalShowcaseTabs;
