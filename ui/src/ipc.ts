import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import type { Locale } from "./i18n";

export interface IpcError { code: number; message: string }
export interface OwnerFacingError {
  kind: string;
  message: string;
  recovery: string;
}
export interface DoctorCheck { ok?: boolean; version?: string; recovery?: string }
export interface DoctorResult {
  python: DoctorCheck;
  playwright: DoctorCheck;
  openai_key: DoctorCheck;
  disk_free_mb?: number;
}
export interface ProjectRuntimeSettings {
  auto_init_on_open?: boolean;
  autoInitOnOpen?: boolean;
  follow_up_reminders?: boolean;
  followUpReminders?: boolean;
  dispatch_dry_run_only?: boolean;
  dispatchDryRunOnly?: boolean;
  scheduled_scan_enabled?: boolean;
  scheduledScanEnabled?: boolean;
  scheduled_scan_interval_minutes?: number;
  scheduledScanIntervalMinutes?: number;
  repo_change_trigger?: boolean;
  repoChangeTrigger?: boolean;
  blocked_auto_run_paths?: string[];
  blockedAutoRunPaths?: string[];
}
export interface EvidenceRef {
  kind: string;
  uri: string;
  hash?: string;
  source_path?: string;
  sourcePath?: string;
  source_type?: string;
  sourceType?: string;
  snippet?: string;
  claim?: string;
  weight?: number;
}
export interface Pain {
  id: number;
  title: string;
  status: string;
  description?: string;
  consequence?: string;
  confidence?: number;
  evidence?: EvidenceRef[];
  evidence_refs?: EvidenceRef[];
  evidenceRefs?: EvidenceRef[];
  flags?: string[];
  feedback_decision?: string;
  capability_id?: string;
}
export interface LoopStatus {
  run_id: number;
  runId?: number;
  state: string;
  user_state?: string;
  userState?: string;
  outcome?: string;
  final_pain_id?: number;
  finalPainId?: number;
  reason?: string;
  needs_owner_action?: boolean;
}
export interface VerificationStep { kind: string; spec?: Record<string, unknown>; timeout_s?: number }
export interface StrategyArtifact {
  id: number;
  strategy_id?: number;
  strategyId?: number;
  project_id: number;
  projectId?: number;
  run_id?: number | null;
  runId?: number | null;
  pain_id?: number | null;
  painId?: number | null;
  title: string;
  summary: string;
  priority: number;
  status: string;
  evidence_refs?: EvidenceRef[];
  evidenceRefs?: EvidenceRef[];
  decision_summary?: string;
  decisionSummary?: string;
  tradeoffs?: string[];
  created_at?: string;
  createdAt?: string;
}
export interface RejectedProposal {
  id: string;
  run_id?: number | null;
  runId?: number | null;
  title: string;
  reason?: string;
  capability_id?: string;
  capabilityId?: string;
  source_stage?: string;
  sourceStage?: string;
  created_at?: string;
  createdAt?: string;
}
export interface MemoryEvent {
  id: number;
  project_id: number;
  projectId?: number;
  run_id?: number | null;
  runId?: number | null;
  event_type: string;
  eventType?: string;
  source_status: string;
  sourceStatus?: string;
  payload: Record<string, unknown>;
  artifact_refs?: Array<Record<string, unknown>>;
  artifactRefs?: Array<Record<string, unknown>>;
  created_at?: string;
  createdAt?: string;
}
export interface LoopStageDetail {
  stage: string;
  status: string;
  input_summary?: string;
  inputSummary?: string;
  output_summary?: string;
  outputSummary?: string;
  artifact_id?: number | null;
  artifactId?: number | null;
  artifact?: Record<string, unknown> | null;
  evidence_refs?: EvidenceRef[];
  evidenceRefs?: EvidenceRef[];
  decision_summary?: string;
  decisionSummary?: string;
  failure_reason?: string | null;
  failureReason?: string | null;
  recovery_actions?: string[];
  recoveryActions?: string[];
  created_at?: string | null;
  createdAt?: string | null;
  invocation_status?: string | null;
  invocationStatus?: string | null;
}
export interface LoopDetail {
  run: LoopStatus;
  stages: LoopStageDetail[];
  strategies: StrategyArtifact[];
  memory_events?: MemoryEvent[];
  memoryEvents?: MemoryEvent[];
  decision_summary?: string;
  decisionSummary?: string;
  evidence_chain?: EvidenceRef[];
  evidenceChain?: EvidenceRef[];
}
export interface CompiledTask {
  task_id: string;
  pain_id?: string | number;
  title: string;
  motivation: string;
  prompt: string;
  implementation_brief?: string;
  implementationBrief?: string;
  strategy_id?: string | number;
  strategyId?: string | number;
  evidence_refs?: EvidenceRef[];
  evidenceRefs?: EvidenceRef[];
  scope_paths: string[];
  non_goals: string[];
  acceptance_criteria: string[];
  verification_plan?: VerificationStep[];
  agent_target: string;
  lifecycle_state?: string;
  lifecycleState?: string;
}
export interface ImprovementDetail {
  id: number;
  improvement_id?: number;
  improvementId?: number;
  pain_id?: number;
  painId?: number;
  status: string;
  lifecycle_state?: string;
  lifecycleState?: string;
  current_action?: string;
  currentAction?: string;
  agent_target?: string;
  agentTarget?: string;
  prompt?: string;
  scope_paths?: string[];
  scopePaths?: string[];
  non_goals?: string[];
  nonGoals?: string[];
  acceptance_criteria?: string[];
  acceptanceCriteria?: string[];
  last_dispatch?: Record<string, unknown> | null;
  lastDispatch?: Record<string, unknown> | null;
  last_verification?: Record<string, unknown> | null;
  lastVerification?: Record<string, unknown> | null;
  last_feedback?: Record<string, unknown> | null;
  lastFeedback?: Record<string, unknown> | null;
  timeline?: MemoryEvent[];
  source?: Record<string, unknown>;
}
export interface ActionableImprovement extends ImprovementDetail {
  title: string;
  motivation: string;
  created_at?: string | null;
  createdAt?: string | null;
}
export interface HistoryEvent { id: number; title: string; status: string; created_at: string }
export interface ProjectAutoInit {
  project_id: number;
  projectId?: number;
  run_id: number;
  runId?: number;
  snapshot_id: number;
  snapshotId?: number;
  cached?: boolean;
  product_target: string;
  productTarget?: string;
  missing_caps: Array<{ id: string; name: string }>;
  missingCaps?: Array<{ id: string; name: string }>;
  candidate_needs: Array<{ capability_id: string; title: string; scope_paths: string[] }>;
  candidateNeeds?: Array<{ capability_id: string; title: string; scope_paths: string[] }>;
  aspirational_needs: Array<{ capability_id: string; title: string }>;
  aspirationalNeeds?: Array<{ capability_id: string; title: string }>;
}
export interface ProjectBackgroundTriggerResult {
  trigger: string;
  started: boolean;
  reason: string;
  run?: LoopStatus | null;
  metadata?: Record<string, unknown>;
}
export interface SavedProject {
  id: number;
  projectId?: number;
  root_path: string;
  rootPath?: string;
  name: string;
  path_valid?: boolean;
  pathValid?: boolean;
  path_status?: string;
  pathStatus?: string;
  invalid_reason?: string | null;
  invalidReason?: string | null;
  goal?: string | null;
  latest_loop?: LoopStatus | null;
  latestLoop?: LoopStatus | null;
  settings?: ProjectRuntimeSettings;
  project_settings?: ProjectRuntimeSettings;
  projectSettings?: ProjectRuntimeSettings;
}

