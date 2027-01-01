import { providerNames } from "../../../packages/catalog-loader/index.ts";
import { explain } from "../../../packages/incident-engine/index.ts";
import {
  crossCloudHopCost,
  crossCloudHopLatency,
  type Tick,
} from "../../../packages/simulation-engine/index.ts";
import type { Architecture } from "../../../packages/shared-types/index.ts";

export function RunSummary({
  graph,
  ticks,
  availability,
}: {
  graph: Architecture;
  ticks: Tick[];
  availability: number;
}) {
  const nodes = new Map(graph.nodes.map((node) => [node.id, node]));
  const routes = graph.edges.flatMap(({ source, target }) => {
    const from = nodes.get(source);
    const to = nodes.get(target);
    if (!from || !to || from.provider === to.provider) return [];
    const key = JSON.stringify([source, target]);
    return [
      {
        key,
        from,
        to,
        attempts: ticks.reduce((sum, tick) => sum + (tick.flows[key] ?? 0), 0),
      },
    ];
  });
  const windows: { label: string; from: number; through: number }[] = [];
  const latestWindow = new Map<string, (typeof windows)[number]>();
  let peakFailed = ticks[0];
  let saturation: { id: string; tick: number; utilization: number } | undefined;
  let failed = 0;
  let hops = 0;
  let cost = 0;
  for (const tick of ticks) {
    failed += tick.failed;
    hops += tick.egress;
    cost += tick.cost;
    if (tick.failed > peakFailed.failed) peakFailed = tick;
    for (const [id, health] of Object.entries(tick.health)) {
      if (!saturation || health.utilization > saturation.utilization)
        saturation = { id, tick: tick.tick, utilization: health.utilization };
    }
    for (const event of tick.active) {
      const key = JSON.stringify(event);
      const current = latestWindow.get(key);
      if (current) current.through = tick.tick + 1;
      else {
        const window = {
          label: explain(event),
          from: tick.tick + 1,
          through: tick.tick + 1,
        };
        latestWindow.set(key, window);
        windows.push(window);
      }
    }
  }

  return (
    <details open className="run-summary">
      <summary>Run summary</summary>
      <dl>
        <dt>Availability</dt>
        <dd>{(availability * 100).toFixed(1)}%</dd>
        <dt>Failed requests</dt>
        <dd>
          {failed.toLocaleString()} total · {peakFailed.failed} peak
          {peakFailed.failed > 0 && ` at tick ${peakFailed.tick + 1}`}
        </dd>
        <dt>Peak resource utilization</dt>
        <dd>
          {saturation && saturation.utilization > 0
            ? `${nodes.get(saturation.id)?.name ?? saturation.id} · ${Math.round(saturation.utilization * 100)}% at tick ${saturation.tick + 1}`
            : "No resources used"}
        </dd>
        <dt>Average virtual cost</dt>
        <dd>{(cost / ticks.length).toFixed(1)} credits per tick</dd>
        {routes.length > 0 && (
          <>
            <dt>Cross-cloud attempts</dt>
            <dd>
              {hops.toLocaleString()} · {(hops * crossCloudHopCost).toFixed(2)}{" "}
              total egress credits
            </dd>
          </>
        )}
      </dl>
      {routes.length > 0 && (
        <details>
          <summary>Cross-cloud routes</summary>
          <p>
            Each cross-cloud hop adds {crossCloudHopLatency} ms to successful
            routes and costs {crossCloudHopCost} virtual credits per attempt.
          </p>
          <ul>
            {routes.map(({ key, from, to, attempts }) => (
              <li key={key}>
                {from.name} ({providerNames[from.provider]}) → {to.name} (
                {providerNames[to.provider]}) · {attempts.toLocaleString()}{" "}
                attempts · {(attempts * crossCloudHopCost).toFixed(2)} credits
              </li>
            ))}
          </ul>
        </details>
      )}
      {windows.length > 0 && (
        <details>
          <summary>Incident timeline</summary>
          <ul>
            {windows.map(({ label, from, through }, index) => (
              <li key={index}>
                {from === through ? `Tick ${from}` : `Ticks ${from}–${through}`}{" "}
                · {label}
              </li>
            ))}
          </ul>
        </details>
      )}
    </details>
  );
}
