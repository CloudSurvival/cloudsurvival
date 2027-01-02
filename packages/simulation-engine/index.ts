import { catalog } from "../catalog-loader/index.ts";
import { activeAt, isDown } from "../incident-engine/index.ts";
import type { Architecture, Incident, Mission } from "../shared-types/index.ts";

export const crossCloudHopLatency = 38;
export const crossCloudHopCost = 0.015;

export interface Tick {
  tick: number;
  requests: number;
  success: number;
  failed: number;
  p95: number;
  cost: number;
  blocked: number;
  egress: number;
  active: Incident[];
  health: Record<
    string,
    { down: boolean; utilization: number; replicas: number }
  >;
  flows: Record<string, number>;
}
export function createSimulation(
  graph: Architecture,
  mission: Mission,
  seed: number,
) {
  const services = graph.nodes.flatMap((node) =>
    node.kind === "diagram" ? [] : [{ ...node, kind: node.kind }],
  );
  let tick = 0;
  let rng = seed >>> 0;
  const random = () => {
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
    return rng / 4294967296;
  };
  const nodes = new Map(services.map((node) => [node.id, node]));
  const targets = new Map(services.map((node) => [node.id, [] as string[]]));
  const ingress = services.filter(
    (node) =>
      node.public &&
      ["waf", "gateway", "compute"].includes(node.kind) &&
      !graph.edges.some((edge) => edge.target === node.id),
  );
  const anchor = ingress[0] ?? services[0];
  const scheduled = mission.incidents.flatMap((event): Incident[] => {
    if (event.type !== "mission-zone") return [event];
    if (!anchor) return [];
    return [
      {
        type: "zone",
        target: {
          provider: anchor.provider,
          region: anchor.region,
          zone: event.target,
        },
        start: event.start,
        duration: event.duration,
      },
    ];
  });
  const scaling = new Map(
    services.map((node) => [
      node.id,
      { replicas: node.replicas, hot: 0, cold: 0 },
    ]),
  );
  for (const edge of graph.edges)
    if (nodes.has(edge.target)) targets.get(edge.source)?.push(edge.target);

  return {
    next(extra: Incident[] = []): Tick {
      const active = activeAt([...scheduled, ...extra], tick);
      const factor =
        mission.profile === "growth"
          ? 1 + (tick / mission.duration) * 1.4
          : mission.profile === "spike" && tick >= 9 && tick < 24
            ? 3.6
            : 1;
      const requests = Math.round(
        mission.traffic * factor * (0.9 + random() * 0.2),
      );
      const hostile = active.some((event) => event.type === "surge")
        ? requests * 2
        : 0;
      const usage = new Map<string, number>();
      const capacities = new Map(
        services.map((node) => {
          const derating = active.some(
            (event) => event.type === "overload" && event.target === node.id,
          )
            ? 0.35
            : 1;
          return [
            node.id,
            Math.floor(
              catalog[node.kind].capacity *
                node.size *
                scaling.get(node.id)!.replicas *
                derating,
            ),
          ];
        }),
      );
      const down = new Set(
        services.filter((node) => isDown(node, active)).map((node) => node.id),
      );
      const latencies: number[] = [];
      const flows: Record<string, number> = Object.create(null);
      let egress = 0;
      let blocked = 0;
      const route = (id: string, malicious: boolean): number | undefined => {
        const resource = nodes.get(id);
        if (!resource || down.has(id)) return;
        if (resource.kind === "waf" && malicious && random() < 0.75) {
          blocked++;
          return;
        }
        const used = usage.get(id) ?? 0;
        const capacity = capacities.get(id)!;
        if (used >= capacity) return;
        usage.set(id, used + 1);
        const base = catalog[resource.kind].latency;
        const latency = base * (1 + 1.6 * (used / capacity) ** 3);
        if (
          resource.kind === "database" ||
          (resource.kind === "cache" && !malicious && random() < 0.68)
        )
          return latency;
        const children = (targets.get(id) ?? []).filter(
          (child) => !down.has(child),
        );
        const offset = Math.floor(random() * children.length);
        for (let index = 0; index < children.length; index++) {
          const child = children[(index + offset) % children.length];
          const crossCloud = resource.provider !== nodes.get(child)!.provider;
          const key = JSON.stringify([id, child]);
          flows[key] = (flows[key] ?? 0) + 1;
          if (crossCloud) egress++;
          const downstream = route(child, malicious);
          if (downstream !== undefined)
            return (
              latency + downstream + (crossCloud ? crossCloudHopLatency : 0)
            );
        }
      };
      const availableIngress = ingress.filter((node) => !down.has(node.id));
      for (let request = 0; request < requests + hostile; request++) {
        const malicious =
          Math.floor(((request + 1) * hostile) / (requests + hostile)) >
          Math.floor((request * hostile) / (requests + hostile));
        const entry = availableIngress[request % availableIngress.length];
        const latency = entry && route(entry.id, malicious);
        if (!malicious && latency !== undefined) latencies.push(latency);
      }
      latencies.sort((a, b) => a - b);
      let cost = egress * crossCloudHopCost;
      const health: Tick["health"] = Object.create(null);
      for (const node of services) {
        const scale = scaling.get(node.id)!;
        const utilization =
          (usage.get(node.id) ?? 0) / capacities.get(node.id)!;
        cost +=
          catalog[node.kind].cost * node.size * scale.replicas +
          (node.backup ? 3 : 0);
        health[node.id] = {
          down: down.has(node.id),
          utilization,
          replicas: scale.replicas,
        };
        if (node.autoscale && !down.has(node.id)) {
          scale.hot = utilization >= 0.8 ? scale.hot + 1 : 0;
          scale.cold = utilization <= 0.25 ? scale.cold + 1 : 0;
          if (scale.hot >= 3 && scale.replicas < 8) {
            scale.replicas++;
            scale.hot = 0;
          }
          if (scale.cold >= 5 && scale.replicas > node.replicas) {
            scale.replicas--;
            scale.cold = 0;
          }
        }
      }
      return {
        tick: tick++,
        requests,
        success: latencies.length,
        failed: requests - latencies.length,
        p95: Math.round(latencies[Math.ceil(latencies.length * 0.95) - 1] ?? 0),
        cost,
        blocked,
        egress,
        active,
        health,
        flows,
      };
    },
  };
}