function friendlyFallback(raw: string): OwnerFacingError {
  const lower = raw.toLowerCase();
  if (lower.includes("sidecar_timeout") || lower.includes("engine_timeout")) {
    return {
      kind: "engine_timeout",
      message: "AI took too long to answer.",
      recovery: "Try again. The app will replace the stuck local AI process instead of asking you to restart everything.",
    };
  }
  if (lower.includes("sidecar_crash")) {
    return {
      kind: "engine_recovering",
      message: "AI restarted unexpectedly.",
      recovery: "Try again. The app will start a fresh local AI process automatically.",
    };
  }
  if (lower.includes("poisoned lock") || lower.includes("cargo check") || lower.includes("restart the machine")) {
    return {
      kind: "engine_recovering",
      message: "The local AI engine is recovering from an internal restart.",
      recovery: "Try the action again. If it repeats, open Settings → Diagnostics and run the guided check.",
    };
  }
  if (lower.includes("sidecar_missing")) {
    return {
      kind: "sidecar_missing",
      message: "The local AI engine is not available.",
      recovery: "Open Settings → Diagnostics. If this is a development build, the report will show the missing local engine path.",
    };
  }
  if (lower.includes("python_missing")) {
    return {
      kind: "python_missing",
      message: "The local AI engine could not start.",
      recovery: "Open Settings → Diagnostics. The app will show which local runtime requirement needs attention.",
    };
  }
  if (lower.includes("project path") || lower.includes("project_path_invalid")) {
    return {
      kind: "project_path_invalid",
      message: "The project path is not usable.",
      recovery: "Choose an existing local folder that the app can read.",
    };
  }
  if (lower.includes("api key") || lower.includes("openai")) {
    return {
      kind: "openai_key_missing",
      message: "AI access is not configured yet.",
      recovery: "Add an OpenAI-compatible API key in your environment, then retry. Settings → Diagnostics can confirm whether the app can see it.",
    };
  }
  if (lower.includes("blocked")) {
    return {
      kind: "loop_blocked",
      message: "AI could not finish this step.",
      recovery: "Open Settings → Diagnostics, fix the reported issue, then retry.",
    };
  }
  return {
    kind: "engine_unavailable",
    message: raw || "The local AI engine is unavailable.",
    recovery: "Try again once. If it repeats, open Settings → Advanced check instead of restarting blindly.",
  };
}

