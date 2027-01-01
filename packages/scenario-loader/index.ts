import type { Mission } from "../shared-types/index.ts";
export const scenarioVersion = "bootstrap-1";
export const missions: Mission[] = [
  {
    id: "startup",
    title: "Launch Your Startup",
    description:
      "Connect a web tier to a database and handle rising traffic on a small budget.",
    duration: 30,
    budget: 85,
    traffic: 25,
    profile: "growth",
    availability: 0.98,
    latency: 110,
    incidents: [],
  },
  {
    id: "black-friday",
    title: "Black Friday Survival",
    description:
      "Scale ahead of a sale and use caching to relieve pressure on your database.",
    duration: 36,
    budget: 200,
    traffic: 48,
    profile: "spike",
    availability: 0.97,
    latency: 115,
    incidents: [],
  },
  {
    id: "zone-outage",
    title: "Survive the Outage",
    description:
      "Keep serving requests when zone a fails in your first ingress region. Put redundant compute and data paths in zone b.",
    duration: 30,
    budget: 180,
    traffic: 50,
    profile: "steady",
    availability: 0.99,
    latency: 115,
    incidents: [{ type: "mission-zone", target: "a", start: 9, duration: 9 }],
  },
];
export const sandbox: Mission = {
  id: "sandbox",
  title: "Sandbox",
  description: "Experiment with architecture and manually trigger incidents.",
  duration: 300,
  budget: 250,
  traffic: 50,
  profile: "steady",
  availability: 0.95,
  latency: 140,
  incidents: [],
};
