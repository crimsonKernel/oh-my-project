const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

const root = path.resolve(__dirname, "../..");
const sourcePath = path.join(root, "ui/src/strategySelection.ts");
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

const { resolveSelectedStrategy, strategyIdentity } = moduleShim.exports;

function strategy(id, title, overrides = {}) {
  return {
    id,
    project_id: 1,
    title,
    summary: title,
    priority: id,
    status: "ready",
    ...overrides,
  };
}

const staleB = strategy(2, "stale B");
const refreshedA = strategy(1, "fresh A");
const refreshedB = strategy(2, "fresh B");

assert.equal(strategyIdentity({ id: 10, strategy_id: 20, strategyId: 30 }), 30);
assert.equal(strategyIdentity({ id: 10, strategy_id: 20 }), 20);
assert.equal(strategyIdentity({ id: 10 }), 10);

assert.deepEqual(resolveSelectedStrategy([refreshedA, refreshedB], null, 2), {
  selected: refreshedB,
  pendingStrategyId: null,
  matchedPending: true,
});

assert.deepEqual(resolveSelectedStrategy([refreshedA], staleB, 2), {
  selected: staleB,
  pendingStrategyId: 2,
  matchedPending: false,
});

assert.deepEqual(resolveSelectedStrategy([refreshedA], null, 2), {
  selected: null,
  pendingStrategyId: 2,
  matchedPending: false,
});

assert.deepEqual(resolveSelectedStrategy([refreshedA, refreshedB], staleB, null), {
  selected: refreshedB,
  pendingStrategyId: null,
  matchedPending: false,
});

assert.deepEqual(resolveSelectedStrategy([], staleB, 2), {
  selected: staleB,
  pendingStrategyId: 2,
  matchedPending: false,
});

console.log("strategy-selection regression checks passed");
