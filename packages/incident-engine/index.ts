import type { Incident, Resource } from "../shared-types/index.ts";
export function activeAt(incidents: Incident[], tick: number) {
  return incidents.filter(
    (event) => tick >= event.start && tick < event.start + event.duration,
  );
}
export function isDown(node: Resource, events: Incident[]) {
  return events.some(
    (event) =>
      (event.type === "zone" && node.zone === event.target) ||
      (event.type === "region" && node.region === event.target) ||
      (event.type === "failure" && node.id === event.target),
  );
}
export function explain(event: Incident) {
  switch (event.type) {
    case "zone":
      return `Zone ${event.target} unavailable. Healthy routes in other zones can keep serving requests.`;
    case "region":
      return `Region ${event.target} unavailable. Regional redundancy can preserve service.`;
    case "failure":
      return "A resource stopped serving requests. Upstream routing can use healthy peers.";
    case "overload":
      return "A resource lost capacity. Caching or additional capacity can reduce saturation.";
    case "surge":
      return "A synthetic malicious traffic surge is consuming serving capacity. A WAF filters part of the surge.";
  }
}
