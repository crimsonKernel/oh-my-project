import { useEffect, useMemo, useState } from "react";
import { getProjectSettings, normalizeError, runDoctor, updateProjectSettings, type DoctorResult, type ProjectRuntimeSettings } from "../ipc";
import { type Locale } from "../i18n";
import { useI18n } from "../i18n";
import { useTheme, type ThemePreference } from "../theme";
import FocusScope from "./FocusScope";

export type SettingsTab = "general" | "runtime" | "diagnostics" | "shortcuts" | "about";

const TABS: Array<{ id: SettingsTab; labelKey: string; copyKey: string }> = [
  { id: "general", labelKey: "settings.tab.general", copyKey: "settings.tab.generalCopy" },
  { id: "runtime", labelKey: "settings.tab.runtime", copyKey: "settings.tab.runtimeCopy" },
  { id: "diagnostics", labelKey: "settings.tab.diagnostics", copyKey: "settings.tab.diagnosticsCopy" },
  { id: "shortcuts", labelKey: "settings.tab.shortcuts", copyKey: "settings.tab.shortcutsCopy" },
  { id: "about", labelKey: "settings.tab.about", copyKey: "settings.tab.aboutCopy" },
];

function StatusCard({ label, ok, detail }: { label: string; ok: boolean; detail?: string }) {
  const { t } = useI18n();
  return (
    <div className={`rounded-2xl border px-3 py-3 ${ok ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}`}>
      <p className="text-sm font-black text-slate-950">{label}</p>
      <p className={`mt-1 text-xs font-black ${ok ? "text-emerald-700" : "text-amber-700"}`}>{ok ? t("state.ok") : t("state.attention")}</p>
      {detail && <p className="mt-2 line-clamp-3 text-xs leading-5 text-slate-600">{detail}</p>}
    </div>
  );
}

function buildDiagnosticReport(doctor: DoctorResult | null, error: string | null) {
  const redact = (value: unknown) => JSON.stringify(value, null, 2).replace(/(sk-|OPENAI_API_KEY=)[A-Za-z0-9_\-]+/g, "$1[redacted]");
  return [
    "oh-my-product diagnostic report",
    `created_at=${new Date().toISOString()}`,
    "",
    "summary:",
    doctor ? "- doctor checks completed" : "- doctor checks not run yet",
    error ? `- last_error=${error}` : "- last_error=none",
    "",
    "checks:",
    doctor ? redact(doctor) : "not available",
  ].join("\n");
}

function normalizeRuntimeSettings(value: ProjectRuntimeSettings | null | undefined) {
  return {
    autoInitOnOpen: value?.autoInitOnOpen ?? value?.auto_init_on_open ?? true,
    followUpReminders: value?.followUpReminders ?? value?.follow_up_reminders ?? true,
    dispatchDryRunOnly: value?.dispatchDryRunOnly ?? value?.dispatch_dry_run_only ?? true,
    scheduledScanEnabled: value?.scheduledScanEnabled ?? value?.scheduled_scan_enabled ?? false,
    scheduledScanIntervalMinutes: value?.scheduledScanIntervalMinutes ?? value?.scheduled_scan_interval_minutes ?? 60,
    repoChangeTrigger: value?.repoChangeTrigger ?? value?.repo_change_trigger ?? true,
    blockedAutoRunPaths: (value?.blockedAutoRunPaths ?? value?.blocked_auto_run_paths ?? []).join("\n"),
  };
}

type RuntimeSettingsState = ReturnType<typeof normalizeRuntimeSettings>;
type RuntimeToggleKey = "autoInitOnOpen" | "followUpReminders" | "dispatchDryRunOnly" | "scheduledScanEnabled" | "repoChangeTrigger";
type RuntimeFieldKey = "scheduledScanIntervalMinutes" | "blockedAutoRunPaths";
type RuntimeSaveKey = RuntimeToggleKey | RuntimeFieldKey;

