import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import {
  FiUserPlus,
  FiEdit,
  FiTrash2,
  FiUsers,
  FiBriefcase,
  FiAlertTriangle,
  FiRefreshCw,
} from "react-icons/fi";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";

const StudentManagement = () => {
  const navigate = useNavigate();
  const [dashboardData, setDashboardData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const [syncing, setSyncing] = useState(false);
  const [syncStats, setSyncStats] = useState(null);

  const handleSyncBiometrics = async () => {
    try {
      setSyncing(true);
      toast.loading("Synchronizing student embeddings with FAISS neural store...", {
        id: "syncNeural",
      });
      const { data } = await axios.post("/api/student/sync-neural");
      toast.dismiss("syncNeural");
      if (data.success) {
        const syncedCount = data.enrolled ?? data.synced ?? 0;
        setSyncStats({ ...data, synced: syncedCount });
        toast.success(
          `Synced ${syncedCount} of ${data.total ?? syncedCount} students to Neural Engine!`
        );
      } else {
        toast.error(data.message || "Failed to sync biometric vectors.");
      }
    } catch (err) {
      toast.dismiss("syncNeural");
      console.error("Neural sync error:", err);
      toast.error(err.response?.data?.message || "Error connecting to Neural Engine.");
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const response = await axios.get("/api/admin/student-stats");
        setDashboardData(response.data);
      } catch (err) {
        console.error("Error fetching data:", err);
        setError("Failed to load dashboard data.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  const totalLowAttendance =
    dashboardData?.departmentData?.reduce((acc, curr) => acc + curr.lowAttendance, 0) || 0;

  const actionCards = [
    {
      title: "Add Student",
      desc: "Register a new student & enroll 512D biometric vector",
      icon: <FiUserPlus className="h-5 w-5" />,
      path: "/admin/student-management/add",
      theme: "bg-blue-50 text-[#2563EB]",
    },
    {
      title: "Update Student",
      desc: "Edit student details, portrait, or academic metadata",
      icon: <FiEdit className="h-5 w-5" />,
      path: "/admin/student-management/update",
      theme: "bg-cyan-50 text-[#0891B2]",
    },
    {
      title: "Delete Student",
      desc: "Remove a student record permanently",
      icon: <FiTrash2 className="h-5 w-5" />,
      path: "/admin/student-management/delete",
      theme: "bg-rose-50 text-rose-600",
    },
  ];

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-visora-md">
          <p className="mb-2 font-display font-bold text-[#060C1D]">{label}</p>
          <div className="space-y-1 text-xs font-semibold">
            <p className="text-[#2563EB]">Total Enrolled: {payload[0].value}</p>
            <p className="text-rose-600">
              <span className="mr-1 text-slate-500">&lt; 75% Attendance:</span>
              {payload[1].value}
            </p>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 animate-fade-in-up pb-10">
      {/* MIDNIGHT SAPPHIRE HEADER */}
      <div className="visora-dark-hero flex flex-col justify-between gap-4 rounded-3xl border border-white/10 p-6 text-white shadow-xl shadow-[#060C1D]/20 sm:flex-row sm:items-center sm:p-8">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/25 bg-cyan-400/10 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
            Student Identity Directory · FAISS Synced
          </span>
          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            Student Management
          </h1>
          <p className="mt-1 text-sm text-slate-300">
            Manage campus enrollments, biometric embeddings, and department attendance risk.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {syncStats && (
            <span className="rounded-xl border border-emerald-400/30 bg-emerald-500/15 px-3 py-2 font-mono text-xs font-bold text-emerald-300">
              {syncStats.synced} Enrolled in FAISS
            </span>
          )}
          <button
            onClick={handleSyncBiometrics}
            disabled={syncing}
            className="visora-btn-primary px-4 py-2.5 text-xs"
          >
            <FiRefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
            <span>{syncing ? "Syncing FAISS..." : "Sync AI Biometrics"}</span>
          </button>
        </div>
      </div>

      {/* ACTION CARDS */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {actionCards.map((c) => (
          <button
            key={c.title}
            onClick={() => navigate(c.path)}
            className="visora-card group p-6 text-left hover:border-blue-200 hover:shadow-visora-md"
          >
            <div
              className={`mb-4 flex h-12 w-12 items-center justify-center rounded-2xl transition-transform group-hover:scale-105 ${c.theme}`}
            >
              {c.icon}
            </div>
            <h3 className="font-display text-base font-bold text-[#060C1D]">{c.title}</h3>
            <p className="mt-1 text-xs leading-5 text-slate-500">{c.desc}</p>
          </button>
        ))}
      </div>

      {/* DASHBOARD DATA */}
      {isLoading ? (
        <div className="flex animate-pulse gap-6">
          <div className="flex w-1/3 flex-col gap-4">
            <div className="h-24 w-full rounded-2xl bg-slate-200/70" />
            <div className="h-24 w-full rounded-2xl bg-slate-200/70" />
            <div className="h-24 w-full rounded-2xl bg-slate-200/70" />
          </div>
          <div className="h-80 w-2/3 rounded-2xl bg-slate-200/70" />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-center text-sm font-semibold text-rose-700">
          {error}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="flex flex-col gap-4 lg:col-span-1">
            <div className="visora-card flex flex-1 flex-col justify-center p-5">
              <div className="mb-2 flex items-center gap-3">
                <div className="rounded-xl bg-blue-50 p-2.5 text-[#2563EB]">
                  <FiUsers className="h-5 w-5" />
                </div>
                <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Total Students
                </h2>
              </div>
              <p className="ml-1 font-display text-3xl font-extrabold text-[#060C1D]">
                {Number(dashboardData.totalStudents || 0).toLocaleString()}
              </p>
            </div>

            <div className="visora-card flex flex-1 flex-col justify-center p-5">
              <div className="mb-2 flex items-center gap-3">
                <div className="rounded-xl bg-cyan-50 p-2.5 text-[#0891B2]">
                  <FiBriefcase className="h-5 w-5" />
                </div>
                <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Departments
                </h2>
              </div>
              <p className="ml-1 font-display text-3xl font-extrabold text-[#060C1D]">
                {dashboardData.departmentCount}
              </p>
            </div>

            <div className="flex flex-1 flex-col justify-center rounded-2xl border border-rose-200/80 bg-gradient-to-br from-rose-50/80 to-white p-5 shadow-visora-sm">
              <div className="mb-2 flex items-center gap-3">
                <div className="rounded-xl bg-rose-100 p-2.5 text-rose-600">
                  <FiAlertTriangle className="h-5 w-5" />
                </div>
                <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-rose-600">
                  At Risk (&lt;75%)
                </h2>
              </div>
              <p className="ml-1 font-display text-3xl font-extrabold text-rose-700">
                {Number(totalLowAttendance || 0).toLocaleString()}
              </p>
            </div>
          </div>

          <div className="visora-card flex flex-col p-6 lg:col-span-2">
            <h2 className="mb-6 font-display text-lg font-bold text-[#060C1D]">
              Attendance Overview by Department
            </h2>
            <div className="min-h-[260px] w-full flex-1">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={dashboardData.departmentData}
                  margin={{ top: 0, right: 0, left: -20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2EAF4" />
                  <XAxis
                    dataKey="department"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#64748b", fontSize: 11 }}
                    dy={10}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#64748b", fontSize: 11 }}
                  />
                  <Tooltip content={<CustomTooltip />} cursor={{ fill: "#F4F7FC" }} />
                  <Legend
                    verticalAlign="bottom"
                    height={36}
                    iconType="circle"
                    wrapperStyle={{ fontSize: "12px", paddingTop: "20px", color: "#64748b" }}
                  />
                  <Bar
                    name="Total Enrolled"
                    dataKey="count"
                    fill="#2563EB"
                    radius={[6, 6, 0, 0]}
                    barSize={24}
                  />
                  <Bar
                    name="Attendance < 75%"
                    dataKey="lowAttendance"
                    fill="#F43F5E"
                    radius={[6, 6, 0, 0]}
                    barSize={24}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudentManagement;
