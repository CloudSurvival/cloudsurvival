import type { Architecture, Mission } from "../shared-types/index.ts";
import type { Tick } from "../simulation-engine/index.ts";
const weights = {
  reliability: 0.3,
  security: 0.25,
  performance: 0.2,
  cost: 0.15,
  operations: 0.1,
};
export function scoreRun(graph: Architecture, mission: Mission, ticks: Tick[]) {
  if (!ticks.length) return;
  const total = ticks.reduce((sum, tick) => sum + tick.requests, 0);
  const served = ticks.reduce((sum, tick) => sum + tick.success, 0);
  const availability = served / Math.max(total, 1);
  const cost = ticks.reduce((sum, tick) => sum + tick.cost, 0) / ticks.length;
  const services = graph.nodes.filter((node) => node.kind !== "diagram");
  const data = services.filter((node) => node.kind === "database");
  const secured = data.filter((node) => node.encrypted && !node.public).length;
  const backedUp = data.filter((node) => node.backup).length;
  const used = services.filter((node) =>
    ticks.some((tick) => (tick.health[node.id]?.utilization ?? 0) > 0),
  ).length;
  const timely = ticks.reduce(
    (sum, tick) => sum + (tick.p95 <= mission.latency ? tick.success : 0),
    0,
  );
  const breakdown = {
    reliability: Math.min(1, availability / mission.availability),
    security: data.length ? secured / data.length : 0,
    performance: timely / Math.max(total, 1),
    cost: availability * Math.min(1, mission.budget / Math.max(cost, 1)),
    operations:
      (availability *
        (used / Math.max(services.length, 1) +
          backedUp / Math.max(data.length, 1))) /
      2,
  };
  const score = Math.round(
    10000 *
      Object.entries(weights).reduce(
        (sum, [key, weight]) =>
          sum + weight * breakdown[key as keyof typeof weights],
        0,
      ),
  );
  const feedback = [
    availability < mission.availability
      ? "Availability missed the target. Check disconnected routes, bottlenecks and single-zone dependencies."
      : "Availability met the mission target.",
    cost > mission.budget
      ? "Average virtual cost exceeded budget. Right-size resources and remove unused capacity."
      : "Average virtual cost stayed within budget.",
    secured < data.length
      ? "Keep data stores private and enable encryption."
      : "",
    backedUp < data.length
      ? "Enable backups on the data tier to improve operational readiness."
      : "",
    timely < served
      ? "Some intervals exceeded the P95 target. Review utilization and cross-cloud paths."
      : "",
  ].filter(Boolean);
  return { score, breakdown, feedback, availability, cost };
}
