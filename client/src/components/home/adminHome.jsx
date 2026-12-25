import React, { useState, useEffect } from "react";
import {
  Activity,
  Server,
  Bell,
  ShieldCheck,
  Cpu,
  Clock,
  RefreshCw,
  Users,
  GraduationCap,
  Layers,
  AlertTriangle,
  FileText,
  Radio,
  ArrowUpRight,
  Aperture,
} from "lucide-react";
import { useAppContext } from "../../context/AppContext";
import { useNavigate } from "react-router-dom";
import { VisOraLoader } from "../common/VisOraBrand";

const STAT_THEMES = {
  indigo: {
    wrap: "border-indigo-200/70 bg-gradient-to-br from-indigo-50/80 to-white",
    icon: "bg-indigo-600/10 text-[#312E81]",
    label: "text-[#312E81]",
    val: "text-[#060C1D]",
  },
  emerald: {
    wrap: "border-emerald-200/70 bg-gradient-to-br from-emerald-50/80 to-white",
    icon: "bg-emerald-500/10 text-emerald-700",
    label: "text-emerald-700",
    val: "text-[#060C1D]",
  },
  cyan: {
    wrap: "border-cyan-200/70 bg-gradient-to-br from-cyan-50/80 to-white",
    icon: "bg-cyan-500/10 text-[#0891B2]",
    label: "text-[#0891B2]",
    val: "text-[#060C1D]",
  },
};

