import React, { useEffect, useRef } from "react";
import { NavLink, Link, useLocation } from "react-router-dom";
import { Menu, X, Bell, ChevronDown, LogOut, Sparkles } from "lucide-react";
import { VisOraWordmark, KineticIrisCenterpiece } from "../common/VisOraBrand";

const ROLE_THEMES = {
  admin: {
    badge: "ADMIN OS",
    subtitle: "Governance Core",
    activeNav:
      "bg-gradient-to-r from-[#312E81]/90 via-[#4F46E5]/35 to-transparent text-white border-l-[3px] border-[#22D3EE] shadow-sm shadow-indigo-950/40",
    activeIcon: "text-[#38BDF8]",
    rolePill: "border-indigo-400/25 bg-indigo-500/15 text-indigo-200",
    topAccent: "from-[#312E81] via-[#4F46E5] to-[#06B6D4]",
    avatarRing: "ring-indigo-500/30",
    dot: "bg-[#10B981]",
  },
  faculty: {
    badge: "FACULTY HUD",
    subtitle: "Neural Instruction",
    activeNav:
      "bg-gradient-to-r from-[#0F4C81]/90 via-[#0891B2]/35 to-transparent text-white border-l-[3px] border-[#10B981] shadow-sm shadow-cyan-950/40",
    activeIcon: "text-[#34D399]",
    rolePill: "border-emerald-400/25 bg-emerald-500/15 text-emerald-200",
    topAccent: "from-[#0F4C81] via-[#0891B2] to-[#10B981]",
    avatarRing: "ring-cyan-500/30",
    dot: "bg-[#10B981]",
  },
  student: {
    badge: "STUDENT OS",
    subtitle: "Identity Portal",
    activeNav:
      "bg-gradient-to-r from-[#1D4ED8]/85 via-[#06B6D4]/30 to-transparent text-white border-l-[3px] border-[#22D3EE] shadow-sm shadow-blue-950/40",
    activeIcon: "text-[#22D3EE]",
    rolePill: "border-cyan-400/25 bg-cyan-500/15 text-cyan-200",
    topAccent: "from-[#312E81] via-[#2563EB] to-[#06B6D4]",
    avatarRing: "ring-blue-500/30",
    dot: "bg-[#10B981]",
  },
};

