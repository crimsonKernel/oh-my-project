import type { StrategyArtifact } from "./ipc";

export function strategyIdentity(strategy: Pick<StrategyArtifact, "id" | "strategy_id" | "strategyId"> | null | undefined) {
  return strategy ? strategy.strategyId ?? strategy.strategy_id ?? strategy.id : null;
}

function findByStrategyIdentity(rows: StrategyArtifact[], strategyId: number | null) {
  if (strategyId == null) return null;
  return rows.find((row) => strategyIdentity(row) === strategyId) ?? null;
}

export function resolveSelectedStrategy(
  rows: StrategyArtifact[],
  current: StrategyArtifact | null,
  pendingStrategyId: number | null,
) {
  const normalizedPendingId = pendingStrategyId ?? null;
  const currentId = strategyIdentity(current);
  if (!rows.length) {
    return {
      selected: current,
      pendingStrategyId: normalizedPendingId,
      matchedPending: false,
    };
  }

  const intentId = normalizedPendingId ?? currentId;
  const intentMatch = findByStrategyIdentity(rows, intentId);
  if (intentMatch) {
    return {
      selected: intentMatch,
      pendingStrategyId: normalizedPendingId != null ? null : normalizedPendingId,
      matchedPending: normalizedPendingId != null,
    };
  }

  if (intentId != null && currentId === intentId) {
    return {
      selected: current,
      pendingStrategyId: normalizedPendingId ?? null,
      matchedPending: false,
    };
  }

  if (intentId != null) {
    return {
      selected: null,
      pendingStrategyId: normalizedPendingId,
      matchedPending: false,
    };
  }

  return {
    selected: rows[0] ?? null,
    pendingStrategyId: normalizedPendingId,
    matchedPending: false,
  };
}
