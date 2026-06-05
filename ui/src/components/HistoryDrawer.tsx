import { useMemo, useState, useEffect, useRef } from "react";
import { memoryTimeline, normalizeError, type MemoryEvent, type OwnerFacingError } from "../ipc";
import { useI18n } from "../i18n";

type Props = { projectId: number | null; onClose: () => void };
type Filter = "all" | "success" | "blocked" | "pending" | "running" | "failed";

const STATUS_COLORS: Record<string, string> = {
  success: "text-emerald-700 bg-emerald-50 border-emerald-200",
  completed: "text-emerald-700 bg-emerald-50 border-emerald-200",
  blocked: "text-rose-700 bg-rose-50 border-rose-200",
  failed: "text-rose-700 bg-rose-50 border-rose-200",
  running: "text-sky-700 bg-sky-50 border-sky-200",
  pending: "text-amber-700 bg-amber-50 border-amber-200",
  created: "text-violet-700 bg-violet-50 border-violet-200",
};

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: "all", label: "history.filter.all" },
  { id: "success", label: "history.filter.success" },
  { id: "running", label: "history.filter.running" },
  { id: "pending", label: "history.filter.pending" },
  { id: "blocked", label: "history.filter.blocked" },
  { id: "failed", label: "history.filter.failed" },
];

function eventType(event: MemoryEvent) {
  return event.eventType ?? event.event_type;
}

function eventStatus(event: MemoryEvent) {
  return event.sourceStatus ?? event.source_status;
}

function eventTime(event: MemoryEvent) {
  return event.createdAt ?? event.created_at ?? "";
}