const PortalShell = ({
  role = "student",
  homePath = "/",
  notificationsPath = "/",
  sections = [],
  dropdownLinks = [],
  userName = "User",
  userSubtext = "",
  userEmail = "",
  profileImage = "",
  onImageError,
  loadingProfile = false,
  unreadCount = 0,
  sidebarOpen,
  setSidebarOpen,
  profileOpen,
  setProfileOpen,
  authReady,
  logout,
  children,
}) => {
  const dropdownRef = useRef(null);
  const location = useLocation();
  const theme = ROLE_THEMES[role] || ROLE_THEMES.student;

  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    if (profileOpen) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [profileOpen, setProfileOpen]);

  // Close mobile drawer automatically on route navigation
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
    setProfileOpen(false);
  }, [location.pathname]);

  if (!authReady) {
    return (
      <div className="visora-dark-hero flex h-screen w-full flex-col items-center justify-center gap-5 text-white">
        <KineticIrisCenterpiece
          accent={role === "faculty" ? "emerald" : role === "admin" ? "indigo" : "cobalt"}
          size="sm"
        />
        <div className="text-center">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.26em] text-cyan-300">
            Synchronizing VisOra Workspace
          </p>
          <p className="mt-1 text-xs text-slate-400">Verifying encrypted session context...</p>
        </div>
      </div>
    );
  }

  // Derive active page title from navigation config for unified top breadcrumb
  const allItems = sections.flatMap((s) => s.items || []);
  const activeNavItem = allItems.find((item) => location.pathname.startsWith(item.to));
  const currentPageLabel = activeNavItem?.text || "Workspace";

  return (
    <div className="flex h-screen overflow-hidden bg-[#F4F7FC] text-[#060C1D]">
      {/* ================= UNIFIED MIDNIGHT SAPPHIRE SIDEBAR ================= */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[268px] flex-col border-r border-white/[0.08] bg-[#060C1D] text-slate-300 shadow-2xl shadow-[#060C1D]/40 transition-transform duration-300 ease-out ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Subtle Kinetic Iris top ambient wash */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-44 opacity-70"
          style={{
            background:
              "radial-gradient(ellipse at 20% 0%, rgba(37, 99, 235, 0.34), transparent 65%), radial-gradient(ellipse at 90% 10%, rgba(6, 182, 212, 0.22), transparent 60%)",
          }}
        />

        {/* Brand Header */}
        <div className="relative flex h-16 shrink-0 items-center justify-between border-b border-white/[0.07] px-5">
          <Link to={homePath} className="min-w-0">
            <VisOraWordmark dark size="sm" subtitle={theme.subtitle} />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X size={18} />
          </button>
        </div>

        {/* Role Identity Bar */}
        <div className="relative px-4 pt-4">
          <div className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 backdrop-blur-sm">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="visora-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-300">
                Integrated OS
              </span>
            </div>
            <span
              className={`rounded-md border px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${theme.rolePill}`}
            >
              {theme.badge}
            </span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="custom-scrollbar relative flex-1 space-y-5 overflow-y-auto px-3 py-5">
          {sections.map((section) => (
            <div key={section.title}>
              <p className="mb-2 px-3 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
                {section.title}
              </p>
              <div className="space-y-1">
                {section.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `group relative flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[13.5px] font-medium transition-all duration-200 ${
                        isActive
                          ? theme.activeNav
                          : "border-l-[3px] border-transparent text-slate-400 hover:bg-white/[0.05] hover:text-white"
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="flex min-w-0 items-center gap-3">
                          <span
                            className={`text-[17px] transition-transform duration-200 group-hover:scale-105 ${
                              isActive ? theme.activeIcon : "text-slate-500 group-hover:text-cyan-300"
                            }`}
                          >
                            {item.icon}
                          </span>
                          <span className="truncate">{item.text}</span>
                        </span>
                        {item.badgeCount > 0 && (
                          <span className="ml-2 inline-flex min-w-[20px] items-center justify-center rounded-full bg-gradient-to-r from-[#2563EB] to-[#06B6D4] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                            {item.badgeCount > 99 ? "99+" : item.badgeCount}
                          </span>
                        )}
                        {item.pill && !item.badgeCount && (
                          <span className="ml-2 rounded-md border border-cyan-400/25 bg-cyan-400/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-cyan-300">
                            {item.pill}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Bottom Sign Out & Engine Version */}
        <div className="relative shrink-0 border-t border-white/[0.07] p-4">
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.04] py-2.5 text-xs font-semibold text-slate-300 transition-all duration-200 hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-200 active:scale-[0.99]"
          >
            <LogOut size={15} />
            <span>Sign Out of VisOra</span>
          </button>
        </div>
      </aside>

      {/* ================= MAIN WORKSPACE AREA ================= */}
      <div
        className={`flex min-w-0 flex-1 flex-col transition-all duration-300 ${
          sidebarOpen ? "lg:ml-[268px]" : "ml-0"
        }`}
      >
        {/* Top Aura Accent Hairline */}
        <div className={`h-[2px] w-full shrink-0 bg-gradient-to-r ${theme.topAccent}`} />

        {/* Frosted Ceramic Header */}
        <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label="Toggle navigation menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-600 shadow-sm transition hover:border-blue-300 hover:bg-blue-50/60 hover:text-[#2563EB]"
            >
              <Menu size={19} />
            </button>

            {/* Compact logo on mobile or when sidebar is collapsed */}
            <Link
              to={homePath}
              className={`shrink-0 ${sidebarOpen ? "lg:hidden" : "flex"}`}
            >
              <VisOraWordmark size="sm" />
            </Link>

            {/* Active Workspace Breadcrumb */}
            <div className="hidden items-center gap-2.5 sm:flex">
              {!sidebarOpen && <span className="h-5 w-px bg-slate-200" />}
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-lg bg-[#060C1D]/[0.04] px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-600">
                  <Sparkles size={11} className="text-[#06B6D4]" />
                  {theme.badge}
                </span>
                <span className="text-slate-300">/</span>
                <span className="truncate font-display text-sm font-bold text-[#060C1D]">
                  {currentPageLabel}
                </span>
              </div>
            </div>
          </div>

          {/* Right Controls: Notification Bell + Profile Dropdown */}
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to={notificationsPath}
              aria-label="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-600 shadow-sm transition hover:border-cyan-300 hover:bg-cyan-50/60 hover:text-[#0891B2]"
            >
              <Bell size={18} />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gradient-to-r from-[#2563EB] to-[#06B6D4] px-1 font-mono text-[9px] font-bold text-white ring-2 ring-white">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </Link>

            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setProfileOpen(!profileOpen)}
                className="group flex items-center gap-2.5 rounded-full border border-slate-200/80 bg-white py-1 pl-3 pr-1.5 shadow-sm transition-all hover:border-blue-300/80 hover:shadow-md focus:outline-none"
              >
                <div className="hidden text-right md:block">
                  <p className="max-w-[150px] truncate text-xs font-bold text-[#060C1D] transition-colors group-hover:text-[#2563EB]">
                    {loadingProfile ? "Syncing..." : userName}
                  </p>
                  <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-slate-500">
                    {userSubtext}
                  </p>
                </div>

                <div className="relative">
                  {loadingProfile ? (
                    <div className="h-8 w-8 animate-pulse rounded-full bg-slate-200" />
                  ) : (
                    <img
                      src={profileImage}
                      alt={userName}
                      onError={onImageError}
                      className={`h-8 w-8 rounded-full bg-blue-50 object-cover ring-2 ${theme.avatarRing}`}
                    />
                  )}
                  <span
                    className={`absolute bottom-0 right-0 block h-2.5 w-2.5 rounded-full ring-2 ring-white ${theme.dot}`}
                  />
                </div>

                <ChevronDown
                  size={15}
                  className={`mr-1 text-slate-400 transition-transform duration-200 ${
                    profileOpen ? "rotate-180 text-[#2563EB]" : ""
                  }`}
                />
              </button>

              {profileOpen && (
                <div className="animate-fade-in-up absolute right-0 mt-2 w-60 origin-top-right overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-visora-md ring-1 ring-[#060C1D]/5">
                  <div className="border-b border-slate-100 bg-gradient-to-br from-[#F4F7FC] to-white px-4 py-3">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                      {theme.badge}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-bold text-[#060C1D]">{userName}</p>
                    <p className="truncate text-xs text-slate-500">{userEmail}</p>
                  </div>

                  <div className="p-1.5">
                    {dropdownLinks.map((link) => (
                      <NavLink
                        key={link.to}
                        to={link.to}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-blue-50/70 hover:text-[#2563EB]"
                      >
                        <span className="text-slate-400">{link.icon}</span>
                        <span>{link.text}</span>
                      </NavLink>
                    ))}
                  </div>

                  <div className="border-t border-slate-100 p-1.5">
                    <button
                      type="button"
                      onClick={logout}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                    >
                      <LogOut size={15} />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Integrated Workspace Canvas */}
        <main className="custom-scrollbar relative flex-1 overflow-y-auto bg-[#F4F7FC] p-4 sm:p-6 lg:p-8">
          {children}
        </main>
      </div>

      {/* Mobile Drawer Scrim */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#060C1D]/60 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </div>
  );
};

export default PortalShell;
