import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowRight,
  Award,
  Bot,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Github,
  Linkedin,
  Lock,
  Globe,
  Mail,
  MapPin,
  Menu,
  Phone,
  Radar,
  ScanFace,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { LoginCard } from "../components/Login";
import PortalShowcaseTabs from "../components/marketing/PortalShowcaseTabs";
import PilotRequestDialog from "../components/marketing/PilotRequestDialog";

const IMPACT_METRICS = [
  { value: "6,000+", label: "Identities Indexed", detail: "Sub-millisecond FAISS search (< 1.5 ms)" },
  { value: "0%", label: "Proxy Tolerance", detail: "Capillary rPPG pulse + Thermal IR liveness" },
  { value: "90%", label: "Roll-Call Time Saved", detail: "Reclaims 120+ faculty hours per semester" },
  { value: "100%", label: "Auditable Records", detail: "SHA-256 signed Telegram & EOD reports" },
];

const HERO_PREVIEW_STUDENTS = [
  { roll: "23071A6201", name: "Ananya Reddy", method: "ArcFace 512D + rPPG (74 BPM)", time: "09:14 AM", status: "Verified Present" },
  { roll: "23071A6208", name: "Karthik Varma", method: "ArcFace 512D + rPPG (71 BPM)", time: "09:14 AM", status: "Verified Present" },
  { roll: "23071A6219", name: "Divya Nair", method: "Doorway Reactivation · 18m Dwell", time: "09:26 AM", status: "Late Accepted" },
  { roll: "23071A6227", name: "Rohan Mehta", method: "Not detected in lecture window", time: "—", status: "Absent" },
];

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Connect Existing Cameras & Timetables",
    description:
      "Plug VisOra into your standard 1080p/4K classroom cameras and institutional schedules—zero proprietary kiosks, fingerprint pads, or turnstiles required.",
  },
  {
    step: "02",
    title: "Autonomous AI Verifies in the Background",
    description:
      "At an unpredictable offset into each lecture, VisOra runs 512D ArcFace matching, rPPG pulse liveness, and 15-minute dwell tracking to eliminate proxy fraud.",
  },
  {
    step: "03",
    title: "Instant Portal Sync & Executive Reports",
    description:
      "Faculty see pre-ticked rosters with one-click override, unfinalized classes auto-commit at 23:59, and SHA-256 verified cards dispatch live to Telegram.",
  },
];

const CURRENCIES = {
  INR: {
    code: "INR",
    symbol: "₹",
    locale: "en-IN",
    label: "INR (₹)",
    regionNote: "Prices in INR (excl. 18% GST). Works with existing classroom cameras—saving ₹18,000–₹40,000 per biometric terminal.",
  },
  USD: {
    code: "USD",
    symbol: "$",
    locale: "en-US",
    label: "USD ($)",
    regionNote: "Prices in USD. Works with existing IP/CCTV cameras—no proprietary biometric hardware kiosks required.",
  },
  EUR: {
    code: "EUR",
    symbol: "€",
    locale: "en-IE",
    label: "EUR (€)",
    regionNote: "Prices in EUR (excl. VAT). GDPR-ready & works with existing IP/CCTV classroom cameras.",
  },
};

function detectVisitorCurrency() {
  if (typeof window === "undefined") return "INR";
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const lang = (navigator.language || "").toLowerCase();

    if (tz.startsWith("Asia/Kolkata") || tz.startsWith("Asia/Calcutta") || lang.endsWith("-in")) {
      return "INR";
    }
    if (
      tz.startsWith("Europe/") ||
      tz === "GMT" ||
      tz === "UTC" ||
      lang.endsWith("-gb") ||
      lang.endsWith("-ie") ||
      lang.startsWith("de") ||
      lang.startsWith("fr") ||
      lang.startsWith("es") ||
      lang.startsWith("it") ||
      lang.startsWith("nl")
    ) {
      return "EUR";
    }
    if (tz.startsWith("America/") || tz.startsWith("US/") || tz.startsWith("Pacific/Honolulu") || lang.endsWith("-us")) {
      return "USD";
    }
  } catch {
    return "INR";
  }
  return "USD";
}

