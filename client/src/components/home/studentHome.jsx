import React, { useState, useEffect } from "react";
import {
  User,
  Clock,
  MapPin,
  ChevronRight,
  Award,
  AlertCircle,
  Calendar as CalendarIcon,
  ShieldCheck,
  Sparkles,
  FileText,
  TrendingUp,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { useAppContext } from "../../context/AppContext";
import { KineticIrisCenterpiece } from "../common/VisOraBrand";

const StudentHome = () => {
  const navigate = useNavigate();
  useAppContext();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const fetchHomeData = async () => {
      try {
        const res = await axios.get("/api/student/home-data", { withCredentials: true });
        if (res.data.success) setData(res.data);
      } catch (err) {
        console.error("Error loading student home", err);
      } finally {
        setLoading(false);
      }
    };
    fetchHomeData();

    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[65vh] flex-col items-center justify-center gap-4">
        <KineticIrisCenterpiece accent="cobalt" size="sm" />
        <p className="font-mono text-xs font-bold uppercase tracking-widest text-slate-500">
          Loading Student Identity Workspace...
        </p>
      </div>
    );
  }

  const percentage = data?.overallPercentage || 0;

  let ringStroke = "text-rose-500";
  let badgeStyle = "border-rose-200 bg-rose-50 text-rose-700";
  let badgeLabel = "Critical";
  let statusMessage =
    "Warning: Your attendance is critically low. Immediate action is required to maintain exam eligibility.";

  if (percentage >= 75) {
    ringStroke = "text-emerald-500";
    badgeStyle = "border-emerald-200 bg-emerald-50 text-emerald-700";
    badgeLabel = "Exam Eligible";
    statusMessage =
      "You are maintaining strong attendance. Keep up the consistency across all verified sessions.";
  } else if (percentage >= 50) {
    ringStroke = "text-amber-500";
    badgeStyle = "border-amber-200 bg-amber-50 text-amber-700";
    badgeLabel = "Below 75%";
    statusMessage =
      "Your attendance is below the 75% safe zone. Use the Target Simulator to plan upcoming classes.";
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 animate-fade-in-up pb-10">
      {/* MIDNIGHT SAPPHIRE STUDENT HERO */}
      <header className="visora-dark-hero relative overflow-hidden rounded-3xl border border-white/10 p-6 text-white shadow-xl shadow-[#060C1D]/20 sm:p-8">
        <div className="relative z-10 flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/25 bg-cyan-400/10 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                <Sparkles size={11} />
                VisOra Student OS
              </span>
              {data?.biometricEnrolled ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  <ShieldCheck size={12} />
                  512D Neural ID Active
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/15 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  <AlertCircle size={12} />
                  Biometrics Pending
                </span>
              )}
            </div>

            <h1 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Welcome back, {data?.greeting || "Student"}
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              Here is your real-time verified attendance and academic schedule for today.
            </p>
          </div>

          <div className="hidden rounded-2xl border border-white/10 bg-white/[0.05] px-5 py-3 text-right backdrop-blur-md sm:block">
            <p className="font-mono text-xl font-bold text-cyan-300">
              {currentTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </p>
            <p className="text-xs font-medium text-slate-300">
              {currentTime.toLocaleDateString([], {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </p>
          </div>
        </div>
      </header>

      {/* PRIMARY ATTENDANCE RING + SUMMARY METRICS */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="visora-card relative flex flex-col items-center gap-8 overflow-hidden p-6 sm:flex-row md:p-8 lg:col-span-2">
          <div className="relative flex-shrink-0">
            <svg viewBox="0 0 100 100" className="h-36 w-36 -rotate-90 transform md:h-40 md:w-40">
              <circle
                cx="50"
                cy="50"
                r="44"
                stroke="currentColor"
                strokeWidth="8"
                fill="transparent"
                className="text-slate-100"
              />
              <circle
                cx="50"
                cy="50"
                r="44"
                stroke="currentColor"
                strokeWidth="8"
                fill="transparent"
                strokeDasharray="276.46"
                strokeDashoffset={276.46 - (276.46 * Math.min(100, percentage)) / 100}
                strokeLinecap="round"
                className={`${ringStroke} transition-all duration-1000 ease-out`}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display text-3xl font-extrabold text-[#060C1D] md:text-4xl">
                {Math.round(percentage)}%
              </span>
              <span className="font-mono text-[10px] font-bold uppercase text-slate-400">
                Overall
              </span>
            </div>
          </div>

          <div className="flex-1 space-y-4 text-center sm:text-left">
            <div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 sm:justify-start">
                <h2 className="font-display text-xl font-bold text-[#060C1D]">
                  Attendance Health
                </h2>
                <span className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${badgeStyle}`}>
                  {badgeLabel}
                </span>
              </div>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600">
                {statusMessage}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/student/dashboard")}
              className="visora-btn-primary w-full sm:w-auto"
            >
              Subject Breakdown &amp; Simulator <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <StatCard
            icon={<Award className="h-6 w-6 text-[#2563EB]" />}
            label="Classes Attended"
            value={data?.summary?.presentClasses || 0}
            bg="bg-blue-50"
          />
          <StatCard
            icon={<CalendarIcon className="h-6 w-6 text-[#0891B2]" />}
            label="Total Conducted"
            value={data?.summary?.totalClasses || 0}
            bg="bg-cyan-50"
          />
        </div>
      </div>

      {/* TODAY'S TIMELINE + QUICK ACTIONS */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="visora-card p-6 md:p-8 lg:col-span-2">
          <div className="mb-6 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#060C1D]">
              <Clock className="text-[#2563EB]" size={20} /> Today&apos;s Schedule
            </h3>
            <button
              type="button"
              onClick={() => navigate("/student/schedule")}
              className="text-xs font-semibold text-[#2563EB] hover:underline"
            >
              Full Timetable →
            </button>
          </div>

          {!data?.todaysClasses?.length ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-[#F4F7FC] py-12 text-center">
              <p className="font-semibold text-slate-600">No classes scheduled for today.</p>
              <p className="mt-1 text-xs text-slate-400">Enjoy your free time!</p>
            </div>
          ) : (
            <div className="ml-3 space-y-5 border-l-2 border-blue-100">
              {data.todaysClasses.map((cls, idx) => (
                <div key={idx} className="relative pl-7 sm:pl-9">
                  <div className="absolute -left-[9px] top-2 h-4 w-4 rounded-full border-4 border-white bg-gradient-to-br from-[#2563EB] to-[#06B6D4] shadow-sm" />
                  <div className="group rounded-2xl border border-slate-200/80 bg-[#F4F7FC]/70 p-4 transition-all hover:border-blue-200 hover:bg-white hover:shadow-visora-sm">
                    <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                      <h4 className="font-display text-base font-bold text-[#060C1D] transition-colors group-hover:text-[#2563EB]">
                        {cls.subject}
                      </h4>
                      <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide text-slate-600">
                        {cls.type}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-500">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-2.5 py-1 text-[#2563EB]">
                        <Clock size={13} /> {cls.time}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin size={13} className="text-slate-400" /> {cls.room}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="visora-card h-fit p-6">
          <h3 className="mb-5 font-display text-lg font-bold text-[#060C1D]">Quick Actions</h3>
          <div className="grid grid-cols-2 gap-3">
            <QuickLink
              icon={<TrendingUp size={19} />}
              label="Analytics"
              onClick={() => navigate("/student/dashboard")}
              variant="cobalt"
            />
            <QuickLink
              icon={<FileText size={19} />}
              label="Reports"
              onClick={() => navigate("/student/reports")}
              variant="cyan"
            />
            <QuickLink
              icon={<User size={19} />}
              label="My Profile"
              onClick={() => navigate("/student/profile")}
              variant="indigo"
            />
            <QuickLink
              icon={<CalendarIcon size={19} />}
              label="Schedule"
              onClick={() => navigate("/student/schedule")}
              variant="emerald"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ icon, label, value, bg }) => (
  <div className="visora-card flex flex-1 items-center gap-5 p-6 hover:border-blue-200 hover:shadow-visora-md">
    <div className={`rounded-2xl p-4 ${bg}`}>{icon}</div>
    <div>
      <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
        {label}
      </p>
      <p className="mt-1 font-display text-3xl font-extrabold text-[#060C1D]">{value}</p>
    </div>
  </div>
);

const QuickLink = ({ icon, label, onClick, variant }) => {
  const styles = {
    cobalt: "bg-blue-50 text-[#2563EB] group-hover:bg-[#2563EB] group-hover:text-white",
    cyan: "bg-cyan-50 text-[#0891B2] group-hover:bg-[#0891B2] group-hover:text-white",
    indigo: "bg-indigo-50 text-[#4F46E5] group-hover:bg-[#4F46E5] group-hover:text-white",
    emerald: "bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-[#F4F7FC] p-4 transition-all hover:border-blue-200 hover:bg-white hover:shadow-visora-sm active:scale-95"
    >
      <div className={`rounded-xl p-3 transition-colors ${styles[variant] || styles.cobalt}`}>
        {icon}
      </div>
      <span className="text-xs font-bold text-[#060C1D]">{label}</span>
    </button>
  );
};

export default StudentHome;
