import type { LoopStatus, ProjectRuntimeSettings } from "./ipc";

export type ProjectWorkflowSummary = Pick<
  LoopStatus,
  "run_id" | "runId" | "state" | "user_state" | "userState" | "needs_owner_action"
> | null;

export type ProjectConsoleProject = {
  id: number;
  projectId?: number;
  name: string;
  root_path?: string;
  rootPath?: string;
  path_valid?: boolean;
  pathValid?: boolean;
  path_status?: string;
  pathStatus?: string;
  invalid_reason?: string | null;
  invalidReason?: string | null;
  goal?: string | null;
  latest_loop?: ProjectWorkflowSummary;
  latestLoop?: ProjectWorkflowSummary;
  settings?: ProjectRuntimeSettings;
  project_settings?: ProjectRuntimeSettings;
  projectSettings?: ProjectRuntimeSettings;
};

export function projectId(project: ProjectConsoleProject) {
  return project.projectId ?? project.id;
}

export function projectRootPath(project: ProjectConsoleProject) {
  return project.rootPath ?? project.root_path ?? "";
}

export function projectLatestLoop(project: ProjectConsoleProject) {
  return project.latestLoop ?? project.latest_loop ?? null;
}

export function projectPathValid(project: ProjectConsoleProject) {
  return project.pathValid ?? project.path_valid ?? true;
}

export function projectPathStatus(project: ProjectConsoleProject) {
  return project.pathStatus ?? project.path_status ?? "ok";
}

export function projectInvalidReason(project: ProjectConsoleProject) {
  return project.invalidReason ?? project.invalid_reason ?? null;
}

export function projectSettings(project: ProjectConsoleProject): ProjectRuntimeSettings {
  return project.projectSettings ?? project.project_settings ?? project.settings ?? {};
}

export function projectAutoInitOnOpen(project: ProjectConsoleProject) {
  const settings = projectSettings(project);
  return settings.autoInitOnOpen ?? settings.auto_init_on_open ?? true;
}

export function projectScheduledScanEnabled(project: ProjectConsoleProject) {
  const settings = projectSettings(project);
  return settings.scheduledScanEnabled ?? settings.scheduled_scan_enabled ?? false;
}

export function projectRepoChangeTriggerEnabled(project: ProjectConsoleProject) {
  const settings = projectSettings(project);
  return settings.repoChangeTrigger ?? settings.repo_change_trigger ?? true;
}

export function loopRunId(loop: ProjectWorkflowSummary) {
  return loop?.runId ?? loop?.run_id ?? null;
}

export function loopDisplayState(loop: ProjectWorkflowSummary) {
  return loop?.userState ?? loop?.user_state ?? loop?.state ?? "idle";
}

export function isLoopActive(loop: ProjectWorkflowSummary) {
  const state = loop?.state;
  return state === "running" || state === "pending" || state === "queued";
}

export function shouldAutoStartProject(project: ProjectConsoleProject, startedProjectIds: ReadonlySet<number>) {
  const id = projectId(project);
  if (startedProjectIds.has(id)) return false;
  if (!projectPathValid(project)) return false;
  if (!projectAutoInitOnOpen(project) && !projectScheduledScanEnabled(project) && !projectRepoChangeTriggerEnabled(project)) return false;
  return !projectLatestLoop(project);
}