const PLANS = [
  {
    id: "campus-cloud",
    name: "Campus Starter",
    badge: "Fastest Launch",
    pricing: {
      INR: { annual: 20000, monthly: 1999 },
      USD: { annual: 299, monthly: 29 },
      EUR: { annual: 279, monthly: 27 },
    },
    description: "Turnkey cloud workspace for colleges, coaching centers, and departments up to 1,500 seats.",
    features: [
      "Up to 1,500 active student & staff identities",
      "Student, Faculty & Admin role portals",
      "Randomized timetable triggers & checkbox auto-ticking",
      "Real-time Telegram audit cards & 23:59 EOD sync",
      "99.9% managed cloud uptime SLA",
    ],
    highlighted: false,
  },
  {
    id: "university-hybrid",
    name: "University Growth",
    badge: "Most Popular",
    pricing: {
      INR: { annual: 50000, monthly: 4999 },
      USD: { annual: 699, monthly: 69 },
      EUR: { annual: 649, monthly: 64 },
    },
    description: "Hybrid edge neural engine + cloud dashboards built for multi-building campuses up to 15,000 seats.",
    features: [
      "Up to 15,000 identities in sub-ms FAISS index",
      "High-density SAHI 4K crowd slicing + Kalman tracking",
      "Capillary rPPG pulse + Thermal IR / PIR anti-spoofing",
      "Doorway latecomer reactivation & 15-min dwell engine",
      "Dual-key Admin governance & priority founder onboarding",
    ],
    highlighted: true,
  },
  {
    id: "sovereign-onprem",
    name: "Enterprise On-Premise",
    badge: "Air-Gapped Ready",
    pricing: null,
    unit: "Custom Quote",
    description: "Self-hosted Docker / Kubernetes deployment inside your institutional VPC with full data sovereignty.",
    features: [
      "Unlimited students, faculty & RTSP camera streams",
      "100% biometric data stays on campus servers",
      "Custom ERP / LMS / WhatsApp & Email integrations",
      "Commercial license for Patent App. 202641036876",
      "Dedicated architecture & deployment engineering",
    ],
    highlighted: false,
  },
];

const FOUNDER_CREDENTIALS = [
  "Co-Inventor, VisOra (Indian Patent App. No. 202641036876)",
  "5 Published Indian Patents & IEEE IC4-2027 Scopus Researcher",
  "B.Tech CSE (Data Science), VNR VJIET · 9.33 CGPA",
  "Oracle Cloud Infrastructure 2025 Certified Data Science Professional",
  "Production School ERP Architect (48+ modules across 3 roles)",
];

