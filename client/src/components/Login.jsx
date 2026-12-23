import React, { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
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
  Sparkles,
} from "lucide-react";
import { useAppContext } from "../context/AppContext";

const ROLES = [
  {
    id: "student",
    label: "Student",
    description: "Student portal",
    icon: GraduationCap,
  },
  {
    id: "faculty",
    label: "Faculty",
    description: "Faculty portal",
    icon: BriefcaseBusiness,
  },
  {
    id: "admin",
    label: "Admin",
    description: "Administration",
    icon: ShieldCheck,
  },
];

// Keep Tailwind classes as complete strings so they are detected by Vite.
const ROLE_STYLES = {
  student: {
    text: "text-blue-400",
    iconBox:
      "border-blue-400/20 bg-blue-400/10 text-blue-400",
    selected:
      "border-blue-400/30 bg-blue-400/10 text-blue-300 shadow-lg shadow-blue-950/20",
    indicator: "bg-blue-400",
    button:
      "from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 shadow-blue-950/40",
    focus:
      "focus:border-blue-400/60 focus:ring-blue-400/[0.07]",
    hover: "hover:text-blue-300",
    topLine: "via-blue-400/60",
    glow: "bg-blue-500/[0.06]",
  },
  faculty: {
    text: "text-emerald-400",
    iconBox:
      "border-emerald-400/20 bg-emerald-400/10 text-emerald-400",
    selected:
      "border-emerald-400/30 bg-emerald-400/10 text-emerald-300 shadow-lg shadow-emerald-950/20",
    indicator: "bg-emerald-400",
    button:
      "from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 shadow-emerald-950/40",
    focus:
      "focus:border-emerald-400/60 focus:ring-emerald-400/[0.07]",
    hover: "hover:text-emerald-300",
    topLine: "via-emerald-400/60",
    glow: "bg-emerald-500/[0.06]",
  },
  admin: {
    text: "text-violet-400",
    iconBox:
      "border-violet-400/20 bg-violet-400/10 text-violet-400",
    selected:
      "border-violet-400/30 bg-violet-400/10 text-violet-300 shadow-lg shadow-violet-950/20",
    indicator: "bg-violet-400",
    button:
      "from-violet-600 to-violet-500 hover:from-violet-500 hover:to-violet-400 shadow-violet-950/40",
    focus:
      "focus:border-violet-400/60 focus:ring-violet-400/[0.07]",
    hover: "hover:text-violet-300",
    topLine: "via-violet-400/60",
    glow: "bg-violet-500/[0.06]",
  },
};