function readable(value: unknown) {
  if (value == null) return "—";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return String(value);
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function shortPayload(event: MemoryEvent) {
  const payload = event.payload ?? {};
  const title = payload.title;
  const reason = payload.reason;
  const state = payload.state;
  const strategyId = payload.strategy_id ?? payload.strategyId;
  const painId = payload.pain_id ?? payload.painId;
  const parts = [title, reason, state && `state=${state}`, strategyId && `strategy=${strategyId}`, painId && `pain=${painId}`].filter(Boolean);
  return parts.length ? parts.join(" · ") : readable(payload);
}

export default function HistoryDrawer({ projectId, onClose }: Props) {
  const { t } = useI18n();
  const [events, setEvents] = useState<MemoryEvent[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [error, setError] = useState<OwnerFacingError | null>(null);
  const [loading, setLoading] = useState(false);
  const dialogRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  function loadMemory() {
    if (projectId == null) return;
    setLoading(true);
    setError(null);
    memoryTimeline(projectId)
      .then(setEvents)
      .catch((err) => setError(normalizeError(err)))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadMemory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);

  useEffect(() => {
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();
    return () => previousFocusRef.current?.focus();
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button, [href], input, textarea, select, details summary, [tabindex]:not([tabindex="-1"])')).filter((el) => !el.hasAttribute("disabled") && !el.getAttribute("aria-hidden"));
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const counts = useMemo(() => events.reduce<Record<string, number>>((acc, event) => {
    const status = eventStatus(event) || "pending";
    acc[status] = (acc[status] ?? 0) + 1;
    return acc;
  }, {}), [events]);

  const visibleEvents = useMemo(() => {
    if (filter === "all") return events;
    return events.filter((event) => eventStatus(event) === filter || (filter === "success" && eventStatus(event) === "completed"));
  }, [filter, events]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/36 px-5 backdrop-blur-sm" role="presentation">
      <button className="absolute inset-0 cursor-default" onClick={onClose} aria-label={t("common.close")} />
      <aside ref={dialogRef} className="relative flex max-h-[min(760px,86vh)] w-full max-w-4xl flex-col overflow-hidden rounded-[1.6rem] border border-slate-200 bg-white shadow-2xl shadow-slate-950/25" role="dialog" aria-modal="true" aria-label={t("history.memoryTitle")}>
        <div className="flex flex-col gap-4 border-b border-slate-200 bg-slate-50/90 px-5 py-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="desktop-kicker">{t("history.memoryTitle")}</p>
              <h2 className="mt-1 text-2xl font-black tracking-[-0.04em] text-slate-950">{t("history.memoryTitle")}</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">{t("history.memoryCopy")}</p>
            </div>
            <button ref={closeButtonRef} onClick={onClose} className="btn-secondary">{t("common.close")}</button>
          </div>

          <div className="flex flex-wrap gap-2">
            {FILTERS.map((item) => (
              <button key={item.id} onClick={() => setFilter(item.id)} className={`rounded-full border px-3 py-1.5 text-sm font-bold transition ${filter === item.id ? "border-sky-200 bg-sky-50 text-sky-800" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"}`}>{t(item.label)}</button>
            ))}
          </div>

          <details className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
            <summary className="cursor-pointer text-sm font-black text-slate-800">{t("history.summaryTitle")}</summary>
            <div className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
              {[
                [t("history.filter.all"), events.length],
                [t("history.filter.success"), (counts.success ?? 0) + (counts.completed ?? 0)],
                [t("history.filter.running"), counts.running ?? 0],
                [t("history.filter.blocked"), counts.blocked ?? 0],
                [t("history.filter.failed"), counts.failed ?? 0],
              ].map(([label, count]) => (
                <div key={label} className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
                  <p className="text-lg font-black text-slate-950">{count}</p>
                  <p className="text-xs font-bold text-slate-500">{label}</p>
                </div>
              ))}
            </div>
          </details>
        </div>

        <div className="soft-scrollbar flex-1 overflow-y-auto px-5 py-5">
          {error ? (
            <div className="mt-4 rounded-3xl border border-rose-200 bg-rose-50 px-5 py-6">
              <p className="text-sm font-bold text-rose-800">{error.message}</p>
              <p className="mt-2 text-sm leading-6 text-rose-700">{error.recovery}</p>
              <button onClick={loadMemory} disabled={loading} className="btn-secondary mt-4">{loading ? t("history.retrying") : t("history.retry")}</button>
            </div>
          ) : visibleEvents.length === 0 ? (
            <div className="mt-4 rounded-3xl border border-dashed border-slate-300 bg-slate-50 px-5 py-10 text-center">
              <p className="text-sm font-bold text-slate-800">{loading ? `${t("common.loading")}…` : t("history.noEventsForFilter")}</p>
              <p className="mt-2 text-sm leading-6 text-slate-500">{t("history.realWorkspaceHint")}</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {visibleEvents.map((event) => {
                const status = eventStatus(event) || "pending";
                return (
                  <li key={event.id} className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm shadow-slate-950/5 transition hover:border-sky-200 hover:bg-sky-50/30">
                    <details>
                      <summary className="cursor-pointer list-none">
                        <div className="flex gap-3">
                          <span className="mt-1 h-8 w-1 shrink-0 rounded-full bg-sky-500" />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-base font-black leading-6 text-slate-950">{eventType(event)}</p>
                              <span className={`rounded-full border px-2.5 py-1 text-xs font-bold ${STATUS_COLORS[status] ?? "text-slate-600 bg-slate-50 border-slate-200"}`}>{status}</span>
                              {event.run_id != null && <span className="text-xs font-bold text-slate-500">{t("history.run")} {event.run_id}</span>}
                              <span className="ml-auto text-xs font-black text-sky-700">{t("common.inspect")}</span>
                            </div>
                            <p className="mt-2 line-clamp-2 text-sm leading-6 text-slate-600">{shortPayload(event)}</p>
                            {eventTime(event) && <p className="mt-1 text-xs font-bold text-slate-400">{eventTime(event)}</p>}
                          </div>
                        </div>
                      </summary>
                      <div className="mt-3 grid gap-3 md:grid-cols-2">
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm leading-6 text-slate-600">
                          <p className="font-black text-slate-900">{t("history.payload")}</p>
                          <pre className="mt-2 whitespace-pre-wrap break-words text-xs leading-5 text-slate-700">{readable(event.payload)}</pre>
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 text-sm leading-6 text-slate-600">
                          <p className="font-black text-slate-900">{t("history.artifactRefs")}</p>
                          <pre className="mt-2 whitespace-pre-wrap break-words text-xs leading-5 text-slate-700">{readable(event.artifactRefs ?? event.artifact_refs ?? [])}</pre>
                        </div>
                      </div>
                    </details>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
