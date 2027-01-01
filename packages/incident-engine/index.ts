import { providerNames } from "../catalog-loader/index.ts";
import type { Incident, Resource, ZoneScope } from "../shared-types/index.ts";
export function activeAt(incidents: Incident[], tick: number) {
  return incidents.filter(
    (event) => tick >= event.start && tick < event.start + event.duration,
  );
}
export function isDown(node: Resource, events: Incident[]) {
  return events.some(
    (event) =>
      (event.type === "zone" &&
        node.provider === event.target.provider &&
        node.region === event.target.region &&
        node.zone === event.target.zone) ||
      (event.type === "region" && node.region === event.target) ||
      (event.type === "failure" && node.id === event.target),
  );
}
export function zoneLabel(scope: ZoneScope) {
  return `${providerNames[scope.provider]} · ${scope.region} · zone ${scope.zone}`;
}

export function explain(event: Incident) {
  switch (event.type) {
    case "zone":
      return `Zone ${event.target.zone} unavailable in ${providerNames[event.target.provider]} ${event.target.region}. Healthy routes in other zones can keep serving requests.`;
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
