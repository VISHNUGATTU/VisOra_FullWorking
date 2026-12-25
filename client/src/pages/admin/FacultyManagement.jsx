import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  FiUserPlus,
  FiEdit,
  FiTrash2,
  FiUsers,
  FiBriefcase,
} from "react-icons/fi";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Cell,
} from "recharts";

const CHART_COLORS = [
  "#312E81",
  "#2563EB",
  "#06B6D4",
  "#10B981",
  "#4F46E5",
  "#0891B2",
  "#0F4C81",
];

const FacultyManagement = () => {
  const navigate = useNavigate();
  const [dashboardData, setDashboardData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const response = await axios.get("/api/admin/count");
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

  const actionCards = [
    {
      title: "Add Faculty",
      desc: "Register a new faculty member & assign portal access",
      icon: <FiUserPlus className="h-5 w-5" />,
      path: "/admin/faculty-management/add",
      theme: "bg-blue-50 text-[#2563EB]",
    },
    {
      title: "Update Faculty",
      desc: "Edit faculty profiles, departments, or schedules",
      icon: <FiEdit className="h-5 w-5" />,
      path: "/admin/faculty-management/update",
      theme: "bg-cyan-50 text-[#0891B2]",
    },
    {
      title: "Delete Faculty",
      desc: "Remove a faculty account permanently",
      icon: <FiTrash2 className="h-5 w-5" />,
      path: "/admin/faculty-management/delete",
      theme: "bg-rose-50 text-rose-600",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 animate-fade-in-up pb-10">
      {/* MIDNIGHT SAPPHIRE HEADER */}
      <div className="visora-dark-hero rounded-3xl border border-white/10 p-6 text-white shadow-xl shadow-[#060C1D]/20 sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/25 bg-indigo-400/10 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-indigo-200">
          Faculty Governance Directory
        </span>
        <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
          Faculty Management
        </h1>
        <p className="mt-1 text-sm text-slate-300">
          Manage academic staff accounts and inspect department staffing distributions.
        </p>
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

      {/* DYNAMIC DASHBOARD DATA */}
      {isLoading ? (
        <div className="flex animate-pulse gap-6">
          <div className="flex w-1/3 flex-col gap-5">
            <div className="h-32 w-full rounded-2xl bg-slate-200/70" />
            <div className="h-32 w-full rounded-2xl bg-slate-200/70" />
          </div>
          <div className="h-72 w-2/3 rounded-2xl bg-slate-200/70" />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-center text-sm font-semibold text-rose-700">
          {error}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="flex flex-col gap-5 lg:col-span-1">
            <div className="visora-card flex flex-1 flex-col justify-center p-6">
              <div className="mb-3 flex items-center gap-3">
                <div className="rounded-xl bg-blue-50 p-2.5 text-[#2563EB]">
                  <FiUsers className="h-5 w-5" />
                </div>
                <h2 className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Total Faculty
                </h2>
              </div>
              <p className="ml-1 font-display text-3xl font-extrabold text-[#060C1D]">
                {Number(dashboardData.totalFaculty || 0).toLocaleString()}
              </p>
            </div>

            <div className="visora-card flex flex-1 flex-col justify-center p-6">
              <div className="mb-3 flex items-center gap-3">
                <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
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
          </div>

          <div className="visora-card flex flex-col p-6 lg:col-span-2">
            <h2 className="mb-6 font-display text-lg font-bold text-[#060C1D]">
              Faculty per Department
            </h2>

            <div className="min-h-[220px] w-full flex-1">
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
                  <Tooltip
                    cursor={{ fill: "#F4F7FC" }}
                    contentStyle={{
                      borderRadius: "14px",
                      border: "1px solid #E2EAF4",
                      boxShadow: "0 10px 25px -5px rgba(6,12,29,0.12)",
                    }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]} barSize={32}>
                    {dashboardData.departmentData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-6 flex flex-wrap justify-center gap-4 border-t border-slate-100 pt-4">
              {dashboardData.departmentData.map((entry, index) => (
                <div key={`legend-${index}`} className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: CHART_COLORS[index % CHART_COLORS.length] }}
                  />
                  <span className="text-xs font-semibold text-slate-600">{entry.department}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FacultyManagement;