function userSafeError(kind: string, message: string, recovery: string): OwnerFacingError {
  const text = `${kind} ${message} ${recovery}`.toLowerCase();
  if (kind === "sidecar_timeout" || kind === "engine_timeout" || text.includes("sidecar_timeout")) {
    return {
      kind: "engine_timeout",
      message: "AI took too long to answer.",
      recovery: "Try again. The app will replace the stuck local AI process instead of asking you to restart everything.",
    };
  }
  if (kind === "sidecar_crash" || text.includes("sidecar_crash")) {
    return {
      kind: "engine_recovering",
      message: "AI restarted unexpectedly.",
      recovery: "Try again. The app will start a fresh local AI process automatically.",
    };
  }
  if (text.includes("poisoned lock") || text.includes("cargo check") || text.includes("restart the machine")) {
    return {
      kind: "engine_recovering",
      message: "The local AI engine is recovering from an internal restart.",
      recovery: "Try the action again. If it repeats, open Settings → Diagnostics and run the guided check.",
    };
  }
  if (kind === "sidecar_missing" || text.includes("sidecar_missing")) {
    return {
      kind: "sidecar_missing",
      message: "The local AI engine is not available.",
      recovery: "Open Settings → Diagnostics. If this is a development build, the report will show the missing local engine path.",
    };
  }
  if (kind === "python_missing" || text.includes("python")) {
    return {
      kind: "python_missing",
      message: "The local AI engine could not start.",
      recovery: "Open Settings → Diagnostics. The app will show which local runtime requirement needs attention.",
    };
  }
  if (kind === "openai_key_missing" || text.includes("api key") || text.includes("openai")) {
    return {
      kind: "openai_key_missing",
      message: "AI access is not configured yet.",
      recovery: "Add an OpenAI-compatible API key, then retry. Settings → Diagnostics can confirm whether the app can see it.",
    };
  }
  if (kind === "project_path_invalid") {
    return {
      kind,
      message: "The product folder is not usable.",
      recovery: "Choose an existing local folder that the app can read.",
    };
  }
  if (kind === "loop_blocked") {
    return {
      kind,
      message: "AI could not finish this step.",
      recovery: "Open Settings → Diagnostics, fix the reported issue, then retry.",
    };
  }
  return { kind, message, recovery };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value : undefined;
}

function kindFromCode(code: unknown): string {
  if (code === -32041) return "openai_key_missing";
  if (code === -32042) return "project_path_invalid";
  if (code === -32043) return "loop_blocked";
  if (code === -32601) return "method_not_found";
  if (code === -32602) return "invalid_params";
  return "engine_error";
}

function ownerErrorFromRecord(obj: Record<string, unknown>): OwnerFacingError | null {
  const directMessage = stringValue(obj.message);
  const directRecovery = stringValue(obj.recovery);
  const directKind = stringValue(obj.kind);
  if (directMessage && directRecovery) {
    return userSafeError(directKind ?? "engine_error", directMessage, directRecovery);
  }

  const data = isRecord(obj.data) ? obj.data : null;
  const dataRecovery = data ? stringValue(data.recovery) : undefined;
  if (directMessage && dataRecovery) {
    return userSafeError(directKind ?? kindFromCode(obj.code), directMessage, dataRecovery);
  }

  const nested = obj.error;
  if (isRecord(nested)) {
    return ownerErrorFromRecord(nested);
  }

  return null;
}

function readableObject(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return "Unknown engine error";
  }
}

export function normalizeError(err: unknown): OwnerFacingError {
  if (typeof err === "string") {
    try {
      const parsed = JSON.parse(err) as unknown;
      if (isRecord(parsed)) {
        const normalized = ownerErrorFromRecord(parsed);
        if (normalized) return normalized;
      }
    } catch {
      // Fall through to heuristic mapping.
    }
    return friendlyFallback(err);
  }
  if (err instanceof Error) return normalizeError(err.message);
  if (isRecord(err)) {
    const normalized = ownerErrorFromRecord(err);
    if (normalized) return normalized;
    return friendlyFallback(readableObject(err));
  }
  return friendlyFallback(String(err ?? ""));
}

async function call<T>(method: string, params?: unknown): Promise<T> {
  try {
    return await invoke<T>("ipc_call", { method, params: params ?? null });
  } catch (err) {
    throw normalizeError(err);
  }
}