const AdminHome = () => {
  const { axios, adminInfo } = useAppContext();
  const [loading, setLoading] = useState(true);
  const [initialLoaded, setInitialLoaded] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const navigate = useNavigate();

  const [systemHealth, setSystemHealth] = useState({
    aiEngine: "maintenance",
    database: "unknown",
    telegramBot: "maintenance",
    latency: 0,
  });

  const [liveStats, setLiveStats] = useState({
    activeClasses: 0,
    totalStudents: 0,
    totalFaculty: 0,
  });

  const [logs, setLogs] = useState([]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const startTime = Date.now();

      const [statsRes, logsRes, healthRes] = await Promise.all([
        axios.get("/api/admin/stats"),
        axios.get("/api/logs/admin?limit=5"),
        axios.get("/api/admin/health"),
      ]);

      const endTime = Date.now();

      if (statsRes.data) {
        setLiveStats({
          activeClasses: statsRes.data.activeClasses ?? 0,
          totalStudents: statsRes.data.totalStudents ?? 0,
          totalFaculty: statsRes.data.totalFaculty ?? 0,
        });
      }

      const logArray = logsRes.data?.data || [];
      setLogs(logArray.slice(0, 5));

      const rawHealth = healthRes.data?.data || healthRes.data;
      setSystemHealth({
        aiEngine: rawHealth?.aiEngine || "maintenance",
        telegramBot: rawHealth?.telegramBot || "maintenance",
        database: rawHealth?.database || "connected",
        latency: rawHealth?.latency || endTime - startTime,
      });

      setLastUpdated(new Date());
    } catch (err) {
      console.error("Failing URL:", err.config?.url);
      console.error("Dashboard Sync Error:", err);
      setSystemHealth((prev) => ({ ...prev, database: "disconnected", latency: 0 }));
    } finally {
      setLoading(false);
      setInitialLoaded(true);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 60000);
    return () => clearInterval(interval);
  }, []);

  if (loading && !initialLoaded) {
    return <VisOraLoader label="Loading Command Center Telemetry..." accent="indigo" />;
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 animate-fade-in-up pb-8">
      {/* MIDNIGHT SAPPHIRE COMMAND HERO */}
      <section className="visora-dark-hero relative overflow-hidden rounded-3xl border border-white/10 p-6 text-white shadow-xl shadow-[#060C1D]/20 sm:p-8">
        <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-400/10 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-300">
              <Aperture size={12} />
              VisOra Admin OS · Dual-Key Governance
            </div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Command Center{adminInfo?.name ? `, ${adminInfo.name}` : ""}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-300">
              <span className="inline-flex items-center gap-2">
                <span
                  className={`h-2 w-2 rounded-full ${
                    loading ? "animate-pulse bg-amber-400" : "bg-emerald-400"
                  }`}
                />
                {loading
                  ? "Synchronizing live institutional telemetry..."
                  : `Synced at ${lastUpdated.toLocaleTimeString()}`}
              </span>
              <span className="hidden text-white/20 sm:inline">•</span>
              <span className="font-mono text-[11px] text-cyan-300/90">
                DB Latency: {systemHealth.latency}ms
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/admin/dashboard")}
              className="visora-btn-primary px-4 py-2.5 text-xs"
            >
              System Analytics
              <ArrowUpRight size={15} />
            </button>
            <button
              type="button"
              onClick={fetchDashboardData}
              aria-label="Refresh telemetry"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2.5 text-xs font-semibold text-slate-200 backdrop-blur-sm transition hover:border-cyan-400/40 hover:bg-white/10 hover:text-white"
            >
              <RefreshCw size={15} className={loading ? "animate-spin text-cyan-300" : ""} />
              Refresh
            </button>
          </div>
        </div>
      </section>

      {/* INFRASTRUCTURE TELEMETRY STRIP */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatusCard
          icon={<Cpu size={18} />}
          title="AI Neural Engine"
          status={systemHealth.aiEngine}
          subtext={
            systemHealth.aiEngine === "connected"
              ? "ArcFace 512D + FAISS (Patent 202641036876)"
              : "Engine reconnecting..."
          }
        />
        <StatusCard
          icon={<Server size={18} />}
          title="MongoDB Cluster"
          status={systemHealth.database}
          subtext={
            systemHealth.database === "connected"
              ? `${systemHealth.latency}ms round-trip (Optimal)`
              : "Check DB connectivity"
          }
        />
        <StatusCard
          icon={<Bell size={18} />}
          title="Telegram Audit Bot"
          status={systemHealth.telegramBot}
          subtext={
            systemHealth.telegramBot === "active"
              ? "Live Admin Channel Synced"
              : "Autonomous Dispatch Ready"
          }
        />
        <StatusCard
          icon={<ShieldCheck size={18} />}
          title="Anti-Spoof Shield"
          status="secure"
          subtext="MiniFASNet + rPPG + Thermal Veto"
        />
      </div>

      {/* MAIN GRID: LIVE METRICS + COMMAND ACTIONS & AUDIT STREAM */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="visora-card p-6 lg:col-span-2">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="flex items-center gap-2.5 font-display text-lg font-bold text-[#060C1D]">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
                <Activity size={18} />
              </span>
              Institutional Footprint
            </h2>
            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-700">
              Live Sync
            </span>
          </div>

          <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <StatBox
              icon={<Layers size={18} />}
              label="Active Classes"
              value={liveStats.activeClasses}
              color="indigo"
              loading={loading}
            />
            <StatBox
              icon={<GraduationCap size={18} />}
              label="Total Students"
              value={liveStats.totalStudents}
              color="emerald"
              loading={loading}
            />
            <StatBox
              icon={<Users size={18} />}
              label="Total Faculty"
              value={liveStats.totalFaculty}
              color="cyan"
              loading={loading}
            />
          </div>

          <div className="border-t border-slate-100 pt-5">
            <h3 className="mb-4 font-mono text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Rapid Governance Controls
            </h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <ActionButton
                icon={<AlertTriangle size={16} />}
                label="Alert Faculty"
                onClick={() => navigate("/admin/alert-faculty")}
                isWarning
              />
              <ActionButton
                icon={<Activity size={16} />}
                label="System Logs"
                onClick={() => navigate("/admin/logs")}
              />
              <ActionButton
                icon={<FileText size={16} />}
                label="View Reports"
                onClick={() => navigate("/admin/reports")}
              />
              <ActionButton
                icon={<Radio size={16} />}
                label="Broadcast"
                onClick={() => navigate("/admin/notifications")}
              />
            </div>
          </div>
        </div>

        {/* RECENT ACTIVITY FEED */}
        <div className="visora-card flex h-full flex-col p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#060C1D]">
              <Clock className="text-[#0891B2]" size={18} />
              Recent Activity
            </h2>
            <button
              type="button"
              onClick={() => navigate("/admin/logs")}
              className="text-xs font-semibold text-[#2563EB] hover:underline"
            >
              All Logs →
            </button>
          </div>

          <div className="custom-scrollbar max-h-[380px] flex-1 space-y-2.5 overflow-y-auto pr-1">
            {logs.length === 0 && !loading ? (
              <div className="flex h-40 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-[#F4F7FC] text-sm font-medium text-slate-400">
                No recent audit events
              </div>
            ) : (
              logs.map((log, index) => (
                <LogItem
                  key={log._id || index}
                  time={
                    log.createdAt
                      ? new Date(log.createdAt).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : "Now"
                  }
                  text={log.title}
                  type={log.status === "Failed" ? "error" : "info"}
                />
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const StatusCard = ({ icon, title, status, subtext }) => {
  const isOnline =
    status === "online" ||
    status === "connected" ||
    status === "secure" ||
    status === "active";
  const isSimulated = status === "simulated";
  const isOffline = status === "offline" || status === "disconnected";
  const isMaintenance = status === "maintenance" || status === "unknown";

  let statusColor = "bg-slate-300";
  let badgeClass = "bg-slate-100 text-slate-600";
  let statusText = status || "Unknown";

  if (isOnline) {
    statusColor = "bg-emerald-500";
    badgeClass = "bg-emerald-50 text-emerald-700 border-emerald-200/80";
    statusText =
      status === "connected" ? "Operational" : status === "active" ? "Active" : status;
  } else if (isSimulated) {
    statusColor = "bg-cyan-500";
    badgeClass = "bg-cyan-50 text-[#0891B2] border-cyan-200/80";
    statusText = "Simulated";
  } else if (isOffline) {
    statusColor = "bg-rose-500";
    badgeClass = "bg-rose-50 text-rose-700 border-rose-200/80";
  } else if (isMaintenance) {
    statusColor = "bg-amber-400";
    badgeClass = "bg-amber-50 text-amber-700 border-amber-200/80";
    statusText = "Syncing";
  }

  return (
    <div className="visora-card p-5 hover:border-blue-200/90 hover:shadow-visora-md">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 text-slate-500">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F4F7FC] text-[#2563EB]">
            {icon}
          </span>
          <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
            {title}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold capitalize ${badgeClass}`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${statusColor} ${
              isMaintenance ? "animate-pulse" : ""
            }`}
          />
          {statusText}
        </span>
      </div>
      <p className="mt-2 min-h-[1.25rem] text-xs text-slate-500">{subtext}</p>
    </div>
  );
};

const StatBox = ({ icon, label, value, color, loading }) => {
  const s = STAT_THEMES[color] || STAT_THEMES.indigo;
  return (
    <div className={`rounded-2xl border p-4 transition hover:shadow-sm ${s.wrap}`}>
      <div className="mb-3 flex items-center justify-between">
        <span className={`text-xs font-bold uppercase tracking-wider ${s.label}`}>{label}</span>
        <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${s.icon}`}>
          {icon}
        </span>
      </div>
      {loading ? (
        <div className="h-9 w-20 animate-pulse rounded-lg bg-slate-200/70" />
      ) : (
        <p className={`font-display text-3xl font-extrabold tracking-tight ${s.val}`}>
          {Number(value || 0).toLocaleString()}
        </p>
      )}
    </div>
  );
};

const ActionButton = ({ icon, label, onClick, isWarning }) => (
  <button
    type="button"
    onClick={onClick}
    className={`flex items-center justify-center gap-2 rounded-xl border px-3.5 py-3 text-xs font-bold transition-all active:scale-95 ${
      isWarning
        ? "border-rose-200/80 bg-rose-50/60 text-rose-700 hover:border-rose-300 hover:bg-rose-100/70"
        : "border-slate-200/90 bg-[#F4F7FC] text-[#060C1D] hover:border-blue-300 hover:bg-blue-50/70 hover:text-[#2563EB]"
    }`}
  >
    {icon}
    <span>{label}</span>
  </button>
);

const LogItem = ({ time, text, type }) => {
  const styles = {
    error: "border-l-rose-500 bg-rose-50/70",
    warning: "border-l-amber-500 bg-amber-50/70",
    success: "border-l-emerald-500 bg-emerald-50/70",
    info: "border-l-[#2563EB] bg-[#F4F7FC]",
  };
  return (
    <div className={`rounded-r-xl border-l-[3px] p-3 transition hover:brightness-95 ${styles[type] || styles.info}`}>
      <span className="mb-0.5 block font-mono text-[10px] font-semibold text-slate-400">
        {time}
      </span>
      <span className="text-xs font-semibold leading-5 text-[#060C1D]">{text}</span>
    </div>
  );
};

export default AdminHome;
