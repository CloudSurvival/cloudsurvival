export const providers = ["aws", "gcp", "azure"] as const;
export type Provider = (typeof providers)[number];
export const kinds = [
  "gateway",
  "compute",
  "database",
  "cache",
  "waf",
] as const;
export type SimulatedKind = (typeof kinds)[number];
export type Kind = SimulatedKind | "diagram";
export type Frame = "network" | "subnet";
export interface Resource {
  id: string;
  kind: Kind;
  provider: Provider;
  name: string;
  region: string;
  zone: string;
  x: number;
  y: number;
  size: number;
  replicas: number;
  autoscale: boolean;
  encrypted: boolean;
  public: boolean;
  backup: boolean;
  icon?: string;
  frame?: Frame;
  parent?: string;
}
export interface Architecture {
  version: 1;
  nodes: Resource[];
  edges: { source: string; target: string }[];
}
export type ZoneScope = Pick<Resource, "provider" | "region" | "zone">;
export type Incident =
  | { type: "zone"; target: ZoneScope; start: number; duration: number }
  | { type: "region"; target: string; start: number; duration: number }
  | {
      type: "failure" | "overload";
      target: string;
      start: number;
      duration: number;
    }
  | { type: "surge"; start: number; duration: number };
export interface Mission {
  id: string;
  title: string;
  description: string;
  duration: number;
  budget: number;
  traffic: number;
  profile: "growth" | "spike" | "steady";
  availability: number;
  latency: number;
  incidents: (
    | Incident
    | { type: "mission-zone"; target: string; start: number; duration: number }
  )[];
}