export const ping = () => call<{ ok: boolean; version?: string }>("engine.ping");
export const runDoctor = () => call<DoctorResult>("engine.doctor");
export const openProject = (path: string, goal?: string) =>
  call<{ projectId: number; settings?: ProjectRuntimeSettings; projectSettings?: ProjectRuntimeSettings }>("project.open", { path, goal });
export const getProjectSettings = (projectId: number) =>
  call<ProjectRuntimeSettings>("project.settings", { projectId });
export const updateProjectSettings = (projectId: number, patch: ProjectRuntimeSettings) =>
  call<ProjectRuntimeSettings>("project.settings.update", { projectId, ...patch });
export const autoInitProject = (projectId: number, rootPath: string, locale?: Locale) =>
  call<ProjectAutoInit>("project.autoinit", { projectId, rootPath, locale: locale ?? null });
export const triggerProjectBackground = (projectId: number, rootPath: string, trigger = "project_open", locale?: Locale) =>
  call<ProjectBackgroundTriggerResult>("project.background.trigger", { projectId, rootPath, trigger, locale: locale ?? null });
export const listProjects = () =>
  call<SavedProject[]>("project.list");
export const removeProject = (projectId: number) =>
  call<{ ok: boolean; removed: Pick<SavedProject, "id" | "projectId" | "name" | "root_path" | "rootPath"> }>("project.remove", { projectId });
export const listPains = (projectId: number, filter?: string) =>
  call<Pain[]>("pain.list", { projectId, filter: filter ?? null });
export const recordFeedback = (targetKind: string, targetId: number, action: string) =>
  call<{ ok: boolean }>("feedback.record", { targetKind, targetId, action });
export const listStrategies = (projectId: number, runId?: number | null) =>
  call<StrategyArtifact[]>("strategy.list", { projectId, runId: runId ?? null });
export const listRejectedProposals = (projectId: number) =>
  call<RejectedProposal[]>("proposal.list", { projectId });
export const compileStrategy = (strategyId: number, locale?: Locale): Promise<{improvement_id: number; improvementId?: number; strategy: StrategyArtifact; task: CompiledTask; implementation_brief: string; implementationBrief?: string}> =>
  call("strategy.compile", { strategyId, locale: locale ?? null });
export const improvementDetail = (improvementId: number) =>
  call<ImprovementDetail>("improvement.detail", { improvementId });
export const listImprovements = (projectId: number, includeClosed = false) =>
  call<ActionableImprovement[]>("improvement.list", { projectId, includeClosed });
export const resumeTask = (improvementId: number, locale?: Locale) =>
  call<{ improvement_id: number; improvementId?: number; task: CompiledTask; detail: ImprovementDetail }>("task.resume", { improvementId, locale: locale ?? null });
export const loopDetail = (runId: number) =>
  call<LoopDetail>("loop.detail", { runId });
export const memoryTimeline = (projectId: number, runId?: number | null) =>
  call<MemoryEvent[]>("memory.timeline", { projectId, runId: runId ?? null });
export const listAspirations = (projectId: number) =>
  call<Array<{id: number; content: string; status: string}>>("aspiration.list", { projectId });

export async function runLoop(projectId: number, rootPath: string, locale?: Locale): Promise<LoopStatus> {
  return call<LoopStatus>("loop.run", { projectId, rootPath, locale: locale ?? null });
}
export async function loopStatus(runId: number): Promise<LoopStatus> {
  return call<LoopStatus>("loop.status", { runId });
}
export async function cancelLoop(runId: number): Promise<LoopStatus> {
  return call<LoopStatus>("loop.cancel", { runId });
}
export async function compileTask(painId: number, agentTarget?: string, locale?: Locale): Promise<{improvement_id: number; task: CompiledTask}> {
  return call("task.compile", { painId, agentTarget: agentTarget ?? null, locale: locale ?? null });
}
export async function dispatchTask(improvementId: number, target: string, dryRun?: boolean, extra?: Record<string, unknown>): Promise<unknown> {
  const payload: Record<string, unknown> = { improvementId, target, ...(extra ?? {}) };
  if (dryRun !== undefined) payload.dryRun = dryRun;
  return call("task.dispatch", payload);
}
export async function verifyRun(improvementId: number, rootPath: string, url?: string): Promise<{result: string; verification_id?: number; signals?: Array<Record<string, unknown>>}> {
  return call("verify.run", { improvementId, rootPath, url: url ?? null });
}

export async function chooseFolder(): Promise<string | null> {
  try {
    const selected = await open({ directory: true, multiple: false });
    return typeof selected === "string" ? selected : null;
  } catch (err) {
    throw normalizeError(err);
  }
}
