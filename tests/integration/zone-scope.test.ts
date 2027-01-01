import { expect, it } from "vitest";
import { isDown } from "../../packages/incident-engine/index.ts";
import type { Incident, Resource } from "../../packages/shared-types/index.ts";

it("matches an outage to the exact provider, region and zone", () => {
  const resource: Resource = {
    id: "vm",
    kind: "compute",
    name: "VM",
    provider: "aws",
    region: "us-east-1",
    zone: "a",
    x: 0,
    y: 0,
    size: 1,
    replicas: 1,
    autoscale: false,
    encrypted: true,
    public: false,
    backup: false,
  };
  const events: Incident[] = [
    {
      type: "zone",
      target: { provider: "aws", region: "us-east-1", zone: "a" },
      start: 0,
      duration: 6,
    },
  ];
  expect(isDown(resource, events)).toBe(true);
  expect(isDown({ ...resource, provider: "gcp" }, events)).toBe(false);
  expect(isDown({ ...resource, region: "us-west-2" }, events)).toBe(false);
  expect(isDown({ ...resource, zone: "b" }, events)).toBe(false);
});
