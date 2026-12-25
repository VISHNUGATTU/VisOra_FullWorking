import React, { useState, useEffect } from "react";
import {
  Clock,
  Calendar,
  MapPin,
  Users,
  CheckCircle,
  AlertCircle,
  Coffee,
  FlaskConical,
  BookOpen,
  Camera,
  Cpu,
  RefreshCw,
  ArrowUpRight,
  ScanEye,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAppContext } from "../../context/AppContext";
import { VisOraLoader } from "../common/VisOraBrand";

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "Good Morning";
  if (hour >= 12 && hour < 17) return "Good Afternoon";
  return "Good Evening";
};

const convertToMinutes = (timeStr) => {
  if (!timeStr) return 0;
  const startStr = timeStr.split(" - ")[0];
  const [time, modifier] = startStr.split(" ");
  let [hours, minutes] = time.split(":");

  if (hours === "12") hours = "00";
  if (modifier === "PM") hours = parseInt(hours, 10) + 12;

  return parseInt(hours, 10) * 60 + parseInt(minutes, 10);
};

const CARD_ACCENTS = {
  cobalt: {
    border: "border-l-[#2563EB]",
    icon: "bg-blue-50 text-[#2563EB]",
  },
  cyan: {
    border: "border-l-[#06B6D4]",
    icon: "bg-cyan-50 text-[#0891B2]",
  },
};

const ACTION_STYLES = {
  neural: {
    card: "border-cyan-200/80 bg-gradient-to-br from-[#060C1D] via-[#0B152E] to-[#0F4C81] text-white shadow-lg shadow-[#060C1D]/20 hover:brightness-110",
    iconWrap: "bg-white/10 text-cyan-300 border border-white/15",
    title: "text-white",
    desc: "text-cyan-200/80",
  },
  cobalt: {
    card: "border-slate-200/90 bg-[#F4F7FC] hover:border-blue-300 hover:bg-blue-50/60",
    iconWrap: "bg-white text-[#2563EB] border border-blue-100 shadow-sm",
    title: "text-[#060C1D] group-hover:text-[#2563EB]",
    desc: "text-slate-500",
  },
  emerald: {
    card: "border-slate-200/90 bg-[#F4F7FC] hover:border-emerald-300 hover:bg-emerald-50/60",
    iconWrap: "bg-white text-emerald-600 border border-emerald-100 shadow-sm",
    title: "text-[#060C1D] group-hover:text-emerald-700",
    desc: "text-slate-500",
  },
  indigo: {
    card: "border-slate-200/90 bg-[#F4F7FC] hover:border-indigo-300 hover:bg-indigo-50/60",
    iconWrap: "bg-white text-[#4F46E5] border border-indigo-100 shadow-sm",
    title: "text-[#060C1D] group-hover:text-[#312E81]",
    desc: "text-slate-500",
  },
};