const LIGHT_ROLE_STYLES = {
  student: {
    text: "text-blue-700",
    iconBox: "border-blue-200 bg-blue-50 text-blue-700",
    selected: "border-blue-600 bg-blue-50 text-blue-800 shadow-sm",
    indicator: "bg-blue-600",
    button:
      "from-blue-700 to-blue-600 hover:from-blue-800 hover:to-blue-700 shadow-blue-900/15",
    focus: "focus:border-blue-600 focus:ring-blue-600/10",
    hover: "hover:text-blue-700",
    topLine: "via-blue-600/50",
    glow: "bg-blue-500/[0.04]",
  },
  faculty: {
    text: "text-emerald-700",
    iconBox: "border-emerald-200 bg-emerald-50 text-emerald-700",
    selected: "border-emerald-600 bg-emerald-50 text-emerald-800 shadow-sm",
    indicator: "bg-emerald-600",
    button:
      "from-emerald-700 to-emerald-600 hover:from-emerald-800 hover:to-emerald-700 shadow-emerald-900/15",
    focus: "focus:border-emerald-600 focus:ring-emerald-600/10",
    hover: "hover:text-emerald-700",
    topLine: "via-emerald-600/50",
    glow: "bg-emerald-500/[0.04]",
  },
  admin: {
    text: "text-indigo-700",
    iconBox: "border-indigo-200 bg-indigo-50 text-indigo-700",
    selected: "border-indigo-600 bg-indigo-50 text-indigo-800 shadow-sm",
    indicator: "bg-indigo-600",
    button:
      "from-indigo-700 to-indigo-600 hover:from-indigo-800 hover:to-indigo-700 shadow-indigo-900/15",
    focus: "focus:border-indigo-600 focus:ring-indigo-600/10",
    hover: "hover:text-indigo-700",
    topLine: "via-indigo-600/50",
    glow: "bg-indigo-500/[0.04]",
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
  theme = "dark",
}) => {
  const navigate = useNavigate();
  const { checkAuth, backendUrl } = useAppContext();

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
  const selectedRole = ROLES.find((item) => item.id === role);
  const ActiveIcon = selectedRole.icon;
  const activeStyle = styleSet[role];

  const handleRoleChange = (newRole) => {
    if (loading || !ROLE_STYLES[newRole]) return;

    setRole(newRole);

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

      // Existing backend endpoint and request format are preserved.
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

      toast.success("Welcome back!");

      if (role === "admin") {
        navigate("/admin/home", { replace: true });
      } else if (role === "faculty") {
        navigate("/faculty", { replace: true });
      } else {
        navigate("/student", { replace: true });
      }
    } catch (err) {
      console.error("[Login Error]", err);

      toast.error(
        err.response?.data?.message ||
          "Invalid credentials or server error"
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass = isLight
    ? `
    w-full rounded-xl border border-slate-200
    bg-slate-50 py-3 pl-11 pr-12
    text-sm text-slate-900 outline-none
    transition-all duration-200
    placeholder:text-slate-400
    hover:border-slate-300
    focus:bg-white focus:ring-4
    ${activeStyle.focus}
  `
    : `
    w-full rounded-xl border border-white/[0.10]
    bg-[#080f20]/80 py-3.5 pl-11 pr-12
    text-sm text-white outline-none
    transition-all duration-200
    placeholder:text-slate-600
    hover:border-white/[0.18]
    focus:bg-[#0b1428] focus:ring-4
    ${activeStyle.focus}
  `;

  const HeadingTag = embedded ? "h3" : "h2";

  return (
    <div
      className={`relative overflow-hidden rounded-[24px] p-5 sm:p-7 ${
        isLight
          ? "border border-slate-200 bg-white shadow-xl shadow-slate-900/[0.06]"
          : "border border-white/[0.12] bg-[#0b1221]/95 shadow-2xl shadow-black/40 backdrop-blur-2xl"
      } ${className}`}
    >
      <div
        className={`absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent ${activeStyle.topLine} to-transparent transition-colors duration-300`}
      />

      {/* Card heading */}
      <div className="mb-6">
        <div className="mb-5 flex items-center justify-between">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors duration-300 ${activeStyle.iconBox}`}
          >
            <ActiveIcon size={19} />
          </div>

          <div
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[10px] font-medium ${
              isLight
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-emerald-400/15 bg-emerald-400/[0.06] text-emerald-300"
            }`}
          >
            <Shield size={12} />
            Secure sign in
          </div>
        </div>

        <HeadingTag
          className={`text-2xl font-semibold tracking-tight ${
            isLight ? "text-slate-900" : "text-white"
          }`}
        >
          Welcome back
        </HeadingTag>

        <p className={`mt-1.5 text-sm ${isLight ? "text-slate-600" : "text-slate-400"}`}>
          Sign in to continue to your workspace.
        </p>
      </div>

      {/* Role selector */}
      <div
        className={`mb-5 grid grid-cols-3 gap-2 rounded-2xl border p-1.5 ${
          isLight ? "border-slate-200 bg-slate-100/80" : "border-white/[0.07] bg-[#060b16]/80"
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
              className={`flex min-w-0 flex-col items-center gap-1.5 rounded-xl border px-1 py-2.5 transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${
                active
                  ? style.selected
                  : isLight
                  ? "border-transparent text-slate-500 hover:bg-white hover:text-slate-800"
                  : "border-transparent text-slate-500 hover:bg-white/[0.035] hover:text-slate-300"
              }`}
            >
              <Icon size={18} strokeWidth={1.8} />
              <span className="text-xs font-semibold">{r.label}</span>
            </button>
          );
        })}
      </div>

      {/* Selected role indicator */}
      <div
        className={`mb-5 flex items-center gap-2 text-xs ${
          isLight ? "text-slate-600" : "text-slate-400"
        }`}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full transition-colors duration-300 ${activeStyle.indicator}`}
        />
        <span>{selectedRole.description}</span>
        <span
          className={`ml-auto text-[10px] font-medium uppercase tracking-wider ${
            isLight ? "text-slate-400" : "text-slate-600"
          }`}
        >
          {role}
        </span>
      </div>

      {/* Login form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Email */}
        <div>
          <label
            htmlFor="login-mail"
            className={`mb-2 block text-xs font-medium ${
              isLight ? "text-slate-700" : "text-slate-300"
            }`}
          >
            Email address
          </label>

          <div className="relative">
            <Mail
              size={17}
              className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 ${
                isLight ? "text-slate-400" : "text-slate-500"
              }`}
            />

            <input
              id="login-mail"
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

        {/* Student and faculty password */}
        {role !== "admin" ? (
          <div>
            <label
              htmlFor="login-password"
              className={`mb-2 block text-xs font-medium ${
                isLight ? "text-slate-700" : "text-slate-300"
              }`}
            >
              Password
            </label>

            <div className="relative">
              <LockKeyhole
                size={17}
                className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 ${
                  isLight ? "text-slate-400" : "text-slate-500"
                }`}
              />

              <input
                id="login-password"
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
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Admin security key 1 */}
            <div>
              <label
                htmlFor="login-password1"
                className={`mb-2 flex items-center justify-between text-xs font-medium ${
                  isLight ? "text-slate-700" : "text-slate-300"
                }`}
              >
                <span>Primary security key</span>
                <span className={`text-[10px] ${isLight ? "text-slate-400" : "text-slate-600"}`}>
                  KEY 01
                </span>
              </label>

              <div className="relative">
                <LockKeyhole
                  size={17}
                  className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 ${
                    isLight ? "text-slate-400" : "text-slate-500"
                  }`}
                />

                <input
                  id="login-password1"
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
                  aria-label={showKey1 ? "Hide security key" : "Show security key"}
                  className={`absolute right-3.5 top-1/2 -translate-y-1/2 transition ${
                    isLight ? "text-slate-400" : "text-slate-500"
                  } ${activeStyle.hover}`}
                >
                  {showKey1 ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {/* Admin security key 2 */}
            <div>
              <label
                htmlFor="login-password2"
                className={`mb-2 flex items-center justify-between text-xs font-medium ${
                  isLight ? "text-slate-700" : "text-slate-300"
                }`}
              >
                <span>Secondary security key</span>
                <span className={`text-[10px] ${isLight ? "text-slate-400" : "text-slate-600"}`}>
                  KEY 02
                </span>
              </label>

              <div className="relative">
                <LockKeyhole
                  size={17}
                  className={`pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 ${
                    isLight ? "text-slate-400" : "text-slate-500"
                  }`}
                />

                <input
                  id="login-password2"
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
                  aria-label={showKey2 ? "Hide security key" : "Show security key"}
                  className={`absolute right-3.5 top-1/2 -translate-y-1/2 transition ${
                    isLight ? "text-slate-400" : "text-slate-500"
                  } ${activeStyle.hover}`}
                >
                  {showKey2 ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
          </>
        )}

              {/* Submit button */}
              <button
                type="submit"
                disabled={loading}
                className={`group relative mt-2 flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r px-4 py-3.5 text-sm font-semibold text-white shadow-lg transition duration-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 ${activeStyle.button}`}
              >
                <span className="absolute inset-0 translate-y-full bg-white/10 transition-transform duration-300 group-hover:translate-y-0" />

                <span className="relative flex items-center gap-2">
                  {loading ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                      Signing in...
                    </>
                  ) : (
                    <>
                      Sign in to VisOra
                      <ArrowRight
                        size={17}
                        className="transition-transform duration-200 group-hover:translate-x-1"
                      />
                    </>
                  )}
                </span>
              </button>
            </form>

      {/* Security footer */}
      <div className="mt-5 flex items-center justify-center gap-2 text-[10px] leading-5 text-slate-500">
        <ShieldCheck size={13} />
        Your institutional access is protected
      </div>
    </div>
  );
};

const Login = () => {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get("role") || "student";

  useEffect(() => {
    document.title = "Institutional Portal | VisOra";
  }, []);

  return (
    <main className="relative flex min-h-[100dvh] w-full items-center justify-center overflow-x-hidden bg-slate-50 px-4 py-5 font-sans text-slate-900 selection:bg-blue-100 selection:text-blue-900 sm:px-6 lg:py-6">
      {/* Subtle light architectural grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.45]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(226,232,240,0.7) 1px, transparent 1px), linear-gradient(90deg, rgba(226,232,240,0.7) 1px, transparent 1px)",
          backgroundSize: "52px 52px",
          maskImage: "radial-gradient(ellipse at 50% 30%, black 30%, transparent 80%)",
        }}
      />

      {/* Return to SaaS Overview link */}
      <div className="absolute left-4 top-4 z-20 sm:left-8 sm:top-6">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-slate-300 hover:text-[#0F4C81]"
        >
          <ArrowLeft size={14} />
          Back to VisOra Overview
        </Link>
      </div>

      {/* Main layout */}
      <div className="relative z-10 mt-12 grid w-full max-w-5xl items-center gap-8 lg:mt-0 lg:grid-cols-[1fr_430px] lg:gap-16">
        {/* Desktop branding panel */}
        <section className="hidden lg:block">
          <div className="mb-9 inline-flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
              <img
                src="/visora-logo.svg"
                alt="VisOra Logo"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Vis<span className="text-[#0F4C81]">Ora</span>
              </h1>
              <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                Intelligent Attendance
              </p>
            </div>
          </div>

          <div className="max-w-lg">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-[#0F4C81]">
              <Sparkles size={14} />
              Institutional Attendance Workspace
            </div>

            <h2 className="text-5xl font-bold leading-[1.15] tracking-tight text-slate-900 xl:text-6xl">
              Every presence.
              <br />
              <span className="text-[#0F4C81]">Precisely tracked.</span>
            </h2>

            <p className="mt-6 max-w-md text-sm leading-7 text-slate-600">
              A unified attendance experience for students, faculty, and
              administrators. Secure access to your institutional workspace.
            </p>
          </div>

          <div className="mt-9 grid max-w-lg grid-cols-2 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#0F4C81]">
                <ShieldCheck size={18} />
              </div>
              <p className="text-sm font-semibold text-slate-900">
                Secure access
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Role-based authentication
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                <Fingerprint size={18} />
              </div>
              <p className="text-sm font-semibold text-slate-900">
                One workspace
              </p>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Your campus, connected
              </p>
            </div>
          </div>

          <div className="mt-9 flex items-center gap-2 text-xs font-medium text-slate-500">
            <span className="relative flex h-2 w-2">
              <span className="visora-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-50" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" />
            </span>
            Built for a more connected campus
          </div>
        </section>

        {/* Login section */}
        <section className="mx-auto w-full max-w-[430px]">
          {/* Mobile branding */}
          <div className="mb-5 flex flex-col items-center text-center lg:hidden">
            <div className="mb-3 flex h-11 w-11 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
              <img
                src="/visora-logo.svg"
                alt="VisOra Logo"
                className="h-full w-full object-contain"
              />
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Vis<span className="text-[#0F4C81]">Ora</span>
            </h1>

            <p className="mt-1 text-xs text-slate-500">
              Intelligent Attendance Platform
            </p>
          </div>

          <LoginCard initialRole={initialRole} theme="light" />

          <footer className="mt-4 text-center text-[11px] text-slate-500">
            © 2026 VisOra. Secure Institutional Access.
          </footer>
        </section>
      </div>
    </main>
  );
};

export default Login;