const MarketingHome = () => {
  const [gatewayRole, setGatewayRole] = useState("student");
  const [annualBilling, setAnnualBilling] = useState(true);
  const [currencyCode, setCurrencyCode] = useState(() => detectVisitorCurrency());
  const [studentsCount, setStudentsCount] = useState(3200);
  const [classroomsCount, setClassroomsCount] = useState(45);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [pilotOpen, setPilotOpen] = useState(false);
  const [pilotPreset, setPilotPreset] = useState({ seats: 3200, plan: "university-hybrid" });
  const [contactForm, setContactForm] = useState({
    name: "",
    organization: "",
    email: "",
    message: "",
  });
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    document.title = "VisOra — Autonomous AI Attendance Platform";
  }, []);

  const activeCurrency = CURRENCIES[currencyCode] || CURRENCIES.INR;
  const lecturesPerMonth = classroomsCount * 5 * 22;
  const hoursSavedMonthly = Math.round((lecturesPerMonth * 6) / 60);
  const recommendedTierId =
    studentsCount <= 1500
      ? "campus-cloud"
      : studentsCount <= 15000
      ? "university-hybrid"
      : "sovereign-onprem";
  const recommendedTierName =
    PLANS.find((p) => p.id === recommendedTierId)?.name || "University Growth";

  const openPilotWithPreset = (planId = recommendedTierId, seats = studentsCount) => {
    setPilotPreset({ plan: planId, seats });
    setPilotOpen(true);
    setMobileMenuOpen(false);
  };

  const handleContactChange = (e) => {
    const { name, value } = e.target;
    setContactForm((prev) => ({ ...prev, [name]: value }));
  };

  const contactSubject = `VisOra Inquiry from ${contactForm.name || "Prospective Institution"}${
    contactForm.organization ? ` (${contactForm.organization})` : ""
  }`;
  const contactBody = [
    `Name: ${contactForm.name || "N/A"}`,
    `Organization: ${contactForm.organization || "N/A"}`,
    `Email: ${contactForm.email || "N/A"}`,
    "",
    contactForm.message || "I would like to schedule a VisOra product demo.",
  ].join("\n");
  const contactGmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=gattuvishnuphani@gmail.com&su=${encodeURIComponent(
    contactSubject
  )}&body=${encodeURIComponent(contactBody)}`;
  const contactMailtoUrl = `mailto:gattuvishnuphani@gmail.com?subject=${encodeURIComponent(
    contactSubject
  )}&body=${encodeURIComponent(contactBody)}`;

  const handleDirectContact = (e) => {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.email.trim()) {
      toast.error("Please enter your name and email address.");
      return;
    }
    setContactSent(true);
    window.open(contactGmailUrl, "_blank", "noopener,noreferrer");
    toast.success("Opened pre-filled Gmail draft to Vishnu Phani Gattu");
  };

  return (
    <div className="min-h-screen bg-white text-slate-900 selection:bg-blue-100 selection:text-blue-900">
      {/* Skip Link */}
      <a
        href="#main-content"
        className="visually-hidden fixed left-4 top-4 z-50 rounded-xl bg-[#0F4C81] px-4 py-2 text-sm font-semibold text-white shadow-lg"
      >
        Skip to main content
      </a>

      {/* Launch Announcement Strip */}
      <div className="border-b border-blue-100 bg-blue-50/70 px-4 py-2 text-center text-xs font-medium text-slate-700">
        <span className="inline-flex flex-wrap items-center justify-center gap-2">
          <span className="rounded-full bg-[#0F4C81] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
            Product Launch
          </span>
          <span>
            VisOra 2.0 is live — Patented Autonomous AI Attendance (Indian Patent No. 202641036876)
          </span>
          <a
            href="#contact"
            className="inline-flex items-center gap-1 font-semibold text-[#0F4C81] hover:underline"
          >
            Talk to the founder <ArrowRight size={12} />
          </a>
        </span>
      </div>

      {/* Sticky Light SaaS Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-1.5">
              <img
                src="/visora-logo.svg"
                alt="VisOra"
                className="h-full w-full object-contain"
              />
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-900">
              Vis<span className="text-[#0F4C81]">Ora</span>
            </span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#product" className="transition hover:text-slate-950">
              Product
            </a>
            <a href="#how-it-works" className="transition hover:text-slate-950">
              How It Works
            </a>
            <a href="#solutions" className="transition hover:text-slate-950">
              Solutions
            </a>
            <a href="#pricing" className="transition hover:text-slate-950">
              Pricing
            </a>
            <a href="#contact" className="transition hover:text-slate-950">
              Contact
            </a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              to="/portal"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-semibold text-slate-800 transition hover:border-[#0F4C81]/40 hover:bg-blue-50 hover:text-[#0F4C81]"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Open VisOra App
            </Link>
            <button
              type="button"
              onClick={() => openPilotWithPreset()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F4C81] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0c3d68]"
            >
              Start Free Pilot
              <ArrowRight size={15} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 md:hidden"
          >
            {mobileMenuOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <nav
            id="mobile-nav-drawer"
            aria-label="Mobile"
            className="border-t border-slate-200 bg-white px-4 py-4 md:hidden"
          >
            <div className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
              {[
                { href: "#product", label: "Product" },
                { href: "#how-it-works", label: "How It Works" },
                { href: "#solutions", label: "Solutions" },
                { href: "#portal-gateway", label: "Live System Access" },
                { href: "#pricing", label: "Pricing" },
                { href: "#contact", label: "Contact Founder" },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2 hover:bg-slate-50"
                >
                  {item.label}
                </a>
              ))}
              <div className="mt-2 grid grid-cols-2 gap-2.5 border-t border-slate-200 pt-3">
                <Link
                  to="/portal"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-center text-sm font-semibold text-slate-800"
                >
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Open VisOra App
                </Link>
                <button
                  type="button"
                  onClick={() => openPilotWithPreset()}
                  className="rounded-xl bg-[#0F4C81] px-3 py-2.5 text-center text-sm font-semibold text-white"
                >
                  Start Pilot
                </button>
              </div>
            </div>
          </nav>
        )}
      </header>

      <main id="main-content" tabIndex={-1} className="outline-none">
        {/* CENTERED SAAS PRODUCT LAUNCH HERO */}
        <section className="relative overflow-hidden border-b border-slate-200 bg-[radial-gradient(ellipse_at_top,rgba(15,76,129,0.08),transparent_55%)] pb-20 pt-16 sm:pt-20 lg:pb-24 lg:pt-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            {/* Centered Launch Copy */}
            <div className="mx-auto max-w-3xl text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0F4C81] shadow-sm">
                <Sparkles size={14} />
                <span>Now Available for Universities, Colleges &amp; Enterprise Campuses</span>
              </div>

              <h1 className="mt-6 text-4xl font-bold leading-[1.1] tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
                Attendance that runs itself.{" "}
                <span className="text-[#0F4C81]">Verified by science.</span>
              </h1>

              <p className="mx-auto mt-6 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
                VisOra transforms standard classroom cameras into an invisible, spoof-proof
                attendance service—combining 512D ArcFace recognition, capillary pulse liveness, and
                automatic roster sync so faculty never waste lecture time on roll calls again.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
                <Link
                  to="/portal"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0F4C81] px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-blue-900/15 transition hover:bg-[#0c3d68]"
                >
                  Launch Institutional Portal
                  <ArrowRight size={16} />
                </Link>

                <button
                  type="button"
                  onClick={() => openPilotWithPreset()}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:border-slate-400 hover:bg-slate-50"
                >
                  Book a Live Demo
                </button>

                <a
                  href="#portal-gateway"
                  className="inline-flex items-center gap-1 px-3 py-2 text-sm font-semibold text-[#0F4C81] hover:underline"
                >
                  Sign in on this page ↓
                </a>
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-emerald-600" />
                  Works with existing IP/CCTV cameras
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-[#0F4C81]" />
                  Patented 5-Phase Architecture
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock size={14} className="text-teal-700" />
                  Cloud SaaS or On-Premise Docker
                </span>
              </div>
            </div>

            {/* Clean Light SaaS Product Launch Showcase Window */}
            <div className="mx-auto mt-14 max-w-5xl">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/[0.08]">
                {/* Browser Chrome Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                    <span className="ml-2 rounded-md border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
                      visora.cloud / faculty / live-session
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      Autonomous Capture Synced
                    </span>
                    <Link
                      to="/portal?role=faculty"
                      className="text-xs font-semibold text-[#0F4C81] hover:underline"
                    >
                      Open Live App →
                    </Link>
                  </div>
                </div>

                {/* Product UI Body */}
                <div className="p-5 sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#0F4C81]">
                        CS-304 · Artificial Intelligence &amp; Vision · Section A
                      </p>
                      <h2 className="mt-1 text-lg font-bold text-slate-900 sm:text-xl">
                        Morning Lecture Roster — Auto-Ticked &amp; Liveness Verified
                      </h2>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">
                        Stochastic Trigger: +14 min
                      </span>
                      <span className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white">
                        Telegram Card Sent
                      </span>
                    </div>
                  </div>

                  {/* Mini KPI Row */}
                  <div className="mt-5 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <p className="text-xs font-medium text-slate-500">Verified Attendance</p>
                      <p className="mt-1 text-2xl font-bold text-slate-900">
                        58 <span className="text-sm font-medium text-slate-500">/ 60 (96.7%)</span>
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <p className="text-xs font-medium text-slate-500">Anti-Spoof Liveness</p>
                      <p className="mt-1 text-2xl font-bold text-emerald-700">
                        100% <span className="text-sm font-medium text-slate-500">rPPG + Thermal</span>
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <p className="text-xs font-medium text-slate-500">FAISS Vector Search</p>
                      <p className="mt-1 text-2xl font-bold text-[#0F4C81]">
                        1.18 ms <span className="text-sm font-medium text-slate-500">avg match</span>
                      </p>
                    </div>
                  </div>

                  {/* Clean Roster Table */}
                  <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                        <tr>
                          <th scope="col" className="px-4 py-3">Roll No</th>
                          <th scope="col" className="px-4 py-3">Student</th>
                          <th scope="col" className="px-4 py-3">Verification Telemetry</th>
                          <th scope="col" className="px-4 py-3">Timestamp</th>
                          <th scope="col" className="px-4 py-3 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {HERO_PREVIEW_STUDENTS.map((row) => (
                          <tr key={row.roll} className="hover:bg-slate-50/70">
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium text-slate-600">
                              {row.roll}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                              {row.name}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600">{row.method}</td>
                            <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                              {row.time}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right">
                              <span
                                className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                  row.status === "Absent"
                                    ? "border-rose-200 bg-rose-50 text-rose-700"
                                    : row.status === "Late Accepted"
                                    ? "border-amber-200 bg-amber-50 text-amber-800"
                                    : "border-emerald-200 bg-emerald-50 text-emerald-700"
                                }`}
                              >
                                {row.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* BUSINESS OUTCOMES STRIP */}
        <section className="border-b border-slate-200 bg-slate-50 py-12">
          <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
            {IMPACT_METRICS.map((item) => (
              <div key={item.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-3xl font-bold tracking-tight text-[#0F4C81]">{item.value}</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">{item.label}</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">{item.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* PRODUCT LAUNCH BENTO GRID */}
        <section id="product" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-[#0F4C81]">
              Built for Real Classrooms
            </span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
              Everything your institution needs to automate attendance.
            </h2>
            <p className="mt-3 text-base leading-7 text-slate-600">
              Engineered from the ground up to solve distant faces, spoof attempts, proxy buddy
              rings, and end-of-day administrative bottlenecks.
            </p>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-12">
            {/* Wide Bento Card 1 */}
            <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-7 shadow-sm lg:col-span-7">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-[#0F4C81]">
                  <ScanFace size={22} />
                </div>
                <h3 className="mt-5 text-xl font-bold text-slate-900">
                  High-Density Crowd Recognition Without Bottlenecks
                </h3>
                <p className="mt-2.5 text-sm leading-6 text-slate-600">
                  No queues at biometric kiosks. VisOra slices 1080p/4K lecture feeds into
                  overlapping SAHI patches, aligns faces with RetinaFace/SCRFD, and matches 512-D
                  ArcFace embeddings across 6,000+ identities in under 1.5 ms via FAISS.
                </p>
              </div>
              <div className="mt-6 flex flex-wrap gap-2">
                {["512D ArcFace", "FAISS IndexFlatIP", "SAHI 4K Tiling", "Kalman SORT Tracking"].map((tag) => (
                  <span
                    key={tag}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </article>

            {/* Bento Card 2 */}
            <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-7 shadow-sm lg:col-span-5">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                  <ShieldCheck size={22} />
                </div>
                <h3 className="mt-5 text-xl font-bold text-slate-900">
                  Capillary Pulse Anti-Spoofing
                </h3>
                <p className="mt-2.5 text-sm leading-6 text-slate-600">
                  Extracts subtle cardiac blood volume pulse signals (CHROM rPPG, SNR &gt; 2.0 dB)
                  and fuses Thermal IR &amp; PIR telemetry—rejecting printed photos, masks, and
                  phone screen replays automatically.
                </p>
              </div>
              <p className="mt-6 text-xs font-semibold text-emerald-700">
                ✓ Hard temperature veto (31°C – 41.5°C)
              </p>
            </article>

            {/* Bento Card 3 */}
            <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-7 shadow-sm lg:col-span-5">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-teal-200 bg-teal-50 text-teal-700">
                  <Radar size={22} />
                </div>
                <h3 className="mt-5 text-xl font-bold text-slate-900">
                  Unpredictable Anti-Proxy Capture
                </h3>
                <p className="mt-2.5 text-sm leading-6 text-slate-600">
                  APScheduler triggers capture at a randomized offset (10–25 min into class) while
                  doorway reactivation and 15-minute continuous dwell-time separate genuine
                  latecomers from transient passersby.
                </p>
              </div>
              <p className="mt-6 text-xs font-semibold text-teal-700">
                ✓ Eliminates early walk-outs &amp; buddy attendance
              </p>
            </article>

            {/* Wide Bento Card 4 */}
            <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-7 shadow-sm lg:col-span-7">
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-700">
                  <Bot size={22} />
                </div>
                <h3 className="mt-5 text-xl font-bold text-slate-900">
                  Auto-Ticked Rosters, 23:59 Auto-Commit &amp; Telegram Audit Cards
                </h3>
                <p className="mt-2.5 text-sm leading-6 text-slate-600">
                  Verified tracks buffer in memory during lectures, auto-tick faculty portal
                  checkboxes with manual override support, auto-commit unfinalized sessions at
                  23:59, and dispatch SHA-256 signed summary cards to institutional Telegram channels.
                </p>
              </div>
              <div className="mt-6 flex flex-wrap gap-2">
                {["Zero-Lock Memory Buffer", "Binary Checkbox Sync", "23:59 EOD Worker", "SHA-256 Audit Cards"].map((tag) => (
                  <span
                    key={tag}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </article>
          </div>
        </section>

        {/* HOW IT WORKS (3-STEP LAUNCH FLOW) */}
        <section id="how-it-works" className="border-y border-slate-200 bg-slate-50 py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700">
                <Clock size={14} className="text-[#0F4C81]" />
                Rapid Campus Rollout
              </span>
              <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                Go live across your campus in 3 simple steps.
              </h2>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {HOW_IT_WORKS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 font-mono text-sm font-bold text-[#0F4C81]">
                    {item.step}
                  </span>
                  <h3 className="mt-5 text-lg font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ROLE SOLUTIONS SHOWCASE */}
        <section id="solutions" className="bg-white py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                  <Users size={14} />
                  Unified Campus Workspaces
                </span>
                <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                  Purpose-built portals for Faculty, Admins, and Students.
                </h2>
                <p className="mt-2.5 text-sm leading-7 text-slate-600 sm:text-base">
                  Explore how each stakeholder interacts with VisOra in production.
                </p>
              </div>
              <Link
                to="/portal"
                className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-sm transition hover:bg-slate-50"
              >
                Open Full Portal
                <ArrowRight size={15} />
              </Link>
            </div>

            <PortalShowcaseTabs />
          </div>
        </section>

        {/* MOUNTED LIVE INSTITUTIONAL PORTAL */}
        <section id="portal-gateway" className="border-y border-slate-200 bg-slate-50 py-20">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_430px] lg:px-8">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-3 py-1 text-xs font-semibold text-[#0F4C81] shadow-sm">
                <ShieldCheck size={14} />
                Live Institutional Portal
              </span>
              <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                Already a VisOra campus? Sign in right here.
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-7 text-slate-600 sm:text-base">
                The live VisOra authentication portal is mounted directly here and connects to your
                deployed institutional backend—or open the dedicated full-screen sign-in page at{" "}
                <Link to="/portal" className="font-semibold text-[#0F4C81] hover:underline">
                  /portal
                </Link>
                .
              </p>

              {/* Quick Role Presets */}
              <div className="mt-7">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Select your workspace role
                </p>
                <div className="mt-3 flex flex-wrap gap-2.5">
                  {[
                    { id: "student", label: "Student Portal" },
                    { id: "faculty", label: "Faculty Portal" },
                    { id: "admin", label: "Admin Dual-Key" },
                  ].map((item) => {
                    const active = gatewayRole === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setGatewayRole(item.id)}
                        className={`rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                          active
                            ? "border-[#0F4C81] bg-[#0F4C81] text-white shadow-sm"
                            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-8 grid max-w-lg gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="text-xs font-bold text-slate-900">HTTP-Only Cookie Sessions</p>
                  <p className="mt-1 text-xs leading-5 text-slate-600">
                    Role-isolated JWT sessions keep student, faculty, and admin workspaces secure.
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <p className="text-xs font-bold text-slate-900">Dedicated Login Screen</p>
                  <p className="mt-1 text-xs leading-5 text-slate-600">
                    Need the standalone sign-in view?{" "}
                    <Link
                      to={`/portal?role=${gatewayRole}`}
                      className="font-semibold text-[#0F4C81] hover:underline"
                    >
                      Open /portal →
                    </Link>
                  </p>
                </div>
              </div>
            </div>

            {/* Mounted Light LoginCard */}
            <div className="mx-auto w-full max-w-[430px]">
              <LoginCard embedded theme="light" initialRole={gatewayRole} />
            </div>
          </div>
        </section>

        {/* PRICING & ROI ESTIMATOR */}
        <section id="pricing" className="bg-white py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-[#0F4C81]">
                  <Building2 size={14} />
                  Simple Institutional Pricing
                </span>
                <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                  Plans built for single departments or multi-campus universities.
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-3 self-start">
                {/* Auto-detected Currency Selector */}
                <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
                  <Globe size={14} className="text-[#0F4C81]" />
                  <label htmlFor="pricing-currency" className="sr-only">
                    Currency
                  </label>
                  <select
                    id="pricing-currency"
                    value={currencyCode}
                    onChange={(e) => setCurrencyCode(e.target.value)}
                    className="bg-transparent text-xs font-semibold text-slate-700 outline-none"
                  >
                    {Object.values(CURRENCIES).map((curr) => (
                      <option key={curr.code} value={curr.code}>
                        {curr.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1.5">
                  <button
                    type="button"
                    onClick={() => setAnnualBilling(true)}
                    aria-pressed={annualBilling}
                    className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
                      annualBilling
                        ? "bg-[#0F4C81] text-white shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Yearly (Save 20%)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnnualBilling(false)}
                    aria-pressed={!annualBilling}
                    className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
                      !annualBilling
                        ? "bg-[#0F4C81] text-white shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Monthly
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-3">
              {PLANS.map((plan) => {
                const tierPricing = plan.pricing ? plan.pricing[currencyCode] : null;
                const price = tierPricing
                  ? annualBilling
                    ? tierPricing.annual
                    : tierPricing.monthly
                  : null;
                const billingUnit = annualBilling ? "/ campus / year" : "/ campus / month";
                return (
                  <div
                    key={plan.id}
                    className={`flex flex-col justify-between rounded-2xl border bg-white p-7 ${
                      plan.highlighted
                        ? "border-[#0F4C81] shadow-xl shadow-blue-900/[0.08] ring-1 ring-[#0F4C81]/20"
                        : "border-slate-200 shadow-sm"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xl font-bold text-slate-900">{plan.name}</h3>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                            plan.highlighted
                              ? "bg-blue-50 text-[#0F4C81]"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {plan.badge}
                        </span>
                      </div>

                      <div className="mt-5 flex items-baseline gap-1.5">
                        {price !== null ? (
                          <>
                            <span className="text-4xl font-bold tracking-tight text-slate-950">
                              {activeCurrency.symbol}
                              {price.toLocaleString(activeCurrency.locale)}
                            </span>
                            <span className="text-xs font-medium text-slate-500">
                              {billingUnit}
                            </span>
                          </>
                        ) : (
                          <span className="text-2xl font-bold tracking-tight text-[#0F4C81]">
                            {plan.unit}
                          </span>
                        )}
                      </div>

                      <p className="mt-3 text-sm leading-6 text-slate-600">{plan.description}</p>

                      <ul className="mt-6 space-y-3 border-t border-slate-100 pt-6">
                        {plan.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2.5">
                            <Check size={16} className="mt-0.5 shrink-0 text-emerald-600" />
                            <span className="text-xs leading-5 text-slate-600">{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => openPilotWithPreset(plan.id)}
                      className={`mt-8 w-full rounded-xl px-4 py-3 text-sm font-semibold transition ${
                        plan.highlighted
                          ? "bg-[#0F4C81] text-white shadow-sm hover:bg-[#0c3d68]"
                          : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                      }`}
                    >
                      {price !== null ? `Start ${plan.name} Pilot` : "Contact Founder"}
                    </button>
                  </div>
                );
              })}
            </div>

            <p className="mt-5 text-center text-xs text-slate-500">
              {activeCurrency.regionNote}
            </p>

            {/* Interactive Campus ROI Estimator */}
            <div className="mt-12 rounded-2xl border border-slate-200 bg-slate-50 p-6 sm:p-8">
              <div className="grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr]">
                <div>
                  <h3 className="text-xl font-bold text-slate-900">
                    Campus Time-Savings &amp; Sizing Calculator
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600">
                    Estimate monthly instructional hours reclaimed by replacing manual roll calls
                    (~6 min/lecture) with VisOra autonomous attendance.
                  </p>

                  <div className="mt-6 grid gap-6 sm:grid-cols-2">
                    <div>
                      <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                        <label htmlFor="roi-students" className="text-slate-700">
                          Student Population
                        </label>
                        <span className="font-mono text-[#0F4C81]">
                          {studentsCount.toLocaleString()} seats
                        </span>
                      </div>
                      <input
                        id="roi-students"
                        type="range"
                        min="500"
                        max="25000"
                        step="500"
                        value={studentsCount}
                        onChange={(e) => setStudentsCount(Number(e.target.value))}
                        className="w-full accent-[#0F4C81]"
                      />
                    </div>

                    <div>
                      <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                        <label htmlFor="roi-classrooms" className="text-slate-700">
                          Active Classrooms
                        </label>
                        <span className="font-mono text-[#0F4C81]">
                          {classroomsCount} rooms
                        </span>
                      </div>
                      <input
                        id="roi-classrooms"
                        type="range"
                        min="10"
                        max="300"
                        step="5"
                        value={classroomsCount}
                        onChange={(e) => setClassroomsCount(Number(e.target.value))}
                        className="w-full accent-[#0F4C81]"
                      />
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="grid grid-cols-2 gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Time Reclaimed / Mo
                      </p>
                      <p className="mt-1 text-2xl font-bold text-emerald-700">
                        {hoursSavedMonthly.toLocaleString()} hrs
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Recommended Plan
                      </p>
                      <p className="mt-1 text-lg font-bold text-[#0F4C81]">{recommendedTierName}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-600">
                      ~{lecturesPerMonth.toLocaleString()} automated sessions / mo
                    </span>
                    <button
                      type="button"
                      onClick={() => openPilotWithPreset(recommendedTierId, studentsCount)}
                      className="rounded-xl bg-[#0F4C81] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0c3d68]"
                    >
                      Configure Pilot →
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FOUNDER & DIRECT CONTACT SECTION */}
        <section id="contact" className="border-t border-slate-200 bg-slate-50 py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-10 lg:grid-cols-[1.05fr_0.95fr]">
              {/* Founder Bio & Direct Contact Cards */}
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-3 py-1 text-xs font-semibold text-[#0F4C81] shadow-sm">
                  <Award size={14} />
                  Founder &amp; Co-Inventor
                </span>
                <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
                  Built &amp; supported directly by Vishnu Phani Gattu.
                </h2>
                <p className="mt-3 text-sm leading-7 text-slate-600 sm:text-base">
                  Whether you want to deploy VisOra across your institution, integrate with an
                  existing school/college ERP, or license the patented neural architecture, reach
                  out directly for a live walkthrough and deployment blueprint.
                </p>

                {/* Founder Credentials List */}
                <ul className="mt-6 space-y-2.5">
                  {FOUNDER_CREDENTIALS.map((cred) => (
                    <li key={cred} className="flex items-start gap-2.5 text-sm text-slate-700">
                      <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#0F4C81]" />
                      <span>{cred}</span>
                    </li>
                  ))}
                </ul>

                {/* Direct Contact Info Cards */}
                <div className="mt-8 grid gap-3 sm:grid-cols-2">
                  <a
                    href="mailto:gattuvishnuphani@gmail.com"
                    className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-[#0F4C81]"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#0F4C81]">
                      <Mail size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Email
                      </p>
                      <p className="truncate text-sm font-semibold text-slate-900">
                        gattuvishnuphani@gmail.com
                      </p>
                    </div>
                  </a>

                  <a
                    href="tel:+918341426446"
                    className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-[#0F4C81]"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                      <Phone size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Phone / WhatsApp
                      </p>
                      <p className="text-sm font-semibold text-slate-900">+91 8341426446</p>
                    </div>
                  </a>

                  <a
                    href="https://www.linkedin.com/in/GattuVishnuPhani"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-[#0F4C81]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                        <Linkedin size={18} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          LinkedIn
                        </p>
                        <p className="truncate text-sm font-semibold text-slate-900">
                          /in/GattuVishnuPhani
                        </p>
                      </div>
                    </div>
                    <ExternalLink size={14} className="shrink-0 text-slate-400" />
                  </a>

                  <a
                    href="https://github.com/VISHNUGATTU"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-[#0F4C81]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-800">
                        <Github size={18} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          GitHub
                        </p>
                        <p className="truncate text-sm font-semibold text-slate-900">
                          @VISHNUGATTU
                        </p>
                      </div>
                    </div>
                    <ExternalLink size={14} className="shrink-0 text-slate-400" />
                  </a>
                </div>

                <p className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                  <MapPin size={14} className="text-slate-400" />
                  Hyderabad, Telangana, India · VNR Vignana Jyothi Institute of Engineering &amp; Technology
                </p>
              </div>

              {/* Direct Inquiry Card */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-lg shadow-slate-900/[0.04] sm:p-8">
                <h3 className="text-xl font-bold text-slate-900">Send a Direct Inquiry</h3>
                <p className="mt-1 text-sm text-slate-600">
                  Message Vishnu Phani Gattu directly for demos, pilot pricing, or custom ERP
                  integrations.
                </p>

                <form onSubmit={handleDirectContact} className="mt-6 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="contact-name" className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Your Name
                      </label>
                      <input
                        id="contact-name"
                        name="name"
                        type="text"
                        required
                        autoComplete="name"
                        value={contactForm.name}
                        onChange={handleContactChange}
                        placeholder="Dr. Rajesh Kumar"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0F4C81] focus:bg-white focus:ring-2 focus:ring-blue-600/15"
                      />
                    </div>

                    <div>
                      <label htmlFor="contact-org" className="mb-1.5 block text-xs font-semibold text-slate-700">
                        Institution / Company
                      </label>
                      <input
                        id="contact-org"
                        name="organization"
                        type="text"
                        autoComplete="organization"
                        value={contactForm.organization}
                        onChange={handleContactChange}
                        placeholder="Campus or Enterprise Name"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0F4C81] focus:bg-white focus:ring-2 focus:ring-blue-600/15"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="contact-email" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Work Email
                    </label>
                    <input
                      id="contact-email"
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      value={contactForm.email}
                      onChange={handleContactChange}
                      placeholder="you@institution.edu"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0F4C81] focus:bg-white focus:ring-2 focus:ring-blue-600/15"
                    />
                  </div>

                  <div>
                    <label htmlFor="contact-message" className="mb-1.5 block text-xs font-semibold text-slate-700">
                      How can we help?
                    </label>
                    <textarea
                      id="contact-message"
                      name="message"
                      rows={4}
                      value={contactForm.message}
                      onChange={handleContactChange}
                      placeholder="Tell us about your student count, classrooms, or pilot timeline..."
                      className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0F4C81] focus:bg-white focus:ring-2 focus:ring-blue-600/15"
                    />
                  </div>

                  <button
                    type="submit"
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F4C81] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0c3d68]"
                  >
                    <Send size={16} />
                    Email Vishnu Phani Gattu (Gmail)
                  </button>

                  {contactSent && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                      <p className="font-semibold">
                        Gmail compose opened with your pre-filled inquiry.
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-3 font-semibold text-[#0F4C81]">
                        <a
                          href={contactGmailUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:underline"
                        >
                          Open Gmail again ↗
                        </a>
                        <a href={contactMailtoUrl} className="hover:underline">
                          Use default mail app
                        </a>
                        <a
                          href={`https://wa.me/918341426446?text=${encodeURIComponent(contactBody)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-emerald-700 hover:underline"
                        >
                          Send via WhatsApp ↗
                        </a>
                      </div>
                    </div>
                  )}
                </form>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 4-COLUMN LIGHT BUSINESS FOOTER */}
      <footer className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 md:grid-cols-2 lg:grid-cols-4 lg:px-8">
          <div>
            <div className="flex items-center gap-2.5">
              <img src="/visora-logo.svg" alt="VisOra" className="h-7 w-7 object-contain" />
              <span className="text-lg font-bold tracking-tight text-slate-900">
                Vis<span className="text-[#0F4C81]">Ora</span>
              </span>
            </div>
            <p className="mt-3 text-xs leading-6 text-slate-500">
              Autonomous Neural Identity &amp; Attendance Synchronization Platform. Indian Patent
              Application No. 202641036876.
            </p>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">Product</h2>
            <ul className="mt-3 space-y-2 text-xs font-medium text-slate-600">
              <li><a href="#product" className="hover:text-[#0F4C81]">Capabilities</a></li>
              <li><a href="#how-it-works" className="hover:text-[#0F4C81]">How It Works</a></li>
              <li><a href="#solutions" className="hover:text-[#0F4C81]">Role Portals</a></li>
              <li><a href="#pricing" className="hover:text-[#0F4C81]">Pricing &amp; ROI</a></li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Institutional Access
            </h2>
            <ul className="mt-3 space-y-2 text-xs font-medium text-slate-600">
              <li><Link to="/portal?role=student" className="hover:text-[#0F4C81]">Student Portal</Link></li>
              <li><Link to="/portal?role=faculty" className="hover:text-[#0F4C81]">Faculty Live HUD</Link></li>
              <li><Link to="/portal?role=admin" className="hover:text-[#0F4C81]">Admin Command Center</Link></li>
              <li><Link to="/portal" className="hover:text-[#0F4C81]">Full-Screen Sign In</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
              Contact Founder
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-slate-600">
              <li className="font-semibold text-slate-900">Vishnu Phani Gattu</li>
              <li>
                <a href="mailto:gattuvishnuphani@gmail.com" className="hover:text-[#0F4C81]">
                  gattuvishnuphani@gmail.com
                </a>
              </li>
              <li>
                <a href="tel:+918341426446" className="hover:text-[#0F4C81]">
                  +91 8341426446
                </a>
              </li>
              <li className="flex items-center gap-3 pt-1">
                <a
                  href="https://www.linkedin.com/in/GattuVishnuPhani"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#0F4C81] hover:underline"
                >
                  LinkedIn
                </a>
                <span className="text-slate-300">·</span>
                <a
                  href="https://github.com/VISHNUGATTU"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#0F4C81] hover:underline"
                >
                  GitHub
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mx-auto mt-10 max-w-7xl border-t border-slate-100 px-4 pt-6 text-center text-[11px] text-slate-500 sm:px-6 lg:px-8">
          © 2026 VisOra · Founded &amp; Co-Invented by Vishnu Phani Gattu · Hyderabad, India.
        </div>
      </footer>

      {/* Native <dialog> Pilot Request Modal */}
      <PilotRequestDialog
        open={pilotOpen}
        onClose={() => setPilotOpen(false)}
        presetSeats={pilotPreset.seats}
        presetPlan={pilotPreset.plan}
      />
    </div>
  );
};

export default MarketingHome;
