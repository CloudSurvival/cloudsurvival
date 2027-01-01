import { decodeArchitecture } from "../architecture-validator/index.ts";
import type { Architecture } from "../shared-types/index.ts";
const key = "cloudsurvival.architecture.v1";
const historyKey = "cloudsurvival.history.v1";
export function loadArchitecture(storage: Storage): {
  graph?: Architecture;
  recovery?: string;
} {
  try {
    const saved = storage.getItem(key);
    if (saved === null) return {};
    try {
      return { graph: decodeArchitecture(JSON.parse(saved)) };
    } catch {
      return { recovery: saved };
    }
  } catch {
    return {};
  }
}
export function saveArchitecture(storage: Storage, graph: Architecture) {
  decodeArchitecture(graph);
  storage.setItem(key, JSON.stringify(graph));
}
export interface Result {
  mission: string;
  score: number;
  seed: number;
  ticks: number;
  catalog: string;
  scenarios: string;
}
export function loadHistory(storage: Storage): Result[] {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(historyKey) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter(
          (result) =>
            result &&
            typeof result.mission === "string" &&
            Number.isFinite(result.score),
        )
      : [];
  } catch {
    return [];
  }
}
export function saveResult(storage: Storage, result: Result) {
  const history = [result, ...loadHistory(storage)].slice(0, 20);
  storage.setItem(historyKey, JSON.stringify(history));
  return history;
}
