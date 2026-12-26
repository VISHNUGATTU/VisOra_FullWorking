import React, { useState, useEffect, useMemo } from "react";
import {
  Users,
  AlertTriangle,
  TrendingUp,
  Filter,
  CheckCircle,
  BookOpen,
  Mail,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";
import axios from "axios";
import { toast } from "react-hot-toast";
import { useAppContext } from "../../context/AppContext";
import { VisOraLoader } from "../../components/common/VisOraBrand";

const FacultyDashboard = () => {
  useAppContext();

  const [loading, setLoading] = useState(false);
  const [isNotifying, setIsNotifying] = useState(false);
  const [data, setData] = useState(null);

  const [allClasses, setAllClasses] = useState([]);
  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const [selectedBranch, setSelectedBranch] = useState("");
  const [selectedSection, setSelectedSection] = useState("");

  const COLORS = ["#10B981", "#F43F5E"];

  useEffect(() => {
    const fetchClasses = async () => {
      try {
        const { data } = await axios.get("/api/faculty/classes");
        if (data.success) setAllClasses(data.classes);
      } catch (err) {
        console.error("Failed to load classes", err);
      }
    };
    fetchClasses();
  }, []);

  const availableSubjects = useMemo(
    () => [...new Set(allClasses.map((c) => c.subject))],
    [allClasses]
  );

  const availableYears = useMemo(() => {
    if (!selectedSubject) return [];
    return [
      ...new Set(allClasses.filter((c) => c.subject === selectedSubject).map((c) => c.year)),
    ].sort();
  }, [allClasses, selectedSubject]);

  const availableBranches = useMemo(() => {
    if (!selectedSubject || !selectedYear) return [];
    return [
      ...new Set(
        allClasses
          .filter((c) => c.subject === selectedSubject && c.year === Number(selectedYear))
          .map((c) => c.branch)
      ),
    ].sort();
  }, [allClasses, selectedSubject, selectedYear]);

  const availableSections = useMemo(() => {
    if (!selectedSubject || !selectedYear || !selectedBranch) return [];
    return [
      ...new Set(
        allClasses
          .filter(
            (c) =>
              c.subject === selectedSubject &&
              c.year === Number(selectedYear) &&
              c.branch === selectedBranch
          )
          .map((c) => c.section)
      ),
    ].sort();
  }, [allClasses, selectedSubject, selectedYear, selectedBranch]);

  const fetchAnalytics = async () => {
    if (!selectedSubject || !selectedYear || !selectedBranch || !selectedSection) {
      return toast.error("Please select all fields");
    }

    setLoading(true);
    try {
      const response = await axios.get("/api/faculty/analytics", {
        params: {
          year: selectedYear,
          branch: selectedBranch,
          section: selectedSection,
          subject: selectedSubject,
        },
      });

      if (response.data.success) {
        setData(response.data);
        if (response.data.stats.totalStudents === 0) toast("No students found.");
        else toast.success("Report loaded!");
      }
    } catch {
      toast.error("Failed to load report.");
    } finally {
      setLoading(false);
    }
  };

  const handleBulkEmail = async () => {
    if (!data?.defaulters?.length) return;

    setIsNotifying(true);
    const notificationToast = toast.loading("Sending automated emails to defaulters...");

    try {
      const response = await axios.post("/api/faculty/notify-email", {
        subject: selectedSubject,
        defaulters: data.defaulters,
      });

      if (response.data.success) {
        toast.success(response.data.message || `Dispatched warnings to ${response.data.sentCount ?? data.defaulters.length} students!`, {
          id: notificationToast,
        });
      } else {
        throw new Error(response.data.message);
      }
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.message || error.message || "Failed to send bulk emails.", { id: notificationToast });
    } finally {
      setIsNotifying(false);
    }
  };

  const sendWhatsAppWarning = (student) => {
    if (!student.phno) return toast.error("No phone number found");
    const message = `Hello ${student.name},\n\nYour attendance in *${selectedSubject}* is critically low at *${student.percentage}%* (${student.classesAttended}/${student.totalClasses} classes). Please meet me immediately.`;
    window.open(`https://wa.me/${student.phno}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  };

  const chartData = data
    ? [
        { name: "Safe (>75%)", value: data.stats.totalStudents - data.stats.defaulterCount },
        { name: "Critical (<75%)", value: data.stats.defaulterCount },
      ]
    : [];

  return (
    <div className="mx-auto max-w-7xl space-y-6 animate-fade-in-up pb-10">
      {/* MIDNIGHT SAPPHIRE HEADER */}
      <div className="visora-dark-hero rounded-3xl border border-white/10 p-6 text-white shadow-xl shadow-[#060C1D]/20 sm:p-8">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300">
          Faculty HUD · Cohort Analytics
        </span>
        <h1 className="mt-2.5 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
          Subject Analytics &amp; Detained Alerts
        </h1>
        <p className="mt-1 text-sm text-slate-300">
          Select a subject configuration to inspect class attendance health and notify defaulters.
        </p>
      </div>

      {/* FILTER STUDIO BAR */}
      <div className="visora-card flex flex-wrap items-center gap-3 p-4 sm:p-5">
        <div className="relative">
          <BookOpen size={15} className="pointer-events-none absolute left-3.5 top-3 text-[#2563EB]" />
          <select
            value={selectedSubject}
            onChange={(e) => {
              setSelectedSubject(e.target.value);
              setSelectedYear("");
              setSelectedBranch("");
              setSelectedSection("");
            }}
            className="min-w-[210px] cursor-pointer appearance-none rounded-xl border border-blue-200/80 bg-blue-50/60 py-2.5 pl-10 pr-4 text-sm font-bold text-[#060C1D] transition focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#2563EB]/12"
          >
            <option value="" disabled>
              Select Subject
            </option>
            {availableSubjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
        </div>

        <select
          value={selectedYear}
          onChange={(e) => {
            setSelectedYear(e.target.value);
            setSelectedBranch("");
            setSelectedSection("");
          }}
          disabled={!selectedSubject}
          className="min-w-[130px] cursor-pointer rounded-xl border border-slate-200 bg-[#F4F7FC] px-4 py-2.5 text-sm font-semibold text-slate-700 transition focus:border-[#2563EB] focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        >
          <option value="">Select Year</option>
          {availableYears.map((y) => (
            <option key={y} value={y}>
              {y} Year
            </option>
          ))}
        </select>

        <select
          value={selectedBranch}
          onChange={(e) => {
            setSelectedBranch(e.target.value);
            setSelectedSection("");
          }}
          disabled={!selectedYear}
          className="min-w-[120px] cursor-pointer rounded-xl border border-slate-200 bg-[#F4F7FC] px-4 py-2.5 text-sm font-semibold text-slate-700 transition focus:border-[#2563EB] focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        >
          <option value="">Branch</option>
          {availableBranches.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>

        <select
          value={selectedSection}
          onChange={(e) => setSelectedSection(e.target.value)}
          disabled={!selectedBranch}
          className="min-w-[120px] cursor-pointer rounded-xl border border-slate-200 bg-[#F4F7FC] px-4 py-2.5 text-sm font-semibold text-slate-700 transition focus:border-[#2563EB] focus:bg-white focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        >
          <option value="">Section</option>
          {availableSections.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <button
          onClick={fetchAnalytics}
          disabled={loading || !selectedSection}
          className="visora-btn-primary ml-auto px-6 py-2.5"
        >
          {loading ? <span className="animate-pulse">Loading Report...</span> : "Generate Report"}
        </button>
      </div>

      {/* RESULTS AREA */}
      {loading ? (
        <VisOraLoader label="Generating Subject Analytics..." accent="emerald" compact />
      ) : data ? (
        <div className="space-y-6 animate-fade-in-up">
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="visora-card flex items-center gap-4 p-6">
              <div className="rounded-2xl bg-blue-50 p-3.5 text-[#2563EB]">
                <Users size={22} />
              </div>
              <div>
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Total Students
                </p>
                <h3 className="mt-1 font-display text-3xl font-extrabold text-[#060C1D]">
                  {data.stats.totalStudents}
                </h3>
              </div>
            </div>
            <div className="visora-card flex items-center gap-4 p-6">
              <div className="rounded-2xl bg-emerald-50 p-3.5 text-emerald-600">
                <TrendingUp size={22} />
              </div>
              <div>
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Subject Average
                </p>
                <h3 className="mt-1 font-display text-3xl font-extrabold text-[#060C1D]">
                  {data.stats.classAverage}%
                </h3>
              </div>
            </div>
            <div className="flex items-center gap-4 rounded-2xl border border-rose-200/80 bg-gradient-to-br from-rose-50/80 to-white p-6 shadow-visora-sm">
              <div className="rounded-2xl bg-rose-100 p-3.5 text-rose-600">
                <AlertTriangle size={22} />
              </div>
              <div>
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-rose-600">
                  Defaulters
                </p>
                <h3 className="mt-1 font-display text-3xl font-extrabold text-rose-700">
                  {data.stats.defaulterCount}
                </h3>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
            <div className="visora-card flex flex-col items-center p-6 xl:col-span-1">
              <h3 className="mb-2 w-full text-left font-display text-lg font-bold text-[#060C1D]">
                Attendance Health
              </h3>
              <div className="h-[280px] w-full min-w-0 flex-1">
                <ResponsiveContainer width="100%" height={280} minWidth={0} initialDimension={{ width: 360, height: 280 }}>
                  <PieChart>
                    <Pie
                      data={chartData}
                      cx="50%"
                      cy="50%"
                      innerRadius={70}
                      outerRadius={92}
                      paddingAngle={4}
                      dataKey="value"
                      stroke="none"
                      isAnimationActive={false}
                    >
                      {chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        borderRadius: "14px",
                        border: "1px solid #E2EAF4",
                        boxShadow: "0 10px 25px -5px rgba(6,12,29,0.12)",
                      }}
                    />
                    <Legend
                      verticalAlign="bottom"
                      height={36}
                      iconType="circle"
                      wrapperStyle={{ fontSize: "12px", fontWeight: 600, color: "#64748b" }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="visora-card flex min-h-[400px] flex-col overflow-hidden xl:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-white p-6">
                <div className="flex items-center gap-3">
                  <h3 className="flex items-center gap-2 font-display text-lg font-bold text-[#060C1D]">
                    <AlertTriangle size={20} className="text-rose-500" /> Detained List
                  </h3>
                  <span className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-mono text-xs font-bold text-rose-700">
                    {data.defaulters.length} Students
                  </span>
                </div>

                {data.defaulters.length > 0 && (
                  <button
                    onClick={handleBulkEmail}
                    disabled={isNotifying}
                    className="visora-btn-primary px-4 py-2 text-xs"
                  >
                    {isNotifying ? (
                      <span className="animate-pulse">Sending Emails...</span>
                    ) : (
                      <>
                        <Mail size={15} /> Auto-Email All
                      </>
                    )}
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto bg-[#F4F7FC]/40">
                {data.defaulters.length === 0 ? (
                  <div className="flex h-full min-h-[300px] flex-col items-center justify-center p-8 text-slate-400">
                    <CheckCircle size={52} className="mb-3 text-emerald-400" />
                    <p className="font-display text-lg font-bold text-[#060C1D]">
                      No Defaulters Found!
                    </p>
                    <p className="text-sm text-slate-500">
                      Attendance looks healthy across this entire cohort.
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-left">
                    <thead className="sticky top-0 z-10 border-b border-slate-200/80 bg-[#F4F7FC] font-mono text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-6 py-3.5">Roll No</th>
                        <th className="px-6 py-3.5">Name</th>
                        <th className="px-6 py-3.5">Stats</th>
                        <th className="px-6 py-3.5">Percentage</th>
                        <th className="px-6 py-3.5 text-center">Ping</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {data.defaulters.map((student) => (
                        <tr key={student.id} className="transition-colors hover:bg-blue-50/40">
                          <td className="px-6 py-4 font-mono text-xs font-bold uppercase text-slate-600">
                            {student.rollno}
                          </td>
                          <td className="px-6 py-4 text-sm font-bold text-[#060C1D]">
                            {student.name}
                          </td>
                          <td className="px-6 py-4 font-mono text-xs font-semibold text-slate-500">
                            {student.classesAttended} / {student.totalClasses}
                          </td>
                          <td className="px-6 py-4">
                            <span className="inline-flex items-center rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 font-mono text-xs font-bold text-rose-700">
                              {student.percentage}%
                            </span>
                          </td>
                          <td className="flex justify-center px-6 py-4 text-center">
                            <button
                              onClick={() => sendWhatsAppWarning(student)}
                              title="Send individual WhatsApp message manually"
                              className="flex items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 p-2 text-emerald-600 shadow-sm transition-all hover:bg-emerald-500 hover:text-white active:scale-90"
                            >
                              <FaWhatsapp size={18} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex h-[46vh] flex-col items-center justify-center rounded-3xl border-2 border-dashed border-slate-200 bg-white text-slate-400 shadow-visora-sm">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-[#2563EB]">
            <Filter size={28} />
          </div>
          <h3 className="font-display text-xl font-bold text-[#060C1D]">
            Configure Subject Filters
          </h3>
          <p className="mt-2 max-w-md text-center text-sm leading-relaxed text-slate-500">
            Select a Subject above. Valid Year, Branch, and Section combinations cascade
            automatically.
          </p>
        </div>
      )}
    </div>
  );
};

export default FacultyDashboard;
