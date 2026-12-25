import React, { useEffect, useState } from "react";
import {
  Book,
  AlertCircle,
  CheckCircle,
  ShieldCheck,
  Calculator,
} from "lucide-react";
import axios from "axios";
import { toast } from "react-hot-toast";
import { KineticIrisCenterpiece } from "../../components/common/VisOraBrand";

const StudentDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [simSubject, setSimSubject] = useState("OVERALL");
  const [targetGoal, setTargetGoal] = useState(75);
  const [simulateMisses, setSimulateMisses] = useState(0);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const { data } = await axios.get("/api/student/dashboard", { withCredentials: true });
        if (data.success) setData(data);
      } catch {
        toast.error("Failed to load dashboard");
      } finally {
        setLoading(false);
      }
    };
    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[65vh] flex-col items-center justify-center gap-4">
        <KineticIrisCenterpiece accent="cobalt" size="sm" />
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-slate-500">
          Loading Subject Telemetry...
        </p>
      </div>
    );
  }

  const { profile, overall, subjects } = data;

  const getStatusConfig = (percentage) => {
    if (percentage >= 75)
      return {
        bar: "bg-gradient-to-r from-[#0891B2] to-[#10B981]",
        badgeBg: "border-emerald-200 bg-emerald-50",
        badgeText: "text-emerald-700",
        label: "Safe",
      };
    if (percentage >= 50)
      return {
        bar: "bg-amber-500",
        badgeBg: "border-amber-200 bg-amber-50",
        badgeText: "text-amber-700",
        label: "Warning",
      };
    return {
      bar: "bg-rose-500",
      badgeBg: "border-rose-200 bg-rose-50",
      badgeText: "text-rose-700",
      label: "Critical",
    };
  };

  const activeSubjectData =
    simSubject === "OVERALL"
      ? {
          name: "Overall Attendance",
          totalClasses: overall.totalClasses || 0,
          presentClasses: overall.presentClasses || 0,
          percentage: overall.percentage || 0,
        }
      : subjects.find((s) => s.subject === simSubject) || {
          name: simSubject,
          totalClasses: 0,
          presentClasses: 0,
          percentage: 0,
        };

  const currentPresent = activeSubjectData.presentClasses;
  const currentTotal = activeSubjectData.totalClasses;
  const currentPct = currentTotal > 0 ? (currentPresent / currentTotal) * 100 : 100;

  let classesNeeded = 0;
  if (currentPct < targetGoal) {
    const targetRatio = targetGoal / 100;
    classesNeeded = Math.ceil((targetRatio * currentTotal - currentPresent) / (1 - targetRatio));
    if (classesNeeded < 0) classesNeeded = 0;
  }

  let safeToMiss = 0;
  if (currentPct >= targetGoal && currentTotal > 0) {
    const targetRatio = targetGoal / 100;
    safeToMiss = Math.floor(currentPresent / targetRatio - currentTotal);
    if (safeToMiss < 0) safeToMiss = 0;
  }

  const projectedTotal = currentTotal + Number(simulateMisses);
  const projectedPct = projectedTotal > 0 ? (currentPresent / projectedTotal) * 100 : 100;

  return (
    <div className="mx-auto max-w-7xl space-y-6 animate-fade-in-up pb-12">
      {/* 1. MIDNIGHT SAPPHIRE PROFILE & OVERALL HERO */}
      <div className="visora-dark-hero relative flex flex-col items-start justify-between gap-8 overflow-hidden rounded-3xl border border-white/10 p-6 text-white shadow-xl shadow-[#060C1D]/20 md:flex-row md:items-center md:p-8">
        <div className="relative z-10 flex items-center gap-5">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-400/25 bg-gradient-to-br from-[#312E81] via-[#2563EB] to-[#06B6D4] font-display text-2xl font-extrabold text-white shadow-lg md:h-20 md:w-20 md:text-3xl">
            {profile.name[0]}
          </div>
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight md:text-3xl">
              {profile.name}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-300">
              <span className="font-mono text-cyan-300">{profile.rollno}</span>
              <span className="h-1 w-1 rounded-full bg-white/25" />
              <span>{profile.branch}</span>
              <span className="h-1 w-1 rounded-full bg-white/25" />
              <span>Year {profile.year}</span>
              {profile.biometricEnrolled && (
                <>
                  <span className="h-1 w-1 rounded-full bg-white/25" />
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                    <ShieldCheck size={12} /> 512D Neural ID
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="relative z-10 w-full min-w-[240px] rounded-2xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur-md md:w-auto md:text-center">
          <p className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
            Overall Attendance
          </p>
          <div className="mb-3 flex items-baseline gap-2 md:justify-center">
            <h2 className="font-display text-4xl font-extrabold text-white">
              {overall.percentage.toFixed(1)}%
            </h2>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#2563EB] via-[#06B6D4] to-[#10B981] transition-all duration-1000 ease-out"
              style={{ width: `${Math.min(100, overall.percentage)}%` }}
            />
          </div>
        </div>
      </div>

      {/* 2. TARGET SIMULATOR & WHAT-IF PLANNER */}
      <div className="visora-card space-y-6 p-6 md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-2.5 text-[#2563EB]">
              <Calculator size={21} />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-[#060C1D]">
                Attendance Target Simulator
              </h2>
              <p className="text-xs text-slate-500">
                Calculate safe margins to miss or consecutive sessions needed to reach your goal.
              </p>
            </div>
          </div>

          <select
            value={simSubject}
            onChange={(e) => {
              setSimSubject(e.target.value);
              setSimulateMisses(0);
            }}
            className="rounded-xl border border-slate-200 bg-[#F4F7FC] px-3.5 py-2 text-xs font-bold text-[#060C1D] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#2563EB]/12"
          >
            <option value="OVERALL">Overall Aggregate</option>
            {subjects.map((s, idx) => (
              <option key={idx} value={s.subject}>
                {s.subject}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-5 pt-1 lg:grid-cols-3">
          <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-[#F4F7FC] p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Target Threshold
              </span>
              <span className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono text-xs font-bold text-[#2563EB]">
                {targetGoal}%
              </span>
            </div>

            <div className="flex items-center gap-2">
              {[75, 80, 85, 90].map((goal) => (
                <button
                  key={goal}
                  type="button"
                  onClick={() => setTargetGoal(goal)}
                  className={`flex-1 rounded-xl py-1.5 font-mono text-xs font-bold transition-all ${
                    targetGoal === goal
                      ? "bg-gradient-to-r from-[#312E81] via-[#2563EB] to-[#0891B2] text-white shadow-sm"
                      : "border border-slate-200 bg-white text-slate-600 hover:border-blue-200"
                  }`}
                >
                  {goal}%
                </button>
              ))}
            </div>

            <input
              type="range"
              min="60"
              max="95"
              step="1"
              value={targetGoal}
              onChange={(e) => setTargetGoal(Number(e.target.value))}
              className="w-full accent-[#2563EB]"
            />
            <p className="text-[11px] text-slate-500">
              Institutional examination cutoff requirement is 75%.
            </p>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-blue-200/70 bg-gradient-to-br from-blue-50/70 via-cyan-50/40 to-white p-5">
            <div>
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                Goal Analysis
              </span>
              <p className="mt-1 text-xs text-slate-600">
                Currently at <strong className="text-[#060C1D]">{currentPct.toFixed(1)}%</strong> (
                {currentPresent}/{currentTotal} classes).
              </p>
            </div>

            <div className="my-4">
              {currentPct < targetGoal ? (
                <div className="space-y-1">
                  <p className="font-display text-3xl font-extrabold text-rose-600">
                    +{classesNeeded} Classes
                  </p>
                  <p className="text-xs font-medium text-rose-700">
                    Attend the next {classesNeeded} consecutive sessions without missing to reach{" "}
                    {targetGoal}%.
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="font-display text-3xl font-extrabold text-emerald-600">
                    {safeToMiss} Classes
                  </p>
                  <p className="text-xs font-medium text-emerald-700">
                    Safe buffer: You can miss up to {safeToMiss} session
                    {safeToMiss === 1 ? "" : "s"} and stay above {targetGoal}%.
                  </p>
                </div>
              )}
            </div>

            <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#0891B2]">
              Target benchmark: {targetGoal}% cutoff
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-[#F4F7FC] p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
                What-If Planner
              </span>
              <span className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-0.5 font-mono text-xs font-bold text-rose-600">
                Miss next {simulateMisses}
              </span>
            </div>

            <input
              type="range"
              min="0"
              max="10"
              step="1"
              value={simulateMisses}
              onChange={(e) => setSimulateMisses(Number(e.target.value))}
              className="w-full accent-rose-500"
            />

            <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white p-3">
              <span className="text-xs font-semibold text-slate-500">Projected %:</span>
              <span
                className={`font-display text-xl font-extrabold ${
                  projectedPct >= 75 ? "text-emerald-600" : "text-rose-600"
                }`}
              >
                {projectedPct.toFixed(1)}%
              </span>
            </div>

            <p className="text-[11px] text-slate-500">
              {projectedPct >= 75
                ? "Stays safely above the mandatory 75% threshold."
                : "Warning: Drops attendance below exam eligibility criteria."}
            </p>
          </div>
        </div>
      </div>

      {/* 3. SUBJECT BREAKDOWN */}
      <div>
        <h3 className="font-display text-lg font-bold text-[#060C1D]">Subject Breakdown</h3>
        <p className="text-xs text-slate-500">
          Course-by-course performance and verified session tracking.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {subjects.map((sub, index) => {
          const status = getStatusConfig(sub.percentage);
          const isCritical = sub.percentage < 75;

          return (
            <div
              key={index}
              className="visora-card group flex h-full flex-col p-6 hover:border-blue-200 hover:shadow-visora-md"
            >
              <div className="mb-4 flex items-start justify-between">
                <div className="rounded-xl bg-[#F4F7FC] p-2.5 text-slate-600 transition-colors group-hover:bg-blue-50 group-hover:text-[#2563EB]">
                  <Book size={19} />
                </div>
                <span
                  className={`rounded-lg border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${status.badgeBg} ${status.badgeText}`}
                >
                  {sub.status || status.label}
                </span>
              </div>

              <div className="flex-grow">
                <h3 className="mb-1 font-display text-lg font-bold leading-tight text-[#060C1D]">
                  {sub.subject}
                </h3>
                <p className="text-xs font-semibold text-slate-500">
                  {sub.presentClasses}{" "}
                  <span className="font-normal text-slate-400">
                    / {sub.totalClasses} classes attended
                  </span>
                </p>
              </div>

              <div className="mt-6 space-y-3">
                <span className="font-display text-3xl font-extrabold text-[#060C1D]">
                  {sub.percentage.toFixed(0)}%
                </span>

                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-1000 ease-out ${status.bar}`}
                    style={{ width: `${Math.min(100, sub.percentage)}%` }}
                  />
                </div>

                <div className="mt-2 min-h-[24px]">
                  {isCritical ? (
                    <div className="inline-flex items-center gap-1.5 rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-600">
                      <AlertCircle size={13} />
                      <span>
                        Attend <strong>{sub.classesToAttend}</strong> more to hit 75%
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
                      <CheckCircle size={14} /> On track
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default StudentDashboard;
