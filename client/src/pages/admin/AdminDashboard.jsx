import React, { useState, useEffect } from "react";
import axios from "axios";
import {
  FiUsers,
  FiActivity,
  FiTrendingUp,
  FiAlertCircle,
  FiCalendar,
  FiCheckCircle,
} from "react-icons/fi";
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";

// Harmonized Kinetic Iris Aura Chart Palette
const COLORS = {
  indigo: "#312E81",
  cobalt: "#2563EB",
  cyan: "#06B6D4",
  emerald: "#10B981",
  iris: "#4F46E5",
  rose: "#F43F5E",
};

const POPULATION_COLORS = [COLORS.cobalt, COLORS.emerald];
const YEAR_COLORS = [COLORS.emerald, COLORS.cyan, COLORS.cobalt, COLORS.indigo];

const AdminDashboard = () => {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const response = await axios.get("/api/admin/analytics/comprehensive");
        setData(response.data);
      } catch (err) {
        console.error("Error fetching analytics:", err);
        setError("Failed to load dashboard data.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchAnalytics();
  }, []);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl animate-pulse space-y-6 pb-8">
        <div className="h-28 w-full rounded-3xl bg-slate-200/70" />
        <div className="grid grid-cols-1 gap-5 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 w-full rounded-2xl bg-slate-200/70" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="h-80 w-full rounded-2xl bg-slate-200/70" />
          <div className="h-80 w-full rounded-2xl bg-slate-200/70" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center font-semibold text-rose-700">
        {error}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 animate-fade-in-up pb-10">
      {/* MIDNIGHT SAPPHIRE ANALYTICS HEADER */}
      <div className="visora-dark-hero rounded-3xl border border-white/10 p-6 text-white shadow-xl shadow-[#060C1D]/20 sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/25 bg-cyan-400/10 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
          VisOra Telemetry · Comprehensive View
        </span>
        <h1 className="mt-2.5 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
          System Analytics
        </h1>
        <p className="mt-1 text-sm text-slate-300">
          Real-time institutional metrics derived directly from live attendance &amp; biometric rosters.
        </p>
      </div>

      {/* ROW 1: KPIs */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
        <div className="visora-card flex items-center gap-4 p-6 hover:border-blue-200 hover:shadow-visora-md">
          <div className="rounded-2xl bg-blue-50 p-3.5 text-[#2563EB]">
            <FiUsers className="h-6 w-6" />
          </div>
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Population
            </p>
            <p className="mt-0.5 font-display text-2xl font-extrabold text-[#060C1D]">
              {Number(data.kpis.totalUsers || 0).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="visora-card flex items-center gap-4 p-6 hover:border-emerald-200 hover:shadow-visora-md">
          <div className="rounded-2xl bg-emerald-50 p-3.5 text-emerald-600">
            <FiTrendingUp className="h-6 w-6" />
          </div>
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Avg Attendance
            </p>
            <p className="mt-0.5 font-display text-2xl font-extrabold text-[#060C1D]">
              {data.kpis.avgAttendance}%
            </p>
          </div>
        </div>

        <div className="visora-card flex items-center gap-4 p-6 hover:border-cyan-200 hover:shadow-visora-md">
          <div className="rounded-2xl bg-cyan-50 p-3.5 text-[#0891B2]">
            <FiActivity className="h-6 w-6" />
          </div>
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Active Schedules
            </p>
            <p className="mt-0.5 font-display text-2xl font-extrabold text-[#060C1D]">
              {Number(data.kpis.activeCourses || 0).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-rose-200/80 bg-gradient-to-br from-rose-50/80 to-white p-6 shadow-visora-sm">
          <div className="rounded-2xl bg-rose-100 p-3.5 text-rose-600">
            <FiAlertCircle className="h-6 w-6" />
          </div>
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-rose-600">
              At-Risk (&lt;75%)
            </p>
            <p className="mt-0.5 font-display text-2xl font-extrabold text-rose-700">
              {Number(data.kpis.criticalAlerts || 0).toLocaleString()}
            </p>
          </div>
        </div>
      </div>

      {/* ROW 2: Distribution Pie Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="visora-card flex flex-col items-center p-6">
          <h2 className="mb-2 w-full text-left font-display text-lg font-bold text-[#060C1D]">
            System Users
          </h2>
          <div className="min-h-[250px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  isAnimationActive={false}
                  data={data.population}
                  innerRadius={78}
                  outerRadius={100}
                  paddingAngle={4}
                  dataKey="value"
                  stroke="none"
                >
                  {data.population.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={POPULATION_COLORS[index % POPULATION_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: "14px",
                    border: "1px solid #E2EAF4",
                    boxShadow: "0 10px 25px -5px rgba(6,12,29,0.12)",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 flex w-full justify-center gap-6 border-t border-slate-100 pt-4">
            {data.population.map((entry, index) => (
              <div key={index} className="flex items-center gap-2 text-xs">
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: POPULATION_COLORS[index] }}
                />
                <span className="font-medium text-slate-600">
                  {entry.name}:{" "}
                  <span className="ml-1 font-bold text-[#060C1D]">
                    {Number(entry.value || 0).toLocaleString()}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="visora-card flex flex-col items-center p-6">
          <h2 className="mb-2 flex w-full items-center gap-2 text-left font-display text-lg font-bold text-[#060C1D]">
            <FiCalendar className="text-[#0891B2]" /> Students by Year
          </h2>
          <div className="min-h-[250px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  isAnimationActive={false}
                  data={data.yearDistribution}
                  innerRadius={78}
                  outerRadius={100}
                  paddingAngle={4}
                  dataKey="value"
                  stroke="none"
                >
                  {data.yearDistribution?.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={YEAR_COLORS[index % YEAR_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: "14px",
                    border: "1px solid #E2EAF4",
                    boxShadow: "0 10px 25px -5px rgba(6,12,29,0.12)",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 flex w-full flex-wrap justify-center gap-4 border-t border-slate-100 pt-4">
            {data.yearDistribution?.map((entry, index) => (
              <div key={index} className="flex items-center gap-2 text-xs">
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: YEAR_COLORS[index % YEAR_COLORS.length] }}
                />
                <span className="font-medium text-slate-600">
                  {entry.name}:{" "}
                  <span className="ml-1 font-bold text-[#060C1D]">
                    {Number(entry.value || 0).toLocaleString()}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ROW 3: Bar Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="visora-card flex flex-col p-6">
          <h2 className="mb-6 flex items-center gap-2 font-display text-lg font-bold text-[#060C1D]">
            <FiCheckCircle className="text-[#2563EB]" /> Average Attendance by Branch
          </h2>
          <div className="min-h-[300px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.departmentData}
                margin={{ top: 0, right: 0, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2EAF4" />
                <XAxis
                  dataKey="dept"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  dy={10}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  domain={[0, 100]}
                />
                <Tooltip
                  cursor={{ fill: "#F4F7FC" }}
                  contentStyle={{ borderRadius: "14px", border: "1px solid #E2EAF4" }}
                />
                <Bar
                  isAnimationActive={false}
                  name="Avg Attendance %"
                  dataKey="avgAttendance"
                  fill={COLORS.cobalt}
                  radius={[6, 6, 0, 0]}
                  barSize={36}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="visora-card flex flex-col p-6">
          <h2 className="mb-6 font-display text-lg font-bold text-[#060C1D]">
            Staffing Ratios (Students vs. Faculty)
          </h2>
          <div className="min-h-[300px] w-full flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.departmentData}
                margin={{ top: 0, right: 0, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2EAF4" />
                <XAxis
                  dataKey="dept"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  dy={10}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748b", fontSize: 12 }}
                />
                <Tooltip
                  cursor={{ fill: "#F4F7FC" }}
                  contentStyle={{ borderRadius: "14px", border: "1px solid #E2EAF4" }}
                />
                <Legend
                  verticalAlign="top"
                  height={36}
                  iconType="circle"
                  wrapperStyle={{ fontSize: "12px", color: "#64748b", paddingBottom: "20px" }}
                />
                <Bar
                  isAnimationActive={false}
                  name="Total Students"
                  dataKey="students"
                  fill={COLORS.indigo}
                  radius={[6, 6, 0, 0]}
                  barSize={22}
                />
                <Bar
                  isAnimationActive={false}
                  name="Total Faculty"
                  dataKey="faculty"
                  fill={COLORS.cyan}
                  radius={[6, 6, 0, 0]}
                  barSize={22}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
