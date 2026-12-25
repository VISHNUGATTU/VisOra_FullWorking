import React from "react";

/**
 * Canonical VisOra Kinetic Iris Aura brand mark sourced from /visora-logo.svg.
 * Use everywhere across Marketing, Login, Navbars, Splash Screens, and Modals.
 */
export const VisOraLogo = ({ className = "h-9 w-9", alt = "VisOra" }) => (
  <img
    src="/visora-logo.svg"
    alt={alt}
    className={`select-none object-contain ${className}`}
    draggable={false}
  />
);

/**
 * Unified VisOra brand lockup (Kinetic Iris SVG + Wordmark + optional subsystem subtitle).
 */
export const VisOraWordmark = ({
  dark = false,
  size = "md",
  subtitle = "",
  badge = "",
  className = "",
}) => {
  const sizes = {
    sm: { box: "h-8 w-8 p-1 rounded-xl", text: "text-lg", sub: "text-[9px]" },
    md: { box: "h-10 w-10 p-1.5 rounded-xl", text: "text-xl", sub: "text-[10px]" },
    lg: { box: "h-12 w-12 p-1.5 rounded-2xl", text: "text-2xl", sub: "text-[10px]" },
  };
  const s = sizes[size] || sizes.md;

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      <div
        className={`relative flex shrink-0 items-center justify-center overflow-hidden border transition-all duration-300 ${s.box} ${
          dark
            ? "border-cyan-400/20 bg-gradient-to-br from-[#0D1A38] via-[#131F44] to-[#081024] shadow-lg shadow-cyan-950/40"
            : "border-slate-200/90 bg-white shadow-visora-sm"
        }`}
      >
        <VisOraLogo className="h-full w-full" />
      </div>

      <div className="min-w-0 leading-none">
        <div className="flex items-center gap-2">
          <span
            className={`font-display font-extrabold tracking-tight ${s.text} ${
              dark ? "text-white" : "text-[#060C1D]"
            }`}
          >
            Vis
            <span
              className={
                dark
                  ? "bg-gradient-to-r from-[#38BDF8] to-[#34D399] bg-clip-text text-transparent"
                  : "bg-gradient-to-r from-[#2563EB] to-[#06B6D4] bg-clip-text text-transparent"
              }
            >
              Ora
            </span>
          </span>
          {badge && (
            <span
              className={`rounded-full px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${
                dark
                  ? "border border-cyan-400/25 bg-cyan-400/10 text-cyan-300"
                  : "border border-blue-200 bg-blue-50 text-blue-700"
              }`}
            >
              {badge}
            </span>
          )}
        </div>
        {subtitle && (
          <p
            className={`mt-1 truncate font-semibold uppercase tracking-[0.2em] ${s.sub} ${
              dark ? "text-slate-400" : "text-slate-500"
            }`}
          >
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
};

/**
 * Interactive Kinetic Iris Optical Centerpiece for Login & Auth Splash screens.
 * Surrounds /visora-logo.svg with precision animated telemetry rings.
 */
export const KineticIrisCenterpiece = ({ accent = "cobalt", size = "md" }) => {
  const accentMap = {
    cobalt: {
      glow: "from-[#312E81]/45 via-[#2563EB]/35 to-[#06B6D4]/30",
      ring: "border-cyan-400/25",
      dash: "border-blue-400/35",
      dot: "bg-cyan-400 shadow-[0_0_12px_rgba(34,211,238,0.9)]",
    },
    emerald: {
      glow: "from-[#0F4C81]/45 via-[#0891B2]/35 to-[#10B981]/35",
      ring: "border-emerald-400/25",
      dash: "border-cyan-400/35",
      dot: "bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.9)]",
    },
    indigo: {
      glow: "from-[#312E81]/55 via-[#4F46E5]/35 to-[#2563EB]/30",
      ring: "border-indigo-400/30",
      dash: "border-violet-400/35",
      dot: "bg-indigo-400 shadow-[0_0_12px_rgba(129,140,248,0.9)]",
    },
  };
  const a = accentMap[accent] || accentMap.cobalt;
  const dims =
    size === "sm"
      ? { wrap: "h-24 w-24", logo: "h-12 w-12" }
      : { wrap: "h-44 w-44 xl:h-48 xl:w-48", logo: "h-24 w-24 xl:h-28 xl:w-28" };

  return (
    <div className={`relative flex items-center justify-center ${dims.wrap}`}>
      {/* Ambient Chromatic Aura */}
      <div
        className={`animate-aura-pulse pointer-events-none absolute -inset-6 rounded-full bg-gradient-to-tr blur-2xl transition-all duration-700 ${a.glow}`}
      />

      {/* Outer Optical Calibration Orbit */}
      <div
        className={`visora-shutter-orbit pointer-events-none absolute inset-0 rounded-full border border-dashed transition-colors duration-500 ${a.dash}`}
      >
        <span className={`absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full ${a.dot}`} />
      </div>

      {/* Counter-Rotating Inner Precision Aperture Track */}
      <div
        className={`visora-shutter-orbit-reverse pointer-events-none absolute inset-3.5 rounded-full border transition-colors duration-500 ${a.ring}`}
      >
        <span className="absolute -bottom-1 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-white/80" />
      </div>

      {/* Glass Optical Lens Housing */}
      <div className="relative flex items-center justify-center rounded-full border border-white/15 bg-[#071024]/90 p-5 shadow-2xl shadow-black/60 backdrop-blur-xl">
        <VisOraLogo className={`${dims.logo} drop-shadow-[0_0_24px_rgba(6,182,212,0.35)]`} />
      </div>
    </div>
  );
};

/**
 * Unified Kinetic Iris Aura Logo Loading Screen.
 * Mirrors the exact Student Attendance Stats loader across Admin, Faculty, and Student portals.
 */
export const VisOraLoader = ({
  label = "Loading VisOra Workspace...",
  accent = "cobalt",
  compact = false,
  className = "",
}) => (
  <div
    className={`flex flex-col items-center justify-center gap-4 ${
      compact ? "py-14" : "min-h-[65vh]"
    } ${className}`}
  >
    <KineticIrisCenterpiece accent={accent} size="sm" />
    <p className="font-mono text-xs font-bold uppercase tracking-widest text-slate-500">
      {label}
    </p>
  </div>
);

export default VisOraLogo;