const FacultyHome = () => {
  const navigate = useNavigate();
  const { axios, facultyInfo } = useAppContext();

  const [loading, setLoading] = useState(true);
  const [greeting, setGreeting] = useState(getGreeting);
  const [currentTime, setCurrentTime] = useState(new Date());

  const [dashboardData, setDashboardData] = useState({
    nextClass: null,
    totalToday: 0,
    lecturesToday: 0,
    labsToday: 0,
    studentsPresentToday: 0,
  });

  const [aiEngineStatus, setAiEngineStatus] = useState({
    online: false,
    checking: true,
    vectorCount: 0,
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setGreeting(getGreeting());
      setCurrentTime(new Date());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const { data } = await axios.get("/api/faculty/schedule");

        if (data.success) {
          const todayName = new Date().toLocaleDateString("en-US", { weekday: "long" });
          const todaysClasses = data.schedule[todayName] || [];

          let lectures = 0;
          let labs = 0;
          todaysClasses.forEach((c) => {
            if (c.type === "Lab") labs++;
            else if (c.type !== "Leisure") lectures++;
          });

          const currentMinutes = new Date().getHours() * 60 + new Date().getMinutes();
          const sortedClasses = todaysClasses.sort(
            (a, b) => convertToMinutes(a.time) - convertToMinutes(b.time)
          );

          const next = sortedClasses.find((c) => {
            if (c.type === "Leisure") return false;
            return convertToMinutes(c.time) > currentMinutes;
          });

          setDashboardData({
            nextClass: next || null,
            totalToday: lectures + labs,
            lecturesToday: lectures,
            labsToday: labs,
            studentsPresentToday: 0,
          });
        }

        try {
          const engineRes = await axios.get("/api/faculty/engine-status");
          if (engineRes.data) {
            setAiEngineStatus({
              online: engineRes.data.online,
              checking: false,
              vectorCount: engineRes.data.vector_store?.total_enrolled || 0,
            });
          }
        } catch {
          setAiEngineStatus({ online: false, checking: false, vectorCount: 0 });
        }
      } catch (err) {
        console.error("Failed to load dashboard", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [axios]);

  if (loading) {
    return <VisOraLoader label="Loading Faculty HUD Workspace..." accent="emerald" />;
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 animate-fade-in-up pb-8">
      {/* MIDNIGHT SAPPHIRE FACULTY HERO */}
      <section className="visora-dark-hero relative overflow-hidden rounded-3xl border border-white/10 p-6 text-white shadow-xl shadow-[#060C1D]/20 sm:p-8">
        <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-300">
              <ScanEye size={12} />
              VisOra Faculty HUD · Autonomous Vision Ready
            </div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {greeting}, {facultyInfo?.name || "Professor"}
            </h1>
            <p className="mt-1.5 text-sm text-slate-300">
              Launch biometric neural attendance or review today&apos;s lecture &amp; lab sessions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3 text-right backdrop-blur-md">
              <span className="block font-mono text-2xl font-bold text-cyan-300">
                {currentTime.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
              <span className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                {currentTime.toLocaleDateString(undefined, {
                  weekday: "long",
                  month: "short",
                  day: "numeric",
                })}
              </span>
            </div>

            <button
              type="button"
              onClick={() => navigate("/faculty/neural-attendance")}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#0F4C81] via-[#0891B2] to-[#10B981] px-5 py-3 text-xs font-bold text-white shadow-lg shadow-cyan-950/40 transition hover:brightness-110 active:scale-95"
            >
              <Cpu size={16} />
              Launch Neural HUD
              <ArrowUpRight size={15} />
            </button>
          </div>
        </div>
      </section>

      {/* STATUS & UP-NEXT GRID */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        {/* UP NEXT CARD */}
        <div
          className={`relative overflow-hidden rounded-2xl p-6 text-white shadow-visora-md md:col-span-2 ${
            dashboardData.nextClass?.type === "Lab"
              ? "bg-gradient-to-br from-[#312E81] via-[#4F46E5] to-[#0891B2]"
              : "bg-gradient-to-br from-[#0F4C81] via-[#2563EB] to-[#06B6D4]"
          }`}
        >
          <div className="relative z-10">
            <div className="mb-2 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-white/80">
              <Clock size={14} /> Up Next
            </div>

            {loading ? (
              <div className="space-y-2.5">
                <div className="h-8 w-3/4 animate-pulse rounded-lg bg-white/20" />
                <div className="h-5 w-1/2 animate-pulse rounded-lg bg-white/20" />
              </div>
            ) : dashboardData.nextClass ? (
              <>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-display text-2xl font-extrabold leading-tight sm:text-3xl">
                    {dashboardData.nextClass.subject}
                  </h2>
                  {dashboardData.nextClass.type === "Lab" && (
                    <span className="shrink-0 rounded-lg border border-white/20 bg-white/15 px-2.5 py-1 font-mono text-[10px] font-bold uppercase backdrop-blur-md">
                      LAB SESSION
                    </span>
                  )}
                </div>

                <p className="mt-1 text-sm font-medium text-white/90">
                  {dashboardData.nextClass.year} Year •{" "}
                  {dashboardData.nextClass.batch || dashboardData.nextClass.section || "Sec A"}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-2.5 text-white/95">
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/20 px-3 py-1.5 text-xs font-semibold backdrop-blur-sm">
                    <Clock size={13} />
                    {dashboardData.nextClass.time}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/20 px-3 py-1.5 text-xs font-semibold backdrop-blur-sm">
                    <MapPin size={13} />
                    {dashboardData.nextClass.room}
                  </span>
                </div>
              </>
            ) : (
              <div className="flex items-center gap-3.5 py-2">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-sm">
                  <Coffee size={22} />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold">No classes coming up</h2>
                  <p className="text-xs text-white/80">You are all caught up for today.</p>
                </div>
              </div>
            )}
          </div>

          {dashboardData.nextClass?.type === "Lab" ? (
            <FlaskConical className="pointer-events-none absolute -bottom-4 -right-4 h-32 w-32 rotate-12 text-white/10" />
          ) : (
            <BookOpen className="pointer-events-none absolute -bottom-4 -right-4 h-32 w-32 rotate-12 text-white/10" />
          )}
        </div>

        <StatusCard
          icon={<BookOpen size={20} />}
          label="Lectures Today"
          value={dashboardData.lecturesToday}
          accent="cobalt"
          loading={loading}
        />

        <StatusCard
          icon={<FlaskConical size={20} />}
          label="Labs Today"
          value={dashboardData.labsToday}
          accent="cyan"
          loading={loading}
        />
      </div>

      {/* MAIN GRID: QUICK LAUNCHPAD + ENGINE CONNECTIVITY */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="visora-card p-6 lg:col-span-2">
          <h3 className="mb-5 flex items-center gap-2 font-display text-lg font-bold text-[#060C1D]">
            <CheckCircle className="text-[#0891B2]" size={20} />
            Workspace Launchpad
          </h3>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <ActionButton
              icon={<Camera size={22} />}
              title="Neural Scanner"
              desc="Live Biometric HUD"
              onClick={() => navigate("/faculty/neural-attendance")}
              variant="neural"
            />
            <ActionButton
              icon={<Calendar size={22} />}
              title="Schedule"
              desc="Manage Timetable"
              onClick={() => navigate("/faculty/schedule")}
              variant="cobalt"
            />
            <ActionButton
              icon={<Users size={22} />}
              title="Manual Roster"
              desc="Mark or Override"
              onClick={() => navigate("/faculty/manual-attendance")}
              variant="emerald"
            />
            <ActionButton
              icon={<AlertCircle size={22} />}
              title="My Profile"
              desc="Faculty Settings"
              onClick={() => navigate("/faculty/profile")}
              variant="indigo"
            />
          </div>
        </div>

        <div className="visora-card flex flex-col justify-between p-6">
          <div>
            <h3 className="mb-4 font-display text-lg font-bold text-[#060C1D]">
              System Connectivity
            </h3>
            <div className="divide-y divide-slate-100">
              <SystemStatusRow label="Database Cluster" status="online" />
              <SystemStatusRow label="Cloudinary Media" status="online" />
              <SystemStatusRow
                label="AI Neural Engine"
                status={
                  aiEngineStatus.checking
                    ? "checking"
                    : aiEngineStatus.online
                    ? "online"
                    : "offline"
                }
                extra={
                  aiEngineStatus.online
                    ? `${aiEngineStatus.vectorCount.toLocaleString()} vectors in FAISS`
                    : "Service offline"
                }
              />
            </div>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-[#F4F7FC] py-2.5 text-xs font-bold text-slate-600 transition hover:border-blue-300 hover:bg-blue-50/70 hover:text-[#2563EB]"
            >
              <RefreshCw size={14} />
              Refresh Telemetry
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const StatusCard = ({ icon, label, value, accent, loading }) => {
  const a = CARD_ACCENTS[accent] || CARD_ACCENTS.cobalt;
  return (
    <div className={`visora-card border-l-4 p-6 hover:shadow-visora-md ${a.border}`}>
      <div className="flex items-start justify-between">
        <div>
          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
            {label}
          </p>
          {loading ? (
            <div className="mt-2 h-9 w-14 animate-pulse rounded-lg bg-slate-100" />
          ) : (
            <p className="mt-1.5 font-display text-4xl font-extrabold text-[#060C1D]">{value}</p>
          )}
        </div>
        <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${a.icon}`}>
          {icon}
        </div>
      </div>
    </div>
  );
};

const ActionButton = ({ icon, title, desc, onClick, variant }) => {
  const s = ACTION_STYLES[variant] || ACTION_STYLES.cobalt;
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group relative flex flex-col items-start overflow-hidden rounded-2xl border p-4 text-left transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] ${s.card}`}
    >
      <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${s.iconWrap}`}>
        {icon}
      </div>
      <span className={`text-sm font-bold transition-colors ${s.title}`}>{title}</span>
      <span className={`mt-1 text-xs font-medium ${s.desc}`}>{desc}</span>
    </button>
  );
};

const SystemStatusRow = ({ label, status, extra }) => {
  let dotColor = "bg-amber-400";
  let textColor = "text-amber-600";
  if (status === "online") {
    dotColor = "bg-emerald-500 animate-pulse";
    textColor = "text-emerald-600";
  } else if (status === "offline") {
    dotColor = "bg-rose-500";
    textColor = "text-rose-600";
  } else if (status === "checking") {
    dotColor = "bg-cyan-400 animate-ping";
    textColor = "text-[#0891B2]";
  }

  return (
    <div className="flex items-center justify-between py-3">
      <div>
        <span className="block text-sm font-semibold text-[#060C1D]">{label}</span>
        {extra && <span className="block font-mono text-[11px] text-slate-400">{extra}</span>}
      </div>
      <div className="flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${dotColor}`} />
        <span className={`font-mono text-xs font-bold uppercase ${textColor}`}>{status}</span>
      </div>
    </div>
  );
};

export default FacultyHome;