export default function SettingsPage({ projectId, onClose, initialTab = "general" }: { projectId?: number | null; onClose?: () => void; initialTab?: SettingsTab }) {
  const { locale, setLocale, t } = useI18n();
  const { themePreference, resolvedTheme, setThemePreference } = useTheme();
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab);
  const [doctor, setDoctor] = useState<DoctorResult | null>(null);
  const [doctorError, setDoctorError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [runtimeSettings, setRuntimeSettings] = useState<RuntimeSettingsState>(() => normalizeRuntimeSettings(null));
  const [savedRuntimeSettings, setSavedRuntimeSettings] = useState<RuntimeSettingsState>(() => normalizeRuntimeSettings(null));
  const [runtimeLoading, setRuntimeLoading] = useState(false);
  const [runtimeSaving, setRuntimeSaving] = useState<RuntimeSaveKey | null>(null);
  const [runtimeMessage, setRuntimeMessage] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const languageOptions: Array<{ id: Locale; label: string }> = [
    { id: "en", label: t("settings.english") },
    { id: "zh", label: t("settings.chinese") },
  ];
  const themeOptions: Array<{ id: ThemePreference; label: string; copy: string }> = [
    { id: "system", label: t("settings.theme.system"), copy: t("settings.theme.systemCopy") },
    { id: "light", label: t("settings.theme.light"), copy: t("settings.theme.lightCopy") },
    { id: "dark", label: t("settings.theme.dark"), copy: t("settings.theme.darkCopy") },
  ];
  const report = useMemo(() => buildDiagnosticReport(doctor, doctorError), [doctor, doctorError]);

  useEffect(() => {
    if (!projectId) {
      const defaults = normalizeRuntimeSettings(null);
      setRuntimeSettings(defaults);
      setSavedRuntimeSettings(defaults);
      setRuntimeMessage(null);
      return;
    }
    let cancelled = false;
    setRuntimeLoading(true);
    setRuntimeMessage(null);
    void getProjectSettings(projectId)
      .then((settings) => {
        if (cancelled) return;
        const normalized = normalizeRuntimeSettings(settings);
        setRuntimeSettings(normalized);
        setSavedRuntimeSettings(normalized);
      })
      .catch((err) => {
        if (cancelled) return;
        const normalized = normalizeError(err);
        setRuntimeMessage(`${normalized.message} ${normalized.recovery}`);
      })
      .finally(() => {
        if (!cancelled) setRuntimeLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  async function handleDoctor() {
    setChecking(true);
    setDoctorError(null);
    try {
      setDoctor(await runDoctor());
      setActiveTab("diagnostics");
    } catch (err) {
      const normalized = normalizeError(err);
      setDoctorError(`${normalized.message} ${normalized.recovery}`);
      setActiveTab("diagnostics");
    } finally {
      setChecking(false);
    }
  }

  async function copyReport() {
    await navigator.clipboard.writeText(report);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  }

  async function saveRuntimeSettings(next: RuntimeSettingsState, key: RuntimeSaveKey, previous: RuntimeSettingsState) {
    if (!projectId) return;
    setRuntimeSaving(key);
    setRuntimeMessage(null);
    try {
      const saved = await updateProjectSettings(projectId, {
        autoInitOnOpen: next.autoInitOnOpen,
        followUpReminders: next.followUpReminders,
        dispatchDryRunOnly: next.dispatchDryRunOnly,
        scheduledScanEnabled: next.scheduledScanEnabled,
        scheduledScanIntervalMinutes: Math.max(5, Number(next.scheduledScanIntervalMinutes) || 60),
        repoChangeTrigger: next.repoChangeTrigger,
        blockedAutoRunPaths: next.blockedAutoRunPaths
          .split(/\r?\n/)
          .map((item) => item.trim())
          .filter(Boolean),
      });
      const normalized = normalizeRuntimeSettings(saved);
      setRuntimeSettings(normalized);
      setSavedRuntimeSettings(normalized);
      setRuntimeMessage(t("settings.runtimeSaved"));
    } catch (err) {
      setRuntimeSettings(previous);
      const normalized = normalizeError(err);
      setRuntimeMessage(`${normalized.message} ${normalized.recovery}`);
    } finally {
      setRuntimeSaving(null);
    }
  }

  async function handleRuntimeToggle(key: RuntimeToggleKey, nextValue: boolean) {
    if (!projectId) return;
    const previous = runtimeSettings;
    const next = { ...previous, [key]: nextValue };
    setRuntimeSettings(next);
    await saveRuntimeSettings(next, key, previous);
  }

  async function handleRuntimeFieldSave(key: RuntimeFieldKey) {
    if (!projectId) return;
    await saveRuntimeSettings(runtimeSettings, key, savedRuntimeSettings);
  }

  const content = (
    <section className="settings-native-panel">
      <div className="settings-native-header">
        <div>
          <p className="desktop-kicker">{t("nav.settings")}</p>
          <h1>{t("settings.header")}</h1>
          <p>{t("settings.headerCopy")}</p>
        </div>
        {onClose && <button onClick={onClose} className="btn-secondary">{t("common.close")}</button>}
      </div>

      <div className="settings-native-tabs" role="tablist" aria-label={t("settings.title")}>
        {TABS.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={activeTab === tab.id ? "active" : ""}
          >
            <span>{t(tab.labelKey)}</span>
            <small>{t(tab.copyKey)}</small>
          </button>
        ))}
      </div>

      <main className="settings-native-body soft-scrollbar">
        {activeTab === "general" && (
          <div className="space-y-4">
            <section className="desktop-setting-card">
              <p className="desktop-kicker">{t("settings.language")}</p>
              <h2>{t("settings.language")}</h2>
              <p>{t("settings.languageCopy")}</p>
              <div className="settings-choice-list">
                {languageOptions.map((option) => (
                  <button key={option.id} onClick={() => setLocale(option.id)} className={locale === option.id ? "active" : ""}>
                    <span>{option.label}</span>
                    <strong>{locale === option.id ? t("settings.active") : option.id}</strong>
                  </button>
                ))}
              </div>
            </section>
            <section className="desktop-setting-card">
              <p className="desktop-kicker">{t("settings.theme")}</p>
              <h2>{t("settings.themeTitle")}</h2>
              <p>{t("settings.themeCopy")}</p>
              <div className="settings-choice-list theme-choice-list">
                {themeOptions.map((option) => (
                  <button key={option.id} onClick={() => setThemePreference(option.id)} className={themePreference === option.id ? "active" : ""}>
                    <span>
                      {option.label}
                      <small>{option.copy}</small>
                    </span>
                    <strong>{themePreference === option.id ? t("settings.active") : option.id}</strong>
                  </button>
                ))}
              </div>
              {themePreference === "system" && <p className="theme-resolved-note">{t("settings.themeResolved").replace("{mode}", t(`settings.theme.${resolvedTheme}`))}</p>}
            </section>
            <section className="grid gap-4 md:grid-cols-2">
              <div className="desktop-setting-card">
                <p className="desktop-kicker">{t("settings.desktopShell")}</p>
                <h2>{t("settings.fixedLayout")}</h2>
                <p>{t("settings.fixedLayoutCopy")}</p>
              </div>
              <div className="desktop-setting-card">
                <p className="desktop-kicker">{t("settings.interruptions")}</p>
                <h2>{t("settings.necessaryPrompts")}</h2>
                <p>{t("settings.necessaryPromptsCopy")}</p>
              </div>
            </section>
          </div>
        )}

        {activeTab === "runtime" && (
          <div className="space-y-4">
            <section className="desktop-setting-card">
              <div className="settings-card-row">
                <div>
                  <p className="desktop-kicker">{t("settings.tab.runtime")}</p>
                  <h2>{t("settings.runtimeTitle")}</h2>
                  <p>{t("settings.runtimeCopy")}</p>
                </div>
                <button onClick={handleDoctor} disabled={checking} className="btn-primary shrink-0">{checking ? t("common.checking") : t("settings.runCheck")}</button>
              </div>
            </section>
            <section className="desktop-setting-card">
              <p className="desktop-kicker">{t("settings.runtimePolicy")}</p>
              <h2>{t("settings.runtimePolicyTitle")}</h2>
              <p>{projectId ? t("settings.runtimePolicyCopy") : t("settings.runtimeNoProject")}</p>
              <div className="settings-choice-list">
                {[
                  {
                    key: "autoInitOnOpen" as const,
                    title: t("settings.runtime.autoInit"),
                    copy: t("settings.runtime.autoInitCopy"),
                    value: runtimeSettings.autoInitOnOpen,
                  },
                  {
                    key: "followUpReminders" as const,
                    title: t("settings.runtime.followUp"),
                    copy: t("settings.runtime.followUpCopy"),
                    value: runtimeSettings.followUpReminders,
                  },
                  {
                    key: "dispatchDryRunOnly" as const,
                    title: t("settings.runtime.dispatchPreview"),
                    copy: t("settings.runtime.dispatchPreviewCopy"),
                    value: runtimeSettings.dispatchDryRunOnly,
                  },
                  {
                    key: "scheduledScanEnabled" as const,
                    title: t("settings.runtime.scheduledScan"),
                    copy: t("settings.runtime.scheduledScanCopy"),
                    value: runtimeSettings.scheduledScanEnabled,
                  },
                  {
                    key: "repoChangeTrigger" as const,
                    title: t("settings.runtime.repoChange"),
                    copy: t("settings.runtime.repoChangeCopy"),
                    value: runtimeSettings.repoChangeTrigger,
                  },
                ].map((item) => (
                  <button
                    key={item.key}
                    onClick={() => void handleRuntimeToggle(item.key, !item.value)}
                    disabled={!projectId || runtimeLoading || runtimeSaving !== null}
                    className={item.value ? "active" : ""}
                  >
                    <span>
                      {item.title}
                      <small>{item.copy}</small>
                    </span>
                    <strong>
                      {runtimeSaving === item.key ? t("common.loading") : item.value ? t("settings.enabled") : t("settings.disabled")}
                    </strong>
                  </button>
                ))}
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <label className="desktop-setting-card">
                  <p className="desktop-kicker">{t("settings.runtime.scheduleWindow")}</p>
                  <h3>{t("settings.runtime.scheduleWindowTitle")}</h3>
                  <p>{t("settings.runtime.scheduleWindowCopy")}</p>
                  <input
                    type="number"
                    min={5}
                    step={5}
                    value={runtimeSettings.scheduledScanIntervalMinutes}
                    disabled={!projectId || runtimeLoading || runtimeSaving !== null}
                    onChange={(event) => setRuntimeSettings((current) => ({ ...current, scheduledScanIntervalMinutes: Number(event.target.value) || 60 }))}
                    onBlur={() => void handleRuntimeFieldSave("scheduledScanIntervalMinutes")}
                    className="field mt-3"
                  />
                </label>
                <label className="desktop-setting-card">
                  <p className="desktop-kicker">{t("settings.runtime.blockedPaths")}</p>
                  <h3>{t("settings.runtime.blockedPathsTitle")}</h3>
                  <p>{t("settings.runtime.blockedPathsCopy")}</p>
                  <textarea
                    value={runtimeSettings.blockedAutoRunPaths}
                    disabled={!projectId || runtimeLoading || runtimeSaving !== null}
                    onChange={(event) => setRuntimeSettings((current) => ({ ...current, blockedAutoRunPaths: event.target.value }))}
                    onBlur={() => void handleRuntimeFieldSave("blockedAutoRunPaths")}
                    className="console-prompt-editor mt-3"
                  />
                </label>
              </div>
              {runtimeMessage && <p className="mt-3 text-xs text-slate-500">{runtimeMessage}</p>}
            </section>
          </div>
        )}

        {activeTab === "diagnostics" && (
          <div className="space-y-4">
            <section className="desktop-setting-card">
              <div className="settings-card-row">
                <div>
                  <p className="desktop-kicker">{t("settings.tab.diagnostics")}</p>
                  <h2>{t("settings.diagnosticsTitle")}</h2>
                  <p>{t("settings.diagnosticsCopy")}</p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <button onClick={handleDoctor} disabled={checking} className="btn-secondary">{checking ? t("common.checking") : t("settings.runCheck")}</button>
                  <button onClick={copyReport} className="btn-primary">{copied ? t("common.copied") : t("settings.copyReport")}</button>
                </div>
              </div>
              {doctor && (
                <div className="mt-4 grid gap-2 md:grid-cols-4">
                  <StatusCard label={t("diagnostic.python")} ok={!!doctor.python?.ok} detail={doctor.python?.version ?? doctor.python?.recovery} />
                  <StatusCard label={t("diagnostic.browser")} ok={!!doctor.playwright?.ok} detail={doctor.playwright?.recovery} />
                  <StatusCard label={t("diagnostic.aiAccess")} ok={!!doctor.openai_key?.ok} detail={doctor.openai_key?.recovery} />
                  <StatusCard label={t("diagnostic.disk")} ok={(doctor.disk_free_mb ?? 0) > 256} detail={`${doctor.disk_free_mb ?? "?"} ${t("diagnostic.freeSpace")}`} />
                </div>
              )}
              {doctorError && <p className="result-banner result-error mt-4 text-xs">{doctorError}</p>}
            </section>
            <details className="desktop-disclosure">
              <summary>{t("settings.reportDetails")}</summary>
              <div className="desktop-disclosure-body">
                <pre className="desktop-technical-output">{report}</pre>
              </div>
            </details>
          </div>
        )}

        {activeTab === "shortcuts" && (
          <section className="desktop-setting-card">
            <p className="desktop-kicker">{t("settings.tab.shortcuts")}</p>
            <h2>{t("settings.shortcutsTitle")}</h2>
            <div className="settings-shortcut-list">
              {[
                ["Ctrl/Cmd + K", t("shortcut.palette")],
                ["Ctrl/Cmd + O", t("shortcut.workspace")],
                ["Ctrl/Cmd + ,", t("shortcut.settings")],
                ["Esc", t("shortcut.escape")],
                [t("key.enter"), t("shortcut.enter")],
              ].map(([key, label]) => (
                <div key={key}>
                  <span>{key}</span>
                  <strong>{label}</strong>
                </div>
              ))}
            </div>
          </section>
        )}

        {activeTab === "about" && (
          <section className="desktop-setting-card">
            <p className="desktop-kicker">{t("settings.tab.about")}</p>
            <h2>oh-my-product</h2>
            <p>{t("settings.aboutCopy")}</p>
          </section>
        )}
      </main>

      <div className="settings-native-footer">
        <p>{t("settings.localPrefs")}</p>
        <button className="btn-secondary" onClick={onClose}>{t("common.done")}</button>
      </div>
    </section>
  );

  if (!onClose) return content;

  return (
    <div className="desktop-modal" role="presentation">
      <button className="absolute inset-0 cursor-default" onClick={onClose} aria-label={t("common.close")} />
      <FocusScope className="settings-native-shell desktop-modal-card relative w-full max-w-5xl" role="dialog" aria-modal="true" aria-label={t("settings.title")} onEscape={onClose}>{content}</FocusScope>
    </div>
  );
}
