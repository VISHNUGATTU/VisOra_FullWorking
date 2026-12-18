import React, { useEffect, useRef, useState } from "react";
import { Building2, CheckCircle2, Copy, Mail, ShieldCheck, Users, X } from "lucide-react";
import toast from "react-hot-toast";

const DEPLOYMENT_MODELS = [
  { id: "campus-cloud", label: "Campus Cloud SaaS" },
  { id: "university-hybrid", label: "University Hybrid (Edge + Cloud)" },
  { id: "sovereign-onprem", label: "Sovereign On-Premise (Docker / Air-Gapped)" },
];

const INITIAL_STATE = {
  institution: "",
  contactName: "",
  email: "",
  seats: "2500",
  deployment: "university-hybrid",
  notes: "",
};

const PilotRequestDialog = ({ open, onClose, presetSeats, presetPlan }) => {
  const dialogRef = useRef(null);
  const [form, setForm] = useState(INITIAL_STATE);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (presetSeats || presetPlan) {
      setForm((prev) => ({
        ...prev,
        seats: presetSeats ? String(presetSeats) : prev.seats,
        deployment: presetPlan || prev.deployment,
      }));
    }
  }, [presetSeats, presetPlan]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      setSubmitted(false);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Progressive fallback for browsers without native <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onClose();
    };

    dialog.addEventListener("close", handleClose);

    if ("closedBy" in HTMLDialogElement.prototype) {
      return () => dialog.removeEventListener("close", handleClose);
    }

    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);

    return () => {
      dialog.removeEventListener("close", handleClose);
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, [onClose]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.institution.trim() || !form.email.trim()) {
      toast.error("Please provide your institution name and work email.");
      return;
    }
    setSubmitted(true);
    toast.success("Pilot deployment brief prepared");
  };

  const buildBriefText = () => {
    const modelLabel =
      DEPLOYMENT_MODELS.find((m) => m.id === form.deployment)?.label || form.deployment;
    return [
      "VisOra Institutional Pilot Request",
      `Institution: ${form.institution}`,
      `Contact: ${form.contactName || "N/A"} (${form.email})`,
      `Estimated Student/Staff Seats: ${form.seats}`,
      `Preferred Deployment: ${modelLabel}`,
      form.notes ? `Notes: ${form.notes}` : null,
    ]
      .filter(Boolean)
      .join("\n");
  };

  const handleCopyBrief = async () => {
    try {
      await navigator.clipboard.writeText(buildBriefText());
      toast.success("Deployment brief copied to clipboard");
    } catch {
      toast.error("Unable to copy automatically — please select and copy the brief.");
    }
  };

  const emailSubject = `VisOra Pilot Request — ${form.institution || "Institutional Deployment"}`;
  const emailBody = buildBriefText();
  const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=gattuvishnuphani@gmail.com&su=${encodeURIComponent(
    emailSubject
  )}&body=${encodeURIComponent(emailBody)}`;
  const mailtoUrl = `mailto:gattuvishnuphani@gmail.com?subject=${encodeURIComponent(
    emailSubject
  )}&body=${encodeURIComponent(emailBody)}`;

  const closeDialog = () => {
    dialogRef.current?.close();
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="pilot-dialog-title"
      className="visora-dialog m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl shadow-slate-900/20 backdrop:bg-slate-900/40 backdrop:backdrop-blur-sm"
    >
      <div className="relative p-6 sm:p-8">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-800">
              <ShieldCheck size={13} />
              VisOra Enterprise Onboarding
            </div>
            <h1 id="pilot-dialog-title" className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {submitted ? "Pilot Brief Ready" : "Request an Institutional Pilot"}
            </h1>
            <p className="mt-1 text-xs leading-5 text-slate-600">
              {submitted
                ? "Copy or share this configuration brief with your VisOra deployment team."
                : "Configure your campus rollout parameters for Cloud SaaS, Hybrid Edge, or On-Premise Docker."}
            </p>
          </div>
          <button
            type="button"
            onClick={closeDialog}
            aria-label="Close pilot request dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
          >
            <X size={17} />
          </button>
        </div>

        {submitted ? (
          <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <CheckCircle2 className="mt-0.5 shrink-0 text-emerald-600" size={20} />
              <div className="text-xs leading-5 text-emerald-950">
                <p className="font-semibold">Configuration summary generated</p>
                <p className="mt-0.5 text-emerald-800">
                  Copy this specification brief to initiate campus provisioning and RTSP/FAISS sizing.
                </p>
              </div>
            </div>

            <pre className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-6 text-slate-700">
              {buildBriefText()}
            </pre>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <a
                href={gmailUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#0F4C81] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0c3d68]"
              >
                <Mail size={16} />
                Email Founder (Gmail)
              </a>
              <a
                href={mailtoUrl}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Mail App
              </a>
              <button
                type="button"
                onClick={handleCopyBrief}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <Copy size={15} />
                Copy
              </button>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
              >
                Edit
              </button>
            </div>
            <p className="text-center text-[11px] text-slate-500">
              Direct contact: Vishnu Phani Gattu ·{" "}
              <a href="mailto:gattuvishnuphani@gmail.com" className="font-semibold text-[#0F4C81] hover:underline">
                gattuvishnuphani@gmail.com
              </a>{" "}
              ·{" "}
              <a href="tel:+918341426446" className="font-semibold text-[#0F4C81] hover:underline">
                +91 8341426446
              </a>
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="pilot-institution" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Institution or Enterprise Name
              </label>
              <div className="relative">
                <Building2
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="pilot-institution"
                  name="institution"
                  type="text"
                  required
                  autoFocus
                  autoComplete="organization"
                  value={form.institution}
                  onChange={handleChange}
                  placeholder="e.g., VNRVJIET / Horizon University"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="pilot-contact" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Your Name
                </label>
                <input
                  id="pilot-contact"
                  name="contactName"
                  type="text"
                  autoComplete="name"
                  value={form.contactName}
                  onChange={handleChange}
                  placeholder="Dr. A. Sharma"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15"
                />
              </div>

              <div>
                <label htmlFor="pilot-email" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Institutional Email
                </label>
                <div className="relative">
                  <Mail
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="pilot-email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="dean@campus.edu"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="pilot-seats" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Active Population (Seats)
                </label>
                <div className="relative">
                  <Users
                    size={16}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="pilot-seats"
                    name="seats"
                    type="number"
                    min="50"
                    step="50"
                    value={form.seats}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pilot-deployment" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Deployment Architecture
                </label>
                <select
                  id="pilot-deployment"
                  name="deployment"
                  value={form.deployment}
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15"
                >
                  {DEPLOYMENT_MODELS.map((model) => (
                    <option key={model.id} value={model.id}>
                      {model.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="pilot-notes" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Camera Streams / LMS Requirements (Optional)
              </label>
              <textarea
                id="pilot-notes"
                name="notes"
                rows={3}
                value={form.notes}
                onChange={handleChange}
                placeholder="Number of lecture halls, RTSP camera feeds, Telegram reporting channel needs..."
                className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={closeDialog}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#0F4C81] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0c3d68]"
              >
                Generate Pilot Brief
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
};

export default PilotRequestDialog;
