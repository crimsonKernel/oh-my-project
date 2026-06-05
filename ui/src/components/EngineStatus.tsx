import { type OwnerFacingError, normalizeError } from "../ipc";

type Props = { ready: boolean; error: string | OwnerFacingError | null; compact?: boolean };

export default function EngineStatus({ ready, error, compact }: Props) {
  const ownerError = error ? (typeof error === "string" ? normalizeError(error) : error) : null;
  const softStarting = ownerError?.kind === "engine_starting";
  const hasHardError = !!ownerError && !softStarting;
  const state = hasHardError ? "error" : ready ? "ready" : "connecting";
  const color = hasHardError ? "bg-rose-400" : ready ? "bg-emerald-400" : "bg-amber-300";
  const pillTone = hasHardError
    ? "border-rose-400/30 bg-rose-500/10 text-rose-100"
    : ready
      ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-100"
      : "border-amber-400/30 bg-amber-400/10 text-amber-100";
  const label = hasHardError ? "AI needs attention" : ready ? "AI ready" : "Starting AI";

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold ${pillTone}`}
        aria-live="polite"
        title={ownerError ? `${ownerError.message} ${ownerError.recovery}` : `${state}: local AI status`}
      >
        <span className={`status-dot ${color} ${ready && !error ? "shadow-[0_0_14px_rgba(52,211,153,0.75)]" : ""}`} />
        <span className="hidden sm:inline">{label}</span>
      </span>
    );
  }

  return (
    <div className="surface rounded-3xl px-6 py-6 text-center" aria-live="polite" role={hasHardError ? "alert" : "status"}>
      <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/20 bg-emerald-400/10 shadow-lg shadow-emerald-500/10">
        <span className={`status-dot h-3 w-3 ${color}`} />
      </div>
      <p className="text-sm font-bold text-slate-50">{label}</p>
      <p className="mt-2 text-xs leading-5 text-slate-400">
        {ownerError ? ownerError.message : "Preparing local AI and project memory. This may take a moment on first start."}
      </p>
      {ownerError && <p className={`mt-3 rounded-2xl border px-3 py-2 text-xs leading-5 ${softStarting ? "border-amber-400/20 bg-amber-400/10 text-amber-100" : "border-rose-400/20 bg-rose-500/10 text-rose-100"}`}>{ownerError.recovery}</p>}
    </div>
  );
}
