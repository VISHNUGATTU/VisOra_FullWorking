import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import toast from "react-hot-toast";
import {
  ArrowRight,
  Award,
  Bot,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Cpu,
  ExternalLink,
  Github,
  HeartPulse,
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
  Zap,
} from "lucide-react";
import { LoginCard } from "../components/Login";
import PortalShowcaseTabs from "../components/marketing/PortalShowcaseTabs";
import PilotRequestDialog from "../components/marketing/PilotRequestDialog";
import HeroTelemetryShowcase from "../components/marketing/HeroTelemetryShowcase";
import { VisOraWordmark } from "../components/common/VisOraBrand";

const IMPACT_METRICS = [
  {
    value: "6,000+",
    label: "Identities Indexed",
    detail: "Sub-millisecond FAISS search (< 1.5 ms)",
    icon: ScanFace,
    iconBg: "bg-indigo-50 text-[#312E81] border-indigo-100",
  },
  {
    value: "0%",
    label: "Proxy Tolerance",
    detail: "Capillary rPPG pulse + Thermal IR liveness",
    icon: ShieldCheck,
    iconBg: "bg-emerald-50 text-emerald-700 border-emerald-100",
  },
  {
    value: "90%",
    label: "Roll-Call Time Saved",
    detail: "Reclaims 120+ faculty hours per semester",
    icon: Zap,
    iconBg: "bg-blue-50 text-[#2563EB] border-blue-100",
  },
  {
    value: "100%",
    label: "Auditable Records",
    detail: "SHA-256 signed Telegram & EOD reports",
    icon: Lock,
    iconBg: "bg-cyan-50 text-[#0891B2] border-cyan-100",
  },
];

const HOW_IT_WORKS = [
  {
    step: "01",
    icon: Camera,
    accent: "from-[#312E81] to-[#2563EB]",
    title: "Connect Existing Cameras & Timetables",
    description:
      "Plug VisOra into your standard 1080p/4K classroom cameras and institutional schedules—zero proprietary kiosks, fingerprint pads, or turnstiles required.",
  },
  {
    step: "02",
    icon: Cpu,
    accent: "from-[#2563EB] to-[#06B6D4]",
    title: "Autonomous AI Verifies in the Background",
    description:
      "At an unpredictable offset into each lecture, VisOra runs 512D ArcFace matching, rPPG pulse liveness, and 15-minute dwell tracking to eliminate proxy fraud.",
  },
  {
    step: "03",
    icon: CheckCircle2,
    accent: "from-[#0891B2] to-[#10B981]",
    title: "Instant Portal Sync & Executive Reports",
    description:
      "Faculty see pre-ticked rosters with one-click override, unfinalized classes auto-commit at 23:59, and SHA-256 verified cards dispatch live to Telegram.",
  },
];

