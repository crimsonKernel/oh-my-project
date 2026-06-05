const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "../..");
const sourcePath = path.join(root, "ui/src/projectWorkflow.ts");
const source = fs.readFileSync(sourcePath, "utf8");
const transpiled = ts.transpileModule(source, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.CommonJS,
    esModuleInterop: true,
  },
  fileName: sourcePath,
}).outputText;

const moduleShim = { exports: {} };
new Function("exports", "require", "module", "__filename", "__dirname", transpiled)(
  moduleShim.exports,
  require,
  moduleShim,
  sourcePath,
  path.dirname(sourcePath),
);

const {
  projectId,
  projectRootPath,
  projectLatestLoop,
  loopRunId,
  loopDisplayState,
  isLoopActive,
  shouldAutoStartProject,
} = moduleShim.exports;

const idleProject = { id: 1, name: "A", root_path: "C:/A" };
const runningProject = { id: 2, name: "B", rootPath: "C:/B", latestLoop: { runId: 20, state: "running", userState: "reading" } };
const blockedProject = { id: 3, name: "C", root_path: "C:/C", latest_loop: { run_id: 30, state: "blocked" } };

assert.equal(projectId({ id: 1, projectId: 99, name: "X" }), 99);
assert.equal(projectRootPath(idleProject), "C:/A");
assert.equal(projectRootPath(runningProject), "C:/B");
assert.equal(projectLatestLoop(runningProject).runId, 20);
assert.equal(projectLatestLoop(blockedProject).run_id, 30);

assert.equal(loopRunId({ run_id: 7, state: "running" }), 7);
assert.equal(loopRunId({ runId: 8, state: "running" }), 8);
assert.equal(loopDisplayState({ runId: 8, state: "running", userState: "thinking" }), "thinking");
assert.equal(loopDisplayState(null), "idle");
assert.equal(isLoopActive({ runId: 8, state: "running" }), true);
assert.equal(isLoopActive({ runId: 8, state: "success" }), false);
assert.equal(isLoopActive(null), false);

assert.equal(shouldAutoStartProject(idleProject, new Set()), true);
assert.equal(shouldAutoStartProject(idleProject, new Set([1])), false);
assert.equal(shouldAutoStartProject(runningProject, new Set()), false);
assert.equal(shouldAutoStartProject(blockedProject, new Set()), false);

const pickerSource = fs.readFileSync(path.join(root, "ui/src/components/StrategyPickerWindow.tsx"), "utf8");
assert.match(pickerSource, /runId\?: number \| null/);
assert.match(pickerSource, /runId: parsed\.runId \?\? null/);
assert.match(pickerSource, /runId: payload\.runId \?\? null/);
assert.match(pickerSource, /nextContext\.runId \? null : await autoInitProject/);

const appSource = fs.readFileSync(path.join(root, "ui/src/App.tsx"), "utf8");
assert.match(appSource, /type ProjectSelectedPayload = \{ projectId: number; path: string; strategyId\?: number \| null; runId\?: number \| null \}/);
assert.match(appSource, /const restoredRunId = runId \?\? null/);
assert.match(appSource, /const restoredStatus = await loopStatus\(restoredRunId\)/);
assert.match(appSource, /await refreshStrategies\(nextProjectId, restoredRunId\)/);
assert.match(appSource, /await handleAutoInit\(nextProjectId, path\)/);
assert.match(appSource, /compiledTask=\{compiledTask\?\.task \?\? null\}/);
assert.match(appSource, /setCompiledTask\(\{ task, improvementId \}\); setPage\("compiler"\);/);
assert.match(appSource, /shell\.recommendationInbox/);
assert.match(appSource, /shell\.promptBrief/);
assert.doesNotMatch(appSource, /<button className=\{`side-nav-item \$\{page === "desire"/);
assert.doesNotMatch(appSource, /<button className=\{`side-nav-item \$\{page === "pain"/);
assert.doesNotMatch(appSource, /<button className=\{`side-nav-item \$\{page === "evidence"/);
assert.doesNotMatch(appSource, /<button className=\{`side-nav-item \$\{page === "actions"/);

const compilerSource = fs.readFileSync(path.join(root, "ui/src/components/StrategyCompilerPage.tsx"), "utf8");
assert.match(compilerSource, /currentPain\?: Pain \| null/);
assert.match(compilerSource, /compiledTask\?: CompiledTask \| null/);
assert.match(compilerSource, /最大问题 \+ 可复制 Prompt/);
assert.match(compilerSource, /最大问题/);
assert.match(compilerSource, /可复制 Prompt/);
assert.match(compilerSource, /navigator\.clipboard\.writeText\(brief\)/);

const cssSource = fs.readFileSync(path.join(root, "ui/src/index.css"), "utf8");
assert.match(cssSource, /Onboarding clarity override/);
assert.match(cssSource, /\.strategy-home \.strategy-main-card \.empty-guidance-grid span/);
assert.match(cssSource, /-webkit-line-clamp: 2 !important/);

console.log("project-console regression checks passed");
