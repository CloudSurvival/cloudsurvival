import { hasIcon, networkIcons } from "../catalog-loader/index.ts";
import {
  kinds,
  providers,
  type Architecture,
  type Kind,
  type Resource,
} from "../shared-types/index.ts";
const outgoing: Record<Kind, Kind[]> = {
  waf: ["gateway", "compute"],
  gateway: ["compute"],
  compute: ["cache", "database"],
  cache: ["database"],
  database: [],
  diagram: [],
};
export function canConnect(
  graph: Architecture,
  source: string,
  target: string,
) {
  const from = graph.nodes.find((node) => node.id === source);
  const to = graph.nodes.find((node) => node.id === target);
  return (
    !!from &&
    !!to &&
    outgoing[from.kind].includes(to.kind) &&
    !graph.edges.some(
      (edge) => edge.source === source && edge.target === target,
    )
  );
}
export function decodeArchitecture(value: unknown): Architecture {
  if (!value || typeof value !== "object")
    throw new Error("Expected an architecture object.");
  const graph = value as Architecture;
  if (
    graph.version !== 1 ||
    !Array.isArray(graph.nodes) ||
    !Array.isArray(graph.edges) ||
    graph.nodes.length > 80 ||
    graph.edges.length > 400
  )
    throw new Error("Unsupported architecture format or size.");
  const ids = new Set<string>();
  for (const node of graph.nodes as Resource[]) {
    if (
      !node ||
      (node.kind !== "diagram" && !kinds.some((kind) => kind === node.kind)) ||
      !providers.includes(node.provider) ||
      ![node.id, node.name, node.zone, node.region].every(
        (text) =>
          typeof text === "string" && text.length > 0 && text.length <= 100,
      ) ||
      ids.has(node.id) ||
      ![node.x, node.y].every(
        (n) => Number.isFinite(n) && Math.abs(n) <= 10000,
      ) ||
      ![node.size, node.replicas].every(
        (n) => Number.isInteger(n) && n >= 1 && n <= 8,
      ) ||
      ![node.autoscale, node.encrypted, node.public, node.backup].every(
        (flag) => typeof flag === "boolean",
      )
    )
      throw new Error("Invalid resource configuration.");
    if (
      (node.kind === "diagram"
        ? typeof node.icon !== "string" || !hasIcon(node.provider, node.icon)
        : node.icon !== undefined || node.frame !== undefined) ||
      (node.frame !== undefined &&
        ((node.frame !== "network" && node.frame !== "subnet") ||
          networkIcons[node.provider][node.frame] !== node.icon))
    )
      throw new Error("Invalid diagram icon or network layer.");
    ids.add(node.id);
  }
  for (const node of graph.nodes) {
    if (node.parent === undefined) continue;
    const parent = graph.nodes.find(({ id }) => id === node.parent);
    if (!parent || !canContain(parent, node))
      throw new Error("Invalid network layer membership.");
  }
  const validated: Architecture = { version: 1, nodes: graph.nodes, edges: [] };
  for (const edge of graph.edges) {
    if (!edge || !canConnect(validated, edge.source, edge.target))
      throw new Error("Invalid or duplicate connection.");
    validated.edges.push({ source: edge.source, target: edge.target });
  }
  return validated;
}

export function canContain(parent: Resource, child: Resource) {
  return (
    parent.provider === child.provider &&
    ((parent.frame === "network" && child.frame !== "network") ||
      (parent.frame === "subnet" && child.frame === undefined))
  );
}