const REVEAL = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.2 },
  transition: { duration: 0.48, ease: [0.16, 1, 0.3, 1] },
};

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
  const kioskUnitCost = currencyCode === "INR" ? 25000 : currencyCode === "EUR" ? 320 : 350;
  const hardwareSaved = classroomsCount * kioskUnitCost;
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
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen bg-[#F4F7FC] text-[#060C1D] selection:bg-cyan-100 selection:text-[#060C1D]">
      {/* Skip Link */}
      <a
        href="#main-content"
        className="visually-hidden fixed left-4 top-4 z-50 rounded-xl bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white shadow-lg"
      >
        Skip to main content
      </a>

      {/* Midnight Sapphire Launch Announcement Strip */}
      <div className="border-b border-white/10 bg-[#060C1D] px-4 py-2.5 text-center text-xs font-medium text-slate-300">
        <span className="inline-flex flex-wrap items-center justify-center gap-2">
          <span className="rounded-full bg-gradient-to-r from-[#312E81] via-[#2563EB] to-[#06B6D4] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-white">
            VisOra OS v3.5
          </span>
          <span>
            Patented Autonomous Neural Attendance &amp; Identity Platform (Indian Patent No. 202641036876)
          </span>
          <a
            href="#contact"
            className="inline-flex items-center gap-1 font-semibold text-cyan-300 transition hover:text-cyan-200 hover:underline"
          >
            Talk to the founder <ArrowRight size={12} />
          </a>
        </span>
      </div>

      {/* Sticky Frosted Ceramic SaaS Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center">
            <VisOraWordmark size="sm" />
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-7 text-sm font-semibold text-slate-600 md:flex">
            <a href="#product" className="transition hover:text-[#2563EB]">
              Product
            </a>
            <a href="#how-it-works" className="transition hover:text-[#2563EB]">
              How It Works
            </a>
            <a href="#solutions" className="transition hover:text-[#2563EB]">
              Solutions
            </a>
            <a href="#pricing" className="transition hover:text-[#2563EB]">
              Pricing
            </a>
            <a href="#contact" className="transition hover:text-[#2563EB]">
              Contact
            </a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link
              to="/portal"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-[#F4F7FC] px-3.5 py-2 text-sm font-semibold text-[#060C1D] transition hover:border-blue-300 hover:bg-blue-50/70 hover:text-[#2563EB]"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Open VisOra App
            </Link>
            <button
              type="button"
              onClick={() => openPilotWithPreset()}
              className="visora-btn-primary px-4 py-2"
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
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-[#F4F7FC] text-slate-700 md:hidden"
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
            <div className="flex flex-col gap-1.5 text-sm font-semibold text-slate-700">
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
                  className="rounded-xl px-3 py-2 hover:bg-[#F4F7FC] hover:text-[#2563EB]"
                >
                  {item.label}
                </a>
              ))}
              <div className="mt-2 grid grid-cols-2 gap-2.5 border-t border-slate-200 pt-3">
                <Link
                  to="/portal"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-center text-sm font-semibold text-[#060C1D]"
                >
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Open App
                </Link>
                <button
                  type="button"
                  onClick={() => openPilotWithPreset()}
                  className="visora-btn-primary px-3 py-2.5"
                >
                  Start Pilot
                </button>
              </div>
            </div>
          </nav>
        )}
      </header>

      <main id="main-content" tabIndex={-1} className="outline-none">
        {/* KINETIC IRIS AURA HERO */}
        <section
          className="relative overflow-hidden border-b border-slate-200/80 pb-20 pt-16 sm:pt-20 lg:pb-24 lg:pt-24"
          style={{
            background:
              "radial-gradient(ellipse at 18% 0%, rgba(49, 46, 129, 0.09), transparent 48%), radial-gradient(ellipse at 82% 6%, rgba(6, 182, 212, 0.13), transparent 45%), #FFFFFF",
          }}
        >
          {/* Subtle Architectural Optical Coordinate Grid */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.38]"
            style={{
              backgroundImage:
                "linear-gradient(rgba(37, 99, 235, 0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(37, 99, 235, 0.06) 1px, transparent 1px)",
              backgroundSize: "56px 56px",
              maskImage: "radial-gradient(ellipse at 50% 25%, black 18%, transparent 72%)",
            }}
          />

          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            {/* Centered Launch Copy */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
              className="mx-auto max-w-4xl text-center"
            >
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-white/90 px-4 py-1.5 text-xs font-semibold text-[#2563EB] shadow-visora-sm backdrop-blur-sm">
                <Sparkles size={14} className="text-[#06B6D4]" />
                <span>Now Available for Universities, Colleges &amp; Enterprise Campuses</span>
              </div>

              <h1 className="mt-5 font-display text-4xl font-extrabold leading-[1.1] tracking-tight text-[#060C1D] sm:text-5xl lg:text-[56px]">
                Autonomous Biometric Attendance.
                <br className="hidden sm:inline" />{" "}
                <span className="visora-gradient-text">Built for Institutional Scale.</span>
              </h1>

              <p className="mx-auto mt-6 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
                VisOra transforms standard classroom cameras into an invisible, spoof-proof
                attendance operating system—combining 512D ArcFace recognition, capillary pulse
                liveness, and automatic roster sync across every campus role.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
                <Link
                  to="/portal"
                  className="visora-btn-primary group px-6 py-3.5"
                >
                  Launch Institutional Portal
                  <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                </Link>

                <button
                  type="button"
                  onClick={() => openPilotWithPreset()}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-[#060C1D] shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:bg-[#F4F7FC] hover:shadow-visora-sm"
                >
                  Book a Live Demo
                </button>

                <a
                  href="#portal-gateway"
                  className="inline-flex items-center gap-1 px-3 py-2 text-sm font-semibold text-[#2563EB] transition hover:underline"
                >
                  Sign in on this page ↓
                </a>
              </div>

              <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={14} className="text-[#10B981]" />
                  Works with existing IP/CCTV cameras
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-[#2563EB]" />
                  Patented 5-Phase Architecture
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock size={14} className="text-[#0891B2]" />
                  Cloud SaaS or On-Premise Docker
                </span>
              </div>
            </motion.div>

            {/* Interactive Live Classroom Biometric Simulation Window */}
            <HeroTelemetryShowcase />
          </div>
        </section>

        {/* BUSINESS OUTCOMES STRIP */}
        <section className="border-b border-slate-200/80 bg-[#F4F7FC] py-12">
          <div className="mx-auto grid max-w-7xl gap-5 px-4 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
            {IMPACT_METRICS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <motion.div
                  key={item.label}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.25 }}
                  transition={{ duration: 0.42, delay: idx * 0.06, ease: [0.16, 1, 0.3, 1] }}
                  className="visora-card group relative overflow-hidden p-5 hover:-translate-y-1 hover:border-blue-200 hover:shadow-visora-md"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <p className="visora-gradient-text font-display text-3xl font-extrabold tracking-tight">
                      {item.value}
                    </p>
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-transform duration-300 group-hover:scale-105 ${item.iconBg}`}
                    >
                      <Icon size={18} />
                    </div>
                  </div>
                  <p className="text-sm font-bold text-[#060C1D]">{item.label}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">{item.detail}</p>
                </motion.div>
              );
            })}
          </div>
        </section>

        {/* PRODUCT LAUNCH BENTO GRID */}
        <section id="product" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <motion.div {...REVEAL} className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-[#2563EB]">
              <Sparkles size={13} className="text-[#06B6D4]" />
              Built for Real Classrooms
            </span>
            <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#060C1D] sm:text-4xl">
              Everything your institution needs to automate attendance.
            </h2>
            <p className="mt-3 text-base leading-7 text-slate-600">
              Engineered from the ground up to solve distant faces, spoof attempts, proxy buddy
              rings, and end-of-day administrative bottlenecks.
            </p>
          </motion.div>

          <div className="mt-12 grid gap-6 lg:grid-cols-12">
            {/* Wide Bento Card 1 — SAHI Adaptive Tiling */}
            <motion.article
              {...REVEAL}
              className="visora-card group flex flex-col justify-between p-7 hover:-translate-y-1 hover:border-blue-300/80 hover:shadow-visora-md lg:col-span-7"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-cyan-50 text-[#2563EB] transition-transform duration-300 group-hover:scale-105">
                    <ScanFace size={23} />
                  </div>
                  <span className="rounded-full border border-blue-200/80 bg-blue-50/70 px-3 py-1 font-mono text-[11px] font-bold text-[#2563EB]">
                    &lt; 1.5 ms FAISS
                  </span>
                </div>

                <h3 className="mt-5 font-display text-xl font-bold text-[#060C1D]">
                  High-Density Crowd Recognition Without Bottlenecks
                </h3>
                <p className="mt-2.5 text-sm leading-6 text-slate-600">
                  No queues at biometric kiosks. VisOra slices 1080p/4K lecture feeds into
                  overlapping SAHI patches, aligns faces with SCRFD, and matches 512-D ArcFace
                  embeddings across 6,000+ identities in under 1.5 ms via FAISS.
                </p>

                {/* Crisp SAHI Tile Micro-Visual */}
                <div className="mt-5 grid grid-cols-4 gap-2 rounded-2xl border border-slate-200/80 bg-[#060C1D] p-3 text-white">
                  {["Tile 01 · Row A", "Tile 02 · Row B", "Tile 03 · Row C", "Tile 04 · Back"].map(
                    (tile, i) => (
                      <div
                        key={tile}
                        className="relative rounded-xl border border-cyan-400/25 bg-white/[0.04] px-2.5 py-2 text-center"
                      >
                        <motion.span
                          animate={{ opacity: [0.35, 1, 0.35] }}
                          transition={{ duration: 2.6, repeat: Infinity, delay: i * 0.5 }}
                          className="mx-auto mb-1 block h-1.5 w-1.5 rounded-full bg-cyan-400"
                        />
                        <span className="block font-mono text-[9px] font-bold text-cyan-200">
                          {tile}
                        </span>
                      </div>
                    )
                  )}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                {["512D ArcFace", "FAISS IndexFlatIP", "SAHI 4K Tiling", "Kalman + LK Tracking"].map((tag) => (
                  <span
                    key={tag}
                    className="rounded-lg border border-slate-200 bg-[#F4F7FC] px-2.5 py-1 text-xs font-semibold text-slate-700"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </motion.article>

            {/* Bento Card 2 — Animated Live rPPG Pulse Anti-Spoofing */}
            <motion.article
              {...REVEAL}
              transition={{ duration: 0.48, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="visora-card group flex flex-col justify-between p-7 hover:-translate-y-1 hover:border-emerald-300/80 hover:shadow-visora-md lg:col-span-5"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-700 transition-transform duration-300 group-hover:scale-105">
                    <ShieldCheck size={23} />
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-[10px] font-bold text-emerald-700">
                    <HeartPulse size={12} className="animate-pulse" />
                    74 BPM · LIVE
                  </span>
                </div>

                <h3 className="mt-5 font-display text-xl font-bold text-[#060C1D]">
                  Capillary Pulse Anti-Spoofing
                </h3>
                <p className="mt-2.5 text-sm leading-6 text-slate-600">
                  Extracts subtle cardiac blood volume pulse signals (CHROM rPPG, SNR &gt; 2.0 dB)
                  and fuses Dual-Scale MiniFASNet ONNX &amp; Thermal IR—blocking photos, masks, and
                  screen replays automatically.
                </p>

                {/* Crisp Live rPPG Waveform Micro-Visual */}
                <div className="mt-5 rounded-2xl border border-emerald-200/70 bg-[#060C1D] px-4 py-3">
                  <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] text-emerald-300">
                    <span>CHROM rPPG SIGNAL</span>
                    <span>SNR 4.2 dB · GENUINE</span>
                  </div>
                  <svg viewBox="0 0 260 40" className="h-9 w-full" fill="none" aria-hidden="true">
                    <motion.path
                      d="M 0 22 L 32 22 L 42 22 L 48 9 L 54 34 L 61 14 L 68 22 L 108 22 L 118 22 L 124 8 L 130 34 L 137 14 L 144 22 L 184 22 L 194 22 L 200 9 L 206 34 L 213 14 L 220 22 L 260 22"
                      stroke="#34D399"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={{ pathLength: 0.25, opacity: 0.7 }}
                      animate={{ pathLength: [0.25, 1, 1], opacity: [0.7, 1, 0.85] }}
                      transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
                    />
                  </svg>
                </div>
              </div>

              <p className="mt-5 text-xs font-semibold text-emerald-700">
                ✓ Hard thermal veto (31°C – 41.5°C) + Dual-Scale Neural PAD
              </p>
            </motion.article>

            {/* Bento Card 3 — Stochastic Anti-Proxy Timeline */}
            <motion.article
              {...REVEAL}
              className="visora-card group flex flex-col justify-between p-7 hover:-translate-y-1 hover:border-cyan-300/80 hover:shadow-visora-md lg:col-span-5"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-cyan-200 bg-cyan-50 text-[#0891B2] transition-transform duration-300 group-hover:scale-105">
                    <Radar size={23} />
                  </div>
                  <span className="rounded-full border border-cyan-200 bg-cyan-50 px-2.5 py-1 font-mono text-[10px] font-bold text-[#0891B2]">
                    15m DWELL LOCK
                  </span>
                </div>

                <h3 className="mt-5 font-display text-xl font-bold text-[#060C1D]">
                  Unpredictable Anti-Proxy Capture
                </h3>
                <p className="mt-2.5 text-sm leading-6 text-slate-600">
                  APScheduler triggers capture at a randomized offset (10–25 min into class) while
                  doorway reactivation and 15-minute continuous dwell-time separate genuine
                  latecomers from transient passersby.
                </p>

                {/* Clean Stochastic Lecture Timeline Bar */}
                <div className="mt-5 rounded-2xl border border-slate-200/80 bg-[#F4F7FC] p-3.5">
                  <div className="mb-2 flex items-center justify-between font-mono text-[10px] font-bold text-slate-500">
                    <span>0m START</span>
                    <span className="text-[#2563EB]">+14m TRIGGER</span>
                    <span className="text-emerald-700">15m DWELL ✓</span>
                  </div>
                  <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-200">
                    <motion.div
                      initial={{ width: "24%" }}
                      whileInView={{ width: "78%" }}
                      viewport={{ once: true }}
                      transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
                      className="h-full rounded-full bg-gradient-to-r from-[#312E81] via-[#2563EB] to-[#10B981]"
                    />
                  </div>
                </div>
              </div>

              <p className="mt-5 text-xs font-semibold text-[#0891B2]">
                ✓ Eliminates early walk-outs &amp; buddy attendance
              </p>
            </motion.article>

            {/* Wide Bento Card 4 — Auto-Ticked Rosters & Audit Cards */}
            <motion.article
              {...REVEAL}
              transition={{ duration: 0.48, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
              className="visora-card group flex flex-col justify-between p-7 hover:-translate-y-1 hover:border-indigo-300/80 hover:shadow-visora-md lg:col-span-7"
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-200 bg-indigo-50 text-[#4F46E5] transition-transform duration-300 group-hover:scale-105">
                    <Bot size={23} />
                  </div>
                  <span className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 font-mono text-[10px] font-bold text-[#312E81]">
                    23:59 AUTO-COMMIT
                  </span>
                </div>

                <h3 className="mt-5 font-display text-xl font-bold text-[#060C1D]">
                  Auto-Ticked Rosters, 23:59 Auto-Commit &amp; Telegram Audit Cards
                </h3>
                <p className="mt-2.5 text-sm leading-6 text-slate-600">
                  Verified tracks buffer in memory during lectures, auto-tick faculty portal
                  checkboxes with manual override support, auto-commit unfinalized sessions at
                  23:59, and dispatch SHA-256 signed summary cards to institutional Telegram channels.
                </p>

                {/* Crisp 3-Node Sync Pipeline */}
                <div className="mt-5 grid grid-cols-3 gap-2.5 rounded-2xl border border-slate-200/80 bg-[#F4F7FC] p-3">
                  {[
                    { k: "01", t: "Memory Buffer", sub: "Zero DB lock" },
                    { k: "02", t: "Portal Auto-Tick", sub: "1-click override" },
                    { k: "03", t: "SHA-256 Card", sub: "Live Telegram" },
                  ].map((node) => (
                    <div key={node.k} className="rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 shadow-sm">
                      <span className="font-mono text-[10px] font-bold text-[#2563EB]">{node.k}</span>
                      <p className="mt-0.5 text-xs font-bold text-[#060C1D]">{node.t}</p>
                      <p className="text-[11px] text-slate-500">{node.sub}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                {["Zero-Lock Memory Buffer", "Binary Checkbox Sync", "23:59 EOD Worker", "SHA-256 Audit Cards"].map((tag) => (
                  <span
                    key={tag}
                    className="rounded-lg border border-slate-200 bg-[#F4F7FC] px-2.5 py-1 text-xs font-semibold text-slate-700"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </motion.article>
          </div>
        </section>

        {/* HOW IT WORKS (CONNECTED 3-STEP LAUNCH FLOW) */}
        <section id="how-it-works" className="border-y border-slate-200/80 bg-white py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <motion.div {...REVEAL} className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-[#F4F7FC] px-3.5 py-1 text-xs font-semibold text-slate-700">
                <Clock size={14} className="text-[#2563EB]" />
                Rapid Campus Rollout
              </span>
              <h2 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#060C1D] sm:text-4xl">
                Go live across your campus in 3 simple steps.
              </h2>
            </motion.div>

            <div className="relative mt-12">
              {/* Desktop Horizontal Connector Beam */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-12 right-12 top-11 hidden h-0.5 bg-gradient-to-r from-[#312E81]/30 via-[#2563EB]/40 to-[#10B981]/40 md:block"
              />

              <div className="grid gap-6 md:grid-cols-3">
                {HOW_IT_WORKS.map((item, idx) => {
                  const StepIcon = item.icon;
                  return (
                    <motion.div
                      key={item.step}
                      initial={{ opacity: 0, y: 18 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.25 }}
                      transition={{ duration: 0.45, delay: idx * 0.1, ease: [0.16, 1, 0.3, 1] }}
                      className="visora-card group relative bg-[#F4F7FC]/60 p-6 hover:-translate-y-1 hover:border-blue-200 hover:bg-white hover:shadow-visora-md"
                    >
                      <div className="flex items-center justify-between">
                        <div
                          className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br text-white shadow-md transition-transform duration-300 group-hover:scale-105 ${item.accent}`}
                        >
                          <StepIcon size={20} />
                        </div>
                        <span className="font-mono text-xs font-bold uppercase tracking-widest text-slate-400">
                          STEP {item.step}
                        </span>
                      </div>
                      <h3 className="mt-5 font-display text-lg font-bold text-[#060C1D]">
                        {item.title}
                      </h3>
                      <p className="mt-2 text-sm leading-6 text-slate-600">{item.description}</p>
                    </motion.div>
                  );
                })}
              </div>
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

        {/* MOUNTED LIVE INSTITUTIONAL PORTAL (MIDNIGHT SAPPHIRE STAGE) */}
        <section id="portal-gateway" className="visora-dark-hero border-y border-white/10 py-20 text-white">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1fr_430px] lg:px-8">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 font-mono text-xs font-bold text-cyan-300">
                <ShieldCheck size={14} />
                Live Institutional Portal
              </span>
              <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Already a VisOra campus?{" "}
                <span className="visora-gradient-text-dark">Sign in right here.</span>
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-7 text-slate-300 sm:text-base">
                The live VisOra authentication portal is mounted directly here and connects to your
                deployed institutional backend—or open the dedicated full-screen identity gateway at{" "}
                <Link to="/portal" className="font-semibold text-cyan-300 hover:underline">
                  /portal
                </Link>
                .
              </p>

              {/* Quick Role Presets */}
              <div className="mt-7">
                <p className="font-mono text-xs font-bold uppercase tracking-wider text-slate-400">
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
                            ? "border-cyan-400/50 bg-gradient-to-r from-[#312E81] via-[#2563EB] to-[#0891B2] text-white shadow-lg shadow-blue-950/50"
                            : "border-white/15 bg-white/[0.05] text-slate-200 hover:border-cyan-400/35 hover:bg-white/10"
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-8 grid max-w-lg gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm">
                  <p className="text-xs font-bold text-white">HTTP-Only + Bearer Sessions</p>
                  <p className="mt-1 text-xs leading-5 text-slate-400">
                    Role-isolated JWT sessions keep student, faculty, and admin workspaces secure.
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm">
                  <p className="text-xs font-bold text-white">Full-Screen Kinetic Gateway</p>
                  <p className="mt-1 text-xs leading-5 text-slate-400">
                    Prefer the dedicated login view?{" "}
                    <Link
                      to={`/portal?role=${gatewayRole}`}
                      className="font-semibold text-cyan-300 hover:underline"
                    >
                      Open /portal →
                    </Link>
                  </p>
                </div>
              </div>
            </div>

            {/* Mounted Light LoginCard */}
            <div className="mx-auto w-full max-w-[430px]">
              <LoginCard embedded theme="light" initialRole={gatewayRole} onRoleChange={setGatewayRole} />
            </div>
          </div>
        </section>

        {/* PRICING & ROI ESTIMATOR */}
        <section id="pricing" className="bg-white py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-[#2563EB]">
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
                  <Globe size={14} className="text-[#2563EB]" />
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
                        ? "bg-[#2563EB] text-white shadow-sm"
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
                        ? "bg-[#2563EB] text-white shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Monthly
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-3">
              {PLANS.map((plan, idx) => {
                const tierPricing = plan.pricing ? plan.pricing[currencyCode] : null;
                const price = tierPricing
                  ? annualBilling
                    ? tierPricing.annual
                    : tierPricing.monthly
                  : null;
                const billingUnit = annualBilling ? "/ campus / year" : "/ campus / month";
                return (
                  <motion.div
                    key={plan.id}
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.44, delay: idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                    className={`relative flex flex-col justify-between overflow-hidden rounded-3xl border bg-white p-7 transition-all duration-200 hover:-translate-y-1 ${
                      plan.highlighted
                        ? "border-[#2563EB] shadow-xl shadow-blue-900/[0.10] ring-1 ring-[#2563EB]/20"
                        : "border-slate-200/90 shadow-visora-sm hover:border-blue-200 hover:shadow-visora-md"
                    }`}
                  >
                    {plan.highlighted && (
                      <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-[#312E81] via-[#2563EB] to-[#06B6D4]" />
                    )}
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-xl font-bold text-[#060C1D]">{plan.name}</h3>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                            plan.highlighted
                              ? "bg-blue-50 text-[#2563EB]"
                              : "bg-[#F4F7FC] text-slate-700"
                          }`}
                        >
                          {plan.badge}
                        </span>
                      </div>

                      <div className="mt-5 flex min-h-[44px] items-baseline gap-1.5">
                        {price !== null ? (
                          <AnimatePresence mode="wait" initial={false}>
                            <motion.div
                              key={`${plan.id}-${currencyCode}-${annualBilling}`}
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -6 }}
                              transition={{ duration: 0.18 }}
                              className="flex items-baseline gap-1.5"
                            >
                              <span className="font-display text-4xl font-extrabold tracking-tight text-[#060C1D]">
                                {activeCurrency.symbol}
                                {price.toLocaleString(activeCurrency.locale)}
                              </span>
                              <span className="text-xs font-medium text-slate-500">
                                {billingUnit}
                              </span>
                            </motion.div>
                          </AnimatePresence>
                        ) : (
                          <span className="visora-gradient-text font-display text-2xl font-extrabold tracking-tight">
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
                          ? "visora-btn-primary py-3"
                          : "border border-slate-300 bg-white text-[#060C1D] hover:border-blue-300 hover:bg-[#F4F7FC]"
                      }`}
                    >
                      {price !== null ? `Start ${plan.name} Pilot` : "Contact Founder"}
                    </button>
                  </motion.div>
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
                        <span className="font-mono text-[#2563EB]">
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
                        className="w-full accent-[#2563EB]"
                      />
                    </div>

                    <div>
                      <div className="mb-2 flex items-center justify-between text-xs font-semibold">
                        <label htmlFor="roi-classrooms" className="text-slate-700">
                          Active Classrooms
                        </label>
                        <span className="font-mono text-[#2563EB]">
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
                        className="w-full accent-[#2563EB]"
                      />
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-visora-sm">
                  <div className="grid grid-cols-3 gap-3 border-b border-slate-100 pb-4">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Hours Saved / Mo
                      </p>
                      <p className="mt-1 font-display text-xl font-extrabold text-emerald-700 sm:text-2xl">
                        {hoursSavedMonthly.toLocaleString()}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Hardware Saved
                      </p>
                      <p className="mt-1 font-display text-xl font-extrabold text-[#312E81] sm:text-2xl">
                        {activeCurrency.symbol}
                        {hardwareSaved.toLocaleString(activeCurrency.locale)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Best Plan
                      </p>
                      <p className="mt-1 font-display text-sm font-extrabold text-[#2563EB] sm:text-base">
                        {recommendedTierName}
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-600">
                      ~{lecturesPerMonth.toLocaleString()} automated sessions / mo
                    </span>
                    <button
                      type="button"
                      onClick={() => openPilotWithPreset(recommendedTierId, studentsCount)}
                      className="visora-btn-primary px-4 py-2 text-xs"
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
                <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white px-3 py-1 text-xs font-semibold text-[#2563EB] shadow-sm">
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
                      <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#2563EB]" />
                      <span>{cred}</span>
                    </li>
                  ))}
                </ul>

                {/* Direct Contact Info Cards */}
                <div className="mt-8 grid gap-3 sm:grid-cols-2">
                  <a
                    href="mailto:gattuvishnuphani@gmail.com"
                    className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-[#2563EB]"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#2563EB]">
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
                    className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-[#2563EB]"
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
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-[#2563EB]"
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
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-[#2563EB]"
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
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-blue-600/15"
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
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-blue-600/15"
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
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-blue-600/15"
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
                      className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#2563EB] focus:bg-white focus:ring-2 focus:ring-blue-600/15"
                    />
                  </div>

                  <button
                    type="submit"
                    className="visora-btn-primary w-full py-3"
                  >
                    <Send size={16} />
                    Email Vishnu Phani Gattu (Gmail)
                  </button>

                  {contactSent && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                      <p className="font-semibold">
                        Gmail compose opened with your pre-filled inquiry.
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-3 font-semibold text-[#2563EB]">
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

      {/* 4-COLUMN MIDNIGHT SAPPHIRE FOOTER */}
      <footer className="border-t border-white/10 bg-[#060C1D] py-14 text-slate-300">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 md:grid-cols-2 lg:grid-cols-4 lg:px-8">
          <div>
            <VisOraWordmark dark size="sm" subtitle="Autonomous Vision OS" />
            <p className="mt-4 text-xs leading-6 text-slate-400">
              Autonomous Neural Identity &amp; Attendance Synchronization Platform. Indian Patent
              Application No. 202641036876.
            </p>
          </div>

          <div>
            <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-white">Product</h2>
            <ul className="mt-3 space-y-2 text-xs font-medium text-slate-400">
              <li><a href="#product" className="transition hover:text-cyan-300">Capabilities</a></li>
              <li><a href="#how-it-works" className="transition hover:text-cyan-300">How It Works</a></li>
              <li><a href="#solutions" className="transition hover:text-cyan-300">Role Portals</a></li>
              <li><a href="#pricing" className="transition hover:text-cyan-300">Pricing &amp; ROI</a></li>
            </ul>
          </div>

          <div>
            <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-white">
              Institutional Access
            </h2>
            <ul className="mt-3 space-y-2 text-xs font-medium text-slate-400">
              <li><Link to="/portal?role=student" className="transition hover:text-cyan-300">Student Portal</Link></li>
              <li><Link to="/portal?role=faculty" className="transition hover:text-cyan-300">Faculty Live HUD</Link></li>
              <li><Link to="/portal?role=admin" className="transition hover:text-cyan-300">Admin Command Center</Link></li>
              <li><Link to="/portal" className="transition hover:text-cyan-300">Full-Screen Sign In</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-white">
              Contact Founder
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-slate-400">
              <li className="font-semibold text-white">Vishnu Phani Gattu</li>
              <li>
                <a href="mailto:gattuvishnuphani@gmail.com" className="transition hover:text-cyan-300">
                  gattuvishnuphani@gmail.com
                </a>
              </li>
              <li>
                <a href="tel:+918341426446" className="transition hover:text-cyan-300">
                  +91 8341426446
                </a>
              </li>
              <li className="flex items-center gap-3 pt-1">
                <a
                  href="https://www.linkedin.com/in/GattuVishnuPhani"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-cyan-300 hover:underline"
                >
                  LinkedIn
                </a>
                <span className="text-slate-600">·</span>
                <a
                  href="https://github.com/VISHNUGATTU"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-cyan-300 hover:underline"
                >
                  GitHub
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mx-auto mt-10 max-w-7xl border-t border-white/10 px-4 pt-6 text-center text-[11px] text-slate-500 sm:px-6 lg:px-8">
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
    </MotionConfig>
  );
};

export default MarketingHome;
