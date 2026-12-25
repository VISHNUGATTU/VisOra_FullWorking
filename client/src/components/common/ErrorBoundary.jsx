import React from "react";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import { VisOraWordmark } from "./VisOraBrand";

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo });
    console.error("[VisOra ErrorBoundary] Uncaught runtime exception:", error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.href = "/";
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="visora-dark-hero flex min-h-screen items-center justify-center p-6 font-sans text-white">
          <div className="w-full max-w-lg rounded-3xl border border-white/10 bg-[#0B152E]/90 p-8 text-center shadow-2xl shadow-black/50 backdrop-blur-2xl">
            <div className="mb-6 flex justify-center">
              <VisOraWordmark dark size="sm" subtitle="System Safeguard" />
            </div>

            <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-500/25 bg-rose-500/15 text-rose-400">
              <AlertTriangle size={28} />
            </div>

            <h1 className="mb-2 font-display text-2xl font-bold tracking-tight text-white">
              Workspace Encountered an Issue
            </h1>

            <p className="mb-6 text-sm leading-relaxed text-slate-400">
              VisOra intercepted an unexpected UI exception. Your encrypted session and recorded
              attendance data remain intact.
            </p>

            {this.state.error && (
              <div className="mb-6 max-h-36 overflow-x-auto rounded-xl border border-rose-500/20 bg-[#060C1D] p-3.5 text-left font-mono text-xs text-rose-300">
                {this.state.error.toString()}
              </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                onClick={this.handleReload}
                className="visora-btn-primary flex-1 py-3"
              >
                <RefreshCw size={16} /> Reload Workspace
              </button>
              <button
                onClick={this.handleGoHome}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-slate-200 transition hover:bg-white/10"
              >
                <Home size={16} /> Return Home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
