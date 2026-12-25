import React, { useEffect, useId, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import axios from "axios";
import {
  GraduationCap,
  BriefcaseBusiness,
  ShieldCheck,
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowLeft,
  ArrowRight,
  Fingerprint,
  Shield,
  Cpu,
  ScanFace,
  KeyRound,
  Activity,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { useAppContext } from "../context/AppContext";
import { VisOraWordmark, KineticIrisCenterpiece } from "./common/VisOraBrand";

const ROLES = [
  {
    id: "student",
    label: "Student",
    badge: "STUDENT OS",
    description: "Identity telemetry, subject analytics & verified attendance history",
    icon: GraduationCap,
    accentKey: "cobalt",
    heroTitle: "Your verified presence.",
    heroHighlight: "Always transparent.",
    heroCopy:
      "Track real-time biometric attendance across courses, run target simulations, and audit tamper-evident session histories.",
    telemetry: [
      { icon: ScanFace, label: "512D Neural ID", detail: "Instant classroom verification" },
      { icon: Activity, label: "Target Simulator", detail: "Live threshold & margin planning" },
    ],
  },
  {
    id: "faculty",
    label: "Faculty",
    badge: "FACULTY HUD",
    description: "Autonomous Neural Scanner HUD, live liveness & roster sync",
    icon: BriefcaseBusiness,
    accentKey: "emerald",
    heroTitle: "Zero roll-call friction.",
    heroHighlight: "Autonomous vision.",
    heroCopy:
      "Launch live SCRFD + ArcFace scanning with dual-scale anti-spoofing, rPPG pulse checks, and one-click roster finalization.",
    telemetry: [
      { icon: Cpu, label: "Neural HUD v3.5", detail: "SAHI tiling + Kalman tracking" },
      { icon: Fingerprint, label: "Spoof-Proof Liveness", detail: "MiniFASNet + rPPG + Thermal" },
    ],
  },
  {
    id: "admin",
    label: "Admin",
    badge: "ADMIN OS",
    description: "Dual-key institutional governance, FAISS indexing & audit controls",
    icon: ShieldCheck,
    accentKey: "indigo",
    heroTitle: "Campus-wide clarity.",
    heroHighlight: "Dual-key governance.",
    heroCopy:
      "Oversee every department, student cohort, and faculty roster with cryptographic audit logs and protected batch promotion.",
    telemetry: [
      { icon: KeyRound, label: "Dual-Key Vault", detail: "Two-stage administrative auth" },
      { icon: ShieldCheck, label: "FAISS Governance", detail: "Sub-ms campus-scale vector index" },
    ],
  },
];

// Complete static Tailwind class strings for Vite extraction.
const ROLE_STYLES = {
  student: {
    text: "text-cyan-400",
    iconBox: "border-cyan-400/25 bg-cyan-400/10 text-cyan-300",
    selected: "text-white",
    pillBg: "bg-gradient-to-r from-[#312E81] via-[#2563EB] to-[#0891B2] shadow-md shadow-blue-900/40",
    indicator: "bg-cyan-400",
    button:
      "from-[#312E81] via-[#2563EB] to-[#06B6D4] hover:brightness-110 shadow-blue-900/35",
    focus: "focus:border-cyan-400/70 focus:ring-cyan-400/15",
    hover: "hover:text-cyan-300",
    topBar: "from-[#312E81] via-[#2563EB] to-[#06B6D4]",
  },
  faculty: {
    text: "text-emerald-400",
    iconBox: "border-emerald-400/25 bg-emerald-400/10 text-emerald-300",
    selected: "text-white",
    pillBg: "bg-gradient-to-r from-[#0F4C81] via-[#0891B2] to-[#10B981] shadow-md shadow-emerald-900/40",
    indicator: "bg-emerald-400",
    button:
      "from-[#0F4C81] via-[#0891B2] to-[#10B981] hover:brightness-110 shadow-emerald-900/35",
    focus: "focus:border-emerald-400/70 focus:ring-emerald-400/15",
    hover: "hover:text-emerald-300",
    topBar: "from-[#0F4C81] via-[#0891B2] to-[#10B981]",
  },
  admin: {
    text: "text-indigo-300",
    iconBox: "border-indigo-400/25 bg-indigo-400/10 text-indigo-300",
    selected: "text-white",
    pillBg: "bg-gradient-to-r from-[#312E81] via-[#4F46E5] to-[#2563EB] shadow-md shadow-indigo-900/40",
    indicator: "bg-indigo-400",
    button:
      "from-[#312E81] via-[#4F46E5] to-[#2563EB] hover:brightness-110 shadow-indigo-900/35",
    focus: "focus:border-indigo-400/70 focus:ring-indigo-400/15",
    hover: "hover:text-indigo-300",
    topBar: "from-[#312E81] via-[#4F46E5] to-[#06B6D4]",
  },
};

const LIGHT_ROLE_STYLES = {
  student: {
    text: "text-[#2563EB]",
    iconBox: "border-blue-200/80 bg-gradient-to-br from-blue-50 to-cyan-50 text-[#2563EB]",
    selected: "text-white",
    pillBg: "bg-gradient-to-r from-[#312E81] via-[#2563EB] to-[#0891B2] shadow-md shadow-blue-600/25",
    indicator: "bg-[#2563EB]",
    button:
      "from-[#312E81] via-[#2563EB] to-[#0891B2] hover:brightness-110 shadow-blue-900/20",
    focus: "focus:border-[#2563EB] focus:ring-[#2563EB]/12",
    hover: "hover:text-[#2563EB]",
    topBar: "from-[#312E81] via-[#2563EB] to-[#06B6D4]",
  },
  faculty: {
    text: "text-[#0891B2]",
    iconBox: "border-cyan-200/80 bg-gradient-to-br from-cyan-50 to-emerald-50 text-[#0891B2]",
    selected: "text-white",
    pillBg: "bg-gradient-to-r from-[#0F4C81] via-[#0891B2] to-[#10B981] shadow-md shadow-teal-600/25",
    indicator: "bg-[#10B981]",
    button:
      "from-[#0F4C81] via-[#0891B2] to-[#10B981] hover:brightness-110 shadow-teal-900/20",
    focus: "focus:border-[#0891B2] focus:ring-[#0891B2]/12",
    hover: "hover:text-[#0891B2]",
    topBar: "from-[#0F4C81] via-[#0891B2] to-[#10B981]",
  },
  admin: {
    text: "text-[#4F46E5]",
    iconBox: "border-indigo-200/80 bg-gradient-to-br from-indigo-50 to-blue-50 text-[#4F46E5]",
    selected: "text-white",
    pillBg: "bg-gradient-to-r from-[#312E81] via-[#4F46E5] to-[#2563EB] shadow-md shadow-indigo-600/25",
    indicator: "bg-[#4F46E5]",
    button:
      "from-[#312E81] via-[#4F46E5] to-[#2563EB] hover:brightness-110 shadow-indigo-900/20",
    focus: "focus:border-[#4F46E5] focus:ring-[#4F46E5]/12",
    hover: "hover:text-[#4F46E5]",
    topBar: "from-[#312E81] via-[#4F46E5] to-[#06B6D4]",
  },
};

const INITIAL_FORM = {
  mail: "",
  password: "",
  password1: "",
  password2: "",
};

export const LoginCard = ({
  initialRole = "student",
  className = "",
  embedded = false,
  theme = "light",
  onRoleChange,
}) => {
  const navigate = useNavigate();
  const { checkAuth, backendUrl } = useAppContext();
  const uniqueId = useId();

  const normalizedInitialRole = ROLE_STYLES[initialRole] ? initialRole : "student";
  const [role, setRole] = useState(normalizedInitialRole);
  const [formData, setFormData] = useState(INITIAL_FORM);

  const [showPassword, setShowPassword] = useState(false);
  const [showKey1, setShowKey1] = useState(false);
  const [showKey2, setShowKey2] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (ROLE_STYLES[initialRole]) {
      setRole(initialRole);
    }
  }, [initialRole]);

  const isLight = theme === "light";
  const styleSet = isLight ? LIGHT_ROLE_STYLES : ROLE_STYLES;
  const selectedRole = ROLES.find((item) => item.id === role) || ROLES[0];
  const ActiveIcon = selectedRole.icon;
  const activeStyle = styleSet[role];

  const handleRoleChange = (newRole) => {
    if (loading || !ROLE_STYLES[newRole]) return;
    setRole(newRole);
    onRoleChange?.(newRole);

    setFormData((prev) => ({
      ...prev,
      password: "",
      password1: "",
      password2: "",
    }));

    setShowPassword(false);
    setShowKey1(false);
    setShowKey2(false);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const validateForm = () => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const cleanMail = formData.mail.trim();

    if (!emailRegex.test(cleanMail)) {
      toast.error("Please enter a valid email address");
      return false;
    }

    if (role === "admin") {
      if (!formData.password1 || formData.password1.length < 6) {
        toast.error("Security Key 1 must be at least 6 characters");
        return false;
      }

      if (!formData.password2 || formData.password2.length < 6) {
        toast.error("Security Key 2 must be at least 6 characters");
        return false;
      }
    } else {
      if (!formData.password || formData.password.length < 6) {
        toast.error("Password must be at least 6 characters");
        return false;
      }
    }

    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || !validateForm()) return;

    try {
      setLoading(true);
      const cleanMail = formData.mail.trim().toLowerCase();
      const payload = { mail: cleanMail };

      if (role === "admin") {
        payload.password1 = formData.password1;
        payload.password2 = formData.password2;
      } else {
        payload.password = formData.password;
      }

      const { data } = await axios.post(
        `${backendUrl}/api/${role}/login`,
        payload,
        { withCredentials: true }
      );

      if (!data.success) {
        toast.error(data.message || "Login failed");
        return;
      }

      sessionStorage.setItem("role", role);
      if (data.token) {
        sessionStorage.setItem("visora_token", data.token);
        axios.defaults.headers.common["Authorization"] = `Bearer ${data.token}`;
      }

      const authenticated = await checkAuth(role, data.token || null);
      if (!authenticated) {
        toast.error("Session could not be verified. Please check backend connectivity and try again.");
        return;
      }

      toast.success(`Authenticated into ${selectedRole.label} OS`);

      if (role === "admin") {
        navigate("/admin/home", { replace: true });
      } else if (role === "faculty") {
        navigate("/faculty", { replace: true });
      } else {
        navigate("/student", { replace: true });
      }
    } catch (err) {
      console.error("[Login Error]", err);
      toast.error(err.response?.data?.message || "Invalid credentials or server error");
    } finally {
      setLoading(false);
    }
  };

  const inputClass = isLight
    ? `w-full rounded-xl border border-slate-200/90 bg-[#F6F9FC] py-3 pl-11 pr-12 text-sm font-medium text-[#060C1D] outline-none transition-all duration-200 placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:ring-4 ${activeStyle.focus}`
    : `w-full rounded-xl border border-white/[0.10] bg-[#060C1D]/85 py-3.5 pl-11 pr-12 text-sm font-medium text-white outline-none transition-all duration-200 placeholder:text-slate-500 hover:border-white/[0.18] focus:bg-[#0B152E] focus:ring-4 ${activeStyle.focus}`;

  const HeadingTag = embedded ? "h3" : "h2";

  return (
    <div
      className={`relative overflow-hidden rounded-[26px] ${
        isLight
          ? "border border-slate-200/90 bg-white shadow-[0_24px_60px_-20px_rgba(6,12,29,0.14)]"
          : "border border-white/[0.12] bg-[#0B152E]/95 shadow-2xl shadow-black/50 backdrop-blur-2xl"
      } ${className}`}
    >
      {/* Top Kinetic Aura Bar */}
      <div
        className={`h-1 w-full bg-gradient-to-r transition-all duration-500 ${activeStyle.topBar}`}
      />

      <div className="p-6 sm:p-8">
        {/* Card Header */}
        <div className="mb-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-2xl border transition-all duration-300 ${activeStyle.iconBox}`}
            >
              <ActiveIcon size={20} />
            </div>

            <div
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider ${
                isLight
                  ? "border-emerald-200/80 bg-emerald-50/90 text-emerald-700"
                  : "border-emerald-400/20 bg-emerald-400/10 text-emerald-300"
              }`}
            >
              <Shield size={12} />
              Encrypted Gateway
            </div>
          </div>

          <HeadingTag
            className={`font-display text-2xl font-bold tracking-tight ${
              isLight ? "text-[#060C1D]" : "text-white"
            }`}
          >
            Sign in to VisOra
          </HeadingTag>

          <p className={`mt-1 text-xs leading-5 ${isLight ? "text-slate-500" : "text-slate-400"}`}>
            {selectedRole.description}
          </p>
        </div>

        {/* Animated Segmented Role Switcher */}
        <div
          className={`mb-6 grid grid-cols-3 gap-1 rounded-2xl border p-1.5 ${
            isLight
              ? "border-slate-200/80 bg-[#F1F5FB]"
              : "border-white/[0.08] bg-[#060C1D]/90"
          }`}
        >
          {ROLES.map((r) => {
            const Icon = r.icon;
            const active = role === r.id;
            const style = styleSet[r.id];

            return (
              <button
                key={r.id}
                type="button"
                onClick={() => handleRoleChange(r.id)}
                disabled={loading}
                aria-pressed={active}
                className={`relative flex min-w-0 flex-col items-center gap-1 rounded-xl px-2 py-2.5 text-xs font-semibold transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${
                  active
                    ? style.selected
                    : isLight
                    ? "text-slate-600 hover:text-[#060C1D]"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={`visora-role-pill-${uniqueId}`}
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className={`absolute inset-0 rounded-xl ${style.pillBg}`}
                  />
                )}
                <Icon size={17} strokeWidth={2} className="relative z-10" />
                <span className="relative z-10">{r.label}</span>
              </button>
            );
          })}
        </div>

        {/* Credentials Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Email */}
          <div>
            <label
              htmlFor={`login-mail-${uniqueId}`}
              className={`mb-1.5 flex items-center justify-between text-xs font-semibold ${
                isLight ? "text-slate-700" : "text-slate-300"
              }`}
            >
              <span>Institutional email</span>
              <span
                className={`font-mono text-[10px] font-bold uppercase tracking-wider ${activeStyle.text}`}
              >
                {selectedRole.badge}
              </span>
            </label>

            <div className="relative">
              <Mail
                size={16}
                className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 ${
                  isLight ? "text-slate-400" : "text-slate-500"
                }`}
              />
              <input
                id={`login-mail-${uniqueId}`}
                type="email"
                name="mail"
                autoComplete="username"
                value={formData.mail}
                onChange={handleInputChange}
                placeholder={
                  role === "admin"
                    ? "admin@visora.edu"
                    : role === "faculty"
                    ? "faculty@visora.edu"
                    : "student@visora.edu"
                }
                required
                disabled={loading}
                className={inputClass}
              />
            </div>
          </div>

          {/* Role-Specific Credentials */}
          <AnimatePresence mode="wait" initial={false}>
            {role !== "admin" ? (
              <motion.div
                key="standard-auth"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
              >
                <label
                  htmlFor={`login-password-${uniqueId}`}
                  className={`mb-1.5 block text-xs font-semibold ${
                    isLight ? "text-slate-700" : "text-slate-300"
                  }`}
                >
                  Password
                </label>

                <div className="relative">
                  <LockKeyhole
                    size={16}
                    className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 ${
                      isLight ? "text-slate-400" : "text-slate-500"
                    }`}
                  />
                  <input
                    id={`login-password-${uniqueId}`}
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete="current-password"
                    value={formData.password}
                    onChange={handleInputChange}
                    placeholder="Enter your password"
                    required
                    disabled={loading}
                    className={inputClass}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className={`absolute right-3.5 top-1/2 -translate-y-1/2 transition ${
                      isLight ? "text-slate-400" : "text-slate-500"
                    } ${activeStyle.hover}`}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="admin-dual-key"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="space-y-3.5"
              >
                {/* Dual-Key Vault Banner */}
                <div
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-[11px] font-semibold ${
                    isLight
                      ? "border-indigo-200/80 bg-indigo-50/70 text-indigo-800"
                      : "border-indigo-400/20 bg-indigo-500/10 text-indigo-200"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <KeyRound size={13} />
                    Dual-Key Admin Vault Active
                  </span>
                  <span className="flex items-center gap-1.5 font-mono text-[10px]">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        formData.password1.length >= 6 ? "bg-emerald-500" : "bg-slate-300"
                      }`}
                    />
                    <span
                      className={`h-2 w-2 rounded-full ${
                        formData.password2.length >= 6 ? "bg-emerald-500" : "bg-slate-300"
                      }`}
                    />
                  </span>
                </div>

                {/* Key 1 */}
                <div>
                  <label
                    htmlFor={`login-password1-${uniqueId}`}
                    className={`mb-1.5 flex items-center justify-between text-xs font-semibold ${
                      isLight ? "text-slate-700" : "text-slate-300"
                    }`}
                  >
                    <span>Primary security key</span>
                    <span className="font-mono text-[10px] text-slate-400">KEY 01</span>
                  </label>
                  <div className="relative">
                    <LockKeyhole
                      size={16}
                      className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 ${
                        isLight ? "text-slate-400" : "text-slate-500"
                      }`}
                    />
                    <input
                      id={`login-password1-${uniqueId}`}
                      type={showKey1 ? "text" : "password"}
                      name="password1"
                      autoComplete="current-password"
                      value={formData.password1}
                      onChange={handleInputChange}
                      placeholder="Enter primary security key"
                      required
                      disabled={loading}
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey1((prev) => !prev)}
                      aria-label={showKey1 ? "Hide security key 1" : "Show security key 1"}
                      className={`absolute right-3.5 top-1/2 -translate-y-1/2 transition ${
                        isLight ? "text-slate-400" : "text-slate-500"
                      } ${activeStyle.hover}`}
                    >
                      {showKey1 ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {/* Key 2 */}
                <div>
                  <label
                    htmlFor={`login-password2-${uniqueId}`}
                    className={`mb-1.5 flex items-center justify-between text-xs font-semibold ${
                      isLight ? "text-slate-700" : "text-slate-300"
                    }`}
                  >
                    <span>Secondary security key</span>
                    <span className="font-mono text-[10px] text-slate-400">KEY 02</span>
                  </label>
                  <div className="relative">
                    <LockKeyhole
                      size={16}
                      className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 ${
                        isLight ? "text-slate-400" : "text-slate-500"
                      }`}
                    />
                    <input
                      id={`login-password2-${uniqueId}`}
                      type={showKey2 ? "text" : "password"}
                      name="password2"
                      autoComplete="current-password"
                      value={formData.password2}
                      onChange={handleInputChange}
                      placeholder="Enter secondary security key"
                      required
                      disabled={loading}
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey2((prev) => !prev)}
                      aria-label={showKey2 ? "Hide security key 2" : "Show security key 2"}
                      className={`absolute right-3.5 top-1/2 -translate-y-1/2 transition ${
                        isLight ? "text-slate-400" : "text-slate-500"
                      } ${activeStyle.hover}`}
                    >
                      {showKey2 ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Submit CTA */}
          <button
            type="submit"
            disabled={loading}
            className={`group relative mt-2 flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r px-4 py-3.5 text-sm font-bold text-white shadow-lg transition-all duration-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 ${activeStyle.button}`}
          >
            <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
            <span className="relative flex items-center gap-2">
              {loading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  Authenticating...
                </>
              ) : (
                <>
                  Enter {selectedRole.label} Workspace
                  <ArrowRight
                    size={16}
                    className="transition-transform duration-200 group-hover:translate-x-1"
                  />
                </>
              )}
            </span>
          </button>
        </form>

        {/* Bottom Security Trust Strip */}
        <div
          className={`mt-6 flex items-center justify-between border-t pt-4 text-[11px] ${
            isLight
              ? "border-slate-100 text-slate-500"
              : "border-white/[0.08] text-slate-400"
          }`}
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ShieldCheck size={14} className="text-emerald-500" />
            JWT + HTTP-Only Isolation
          </span>
          <span className="font-mono text-[10px] uppercase tracking-wider opacity-75">
            VisOra OS
          </span>
        </div>
      </div>
    </div>
  );
};

const Login = () => {
  const [searchParams] = useSearchParams();
  const initialRoleParam = searchParams.get("role") || "student";
  const [activeRole, setActiveRole] = useState(
    ROLE_STYLES[initialRoleParam] ? initialRoleParam : "student"
  );

  useEffect(() => {
    document.title = "Sign In | VisOra Autonomous Identity OS";
  }, []);

  useEffect(() => {
    if (ROLE_STYLES[initialRoleParam]) {
      setActiveRole(initialRoleParam);
    }
  }, [initialRoleParam]);

  const roleMeta = ROLES.find((r) => r.id === activeRole) || ROLES[0];

  return (
    <main className="grid min-h-[100dvh] w-full overflow-x-hidden bg-[#F4F7FC] text-[#060C1D] lg:grid-cols-[1.12fr_0.88fr]">
      {/* ================= LEFT STAGE: NEXT-LEVEL MIDNIGHT SAPPHIRE KINETIC IRIS SHOWCASE ================= */}
      <section className="visora-dark-hero relative hidden flex-col justify-between overflow-hidden p-10 text-white lg:flex xl:p-14">
        {/* Precision Optical Coordinate Grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.14]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(56, 189, 248, 0.25) 1px, transparent 1px), linear-gradient(90deg, rgba(56, 189, 248, 0.25) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
            maskImage: "radial-gradient(ellipse at 50% 45%, black 25%, transparent 78%)",
          }}
        />

        {/* Top Bar: Brand Wordmark + Return Overview */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link to="/" className="group">
            <VisOraWordmark
              dark
              size="md"
              badge="OS v3.5"
              subtitle="Autonomous Vision & Identity"
            />
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-slate-200 backdrop-blur-md transition hover:border-cyan-400/40 hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft size={14} />
            Platform Overview
          </Link>
        </div>

        {/* Center Optical Focus Stage */}
        <div className="relative z-10 my-auto py-8">
          <div className="flex flex-col items-start gap-8 xl:flex-row xl:items-center xl:gap-12">
            {/* Living Kinetic Iris Optical Emblem */}
            <div className="shrink-0">
              <KineticIrisCenterpiece accent={roleMeta.accentKey} />
            </div>

            {/* Dynamic Role-Synced Hero Copy */}
            <div className="min-w-0 max-w-md">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={roleMeta.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.24 }}
                >
                  <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-400/10 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                    <Sparkles size={12} />
                    {roleMeta.badge} · READY
                  </div>

                  <h1 className="font-display text-4xl font-extrabold leading-[1.1] tracking-tight text-white xl:text-[44px]">
                    {roleMeta.heroTitle}
                    <br />
                    <span className="visora-gradient-text-dark">{roleMeta.heroHighlight}</span>
                  </h1>

                  <p className="mt-4 text-sm leading-7 text-slate-300">
                    {roleMeta.heroCopy}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* Role Telemetry Capability Cards */}
          <div className="mt-10 grid max-w-2xl grid-cols-2 gap-4">
            {roleMeta.telemetry.map((item) => {
              const TIcon = item.icon;
              return (
                <div
                  key={item.label}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-md transition hover:border-cyan-400/30 hover:bg-white/[0.06]"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cyan-400/20 bg-gradient-to-br from-[#312E81]/60 to-[#0891B2]/40 text-cyan-300">
                      <TIcon size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-white">{item.label}</p>
                      <p className="truncate text-xs text-slate-400">{item.detail}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Integrated Architecture Status Bar */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-400">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-2.5 w-2.5">
              <span className="visora-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
            </span>
            <span className="font-medium text-slate-200">
              All VisOra Neural &amp; Portal Services Operational
            </span>
          </div>

          <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-wider text-slate-400">
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 size={12} className="text-cyan-400" /> ArcFace 512D
            </span>
            <span className="text-white/20">•</span>
            <span>FAISS Sub-ms</span>
            <span className="text-white/20">•</span>
            <span>rPPG Liveness</span>
          </div>
        </div>
      </section>

      {/* ================= RIGHT STAGE: PRECISION AUTHENTICATION STUDIO ================= */}
      <section className="relative flex min-w-0 w-full flex-col justify-between overflow-hidden px-4 py-5 sm:px-8 lg:px-10 xl:px-14">
        {/* Subtle Architectural Ceramic Grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              "radial-gradient(rgba(37, 99, 235, 0.14) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
            maskImage: "radial-gradient(ellipse at 50% 45%, black 35%, transparent 82%)",
          }}
        />

        {/* Mobile Top Navigation */}
        <div className="relative z-10 flex items-center justify-between lg:hidden">
          <Link to="/">
            <VisOraWordmark size="sm" subtitle="Identity OS" />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm"
          >
            <ArrowLeft size={13} />
            Overview
          </Link>
        </div>

        {/* Centered Login Studio */}
        <div className="relative z-10 mx-auto my-auto w-full max-w-[440px] py-8 lg:py-0">
          {/* Mobile Mini Hero Banner */}
          <div className="visora-dark-hero mb-4 flex items-center justify-between gap-3 rounded-2xl border border-white/10 p-4 text-white shadow-lg lg:hidden">
            <div className="min-w-0">
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                {roleMeta.badge}
              </span>
              <p className="mt-0.5 font-display text-base font-bold leading-snug">
                {roleMeta.heroTitle}{" "}
                <span className="text-cyan-300">{roleMeta.heroHighlight}</span>
              </p>
            </div>
            <img
              src="/visora-logo.svg"
              alt="VisOra"
              className="h-10 w-10 shrink-0 drop-shadow-[0_0_12px_rgba(34,211,238,0.45)]"
            />
          </div>

          <LoginCard
            initialRole={activeRole}
            onRoleChange={setActiveRole}
            theme="light"
          />

          <p className="mt-5 text-center text-xs text-slate-500">
            Integrated Institutional Platform ·{" "}
            <Link to="/" className="font-semibold text-[#2563EB] hover:underline">
              Explore VisOra Architecture
            </Link>
          </p>
        </div>

        {/* Footer */}
        <footer className="relative z-10 text-center text-[11px] font-medium text-slate-400">
          © 2026 VisOra Autonomous Vision &amp; Identity OS · Indian Patent App. No. 202641036876
        </footer>
      </section>
    </main>
  );
};

export default Login;
