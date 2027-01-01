import { expect, it } from "vitest";
import { createSimulation } from "../../packages/simulation-engine/index.ts";
import { missions } from "../../packages/scenario-loader/index.ts";
import { decodeArchitecture } from "../../packages/architecture-validator/index.ts";
import { scoreRun } from "../../packages/scoring-engine/index.ts";
import type {
  Architecture,
  Resource,
} from "../../packages/shared-types/index.ts";
function node(kind: Resource["kind"], id: string, zone = "a"): Resource {
  return {
    kind,
    id,
    zone,
    name: id,
    provider: "aws",
    region: "us-east-1",
    x: 0,
    y: 0,
    size: 1,
    replicas: 1,
    autoscale: false,
    backup: true,
    encrypted: true,
    public: kind === "gateway",
  };
}
const graph: Architecture = {
  version: 1,
  nodes: [
    node("gateway", "entry", "b"),
    node("compute", "app"),
    node("database", "db", "b"),
  ],
  edges: [
    { source: "entry", target: "app" },
    { source: "app", target: "db" },
  ],
};
it("replays a seeded run and requires a connected database", () => {
  const run = (g: Architecture) => {
    const engine = createSimulation(g, missions[0], 42);
    return Array.from({ length: 30 }, () => engine.next());
  };
  expect(run(graph)).toEqual(run(graph));
  expect(
    run({ ...graph, edges: graph.edges.slice(0, 1) }).every(
      (t) => t.success === 0,
    ),
  ).toBe(true);
  expect(
    createSimulation(graph, { ...missions[0], traffic: 150 }, 42).next().failed,
  ).toBeGreaterThan(0);
});
it("fails over to a healthy path in another zone", () => {
  const redundant = {
    ...graph,
    nodes: [...graph.nodes, node("compute", "peer", "b")],
    edges: [
      ...graph.edges,
      { source: "entry", target: "peer" },
      { source: "peer", target: "db" },
    ],
  };
  const run = (g: Architecture) => {
    const engine = createSimulation(g, missions[2], 42);
    return Array.from({ length: 30 }, () => engine.next());
  };
  expect(run(graph)[9].success).toBe(0);
  expect(run(redundant)[9].failed).toBe(0);
  expect(
    scoreRun(redundant, missions[2], run(redundant))!.score,
  ).toBeGreaterThan(scoreRun(graph, missions[2], run(graph))!.score);
});
it("rejects reverse edges and unknown resource operations", () => {
  expect(() =>
    decodeArchitecture({ ...graph, edges: [{ source: "db", target: "app" }] }),
  ).toThrow();
  expect(decodeArchitecture(graph)).toEqual(graph);
});
it("delays scale-out by three saturated ticks", () => {
  const g = {
    ...graph,
    nodes: graph.nodes.map((n) =>
      n.kind === "compute" ? { ...n, autoscale: true } : n,
    ),
  };
  const engine = createSimulation(g, { ...missions[0], traffic: 150 }, 1);
  expect(
    Array.from({ length: 4 }, () => engine.next().health.app.replicas),
  ).toEqual([1, 1, 1, 2]);
});
it("preserves simulation and scoring with a nested diagram", () => {
  const diagram = {
    ...graph,
    nodes: [
      ...graph.nodes.map((resource) =>
        resource.id === "app" ? { ...resource, parent: "subnet" } : resource,
      ),
      { ...node("diagram", "vpc"), frame: "network", icon: "network/vpc" },
      {
        ...node("diagram", "subnet"),
        frame: "subnet",
        icon: "network/private-subnet",
        parent: "vpc",
      },
      {
        ...node("diagram", "logs"),
        icon: "management/cloudwatch",
        parent: "subnet",
      },
    ],
  };
  const decoded = decodeArchitecture(JSON.parse(JSON.stringify(diagram)));
  expect(decoded).toEqual(diagram);
  const base = createSimulation(graph, missions[0], 42).next();
  const layered = createSimulation(decoded, missions[0], 42).next();
  expect(layered).toEqual(base);
  expect(scoreRun(decoded, missions[0], [layered])).toEqual(
    scoreRun(graph, missions[0], [base]),
  );
  expect(() =>
    decodeArchitecture({
      ...diagram,
      nodes: diagram.nodes.map((resource) =>
        resource.id === "vpc" ? { ...resource, parent: "subnet" } : resource,
      ),
    }),
  ).toThrow("Invalid network layer membership");
});
