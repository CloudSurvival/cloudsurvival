import type { Kind, Provider } from "../shared-types/index.ts";
export const catalogVersion = "bootstrap-1";
export const providerNames = {
  aws: "AWS",
  gcp: "Google Cloud",
  azure: "Microsoft Azure",
};
export const regions = {
  aws: "us-east-1",
  gcp: "us-central1",
  azure: "eastus",
};
export const catalog: Record<
  Kind,
  {
    category: string;
    capacity: number;
    latency: number;
    cost: number;
    names: Record<Provider, string>;
  }
> = {
  gateway: {
    category: "Load balancing",
    capacity: 450,
    latency: 4,
    cost: 12,
    names: {
      aws: "Application Load Balancer",
      gcp: "Cloud Load Balancing",
      azure: "Application Gateway",
    },
  },
  compute: {
    category: "Compute",
    capacity: 85,
    latency: 15,
    cost: 18,
    names: { aws: "EC2", gcp: "Compute Engine", azure: "Azure VM" },
  },
  database: {
    category: "Databases",
    capacity: 65,
    latency: 24,
    cost: 27,
    names: { aws: "RDS", gcp: "Cloud SQL", azure: "Azure SQL" },
  },
  cache: {
    category: "Caching",
    capacity: 170,
    latency: 5,
    cost: 10,
    names: {
      aws: "ElastiCache",
      gcp: "Memorystore",
      azure: "Azure Managed Redis",
    },
  },
  waf: {
    category: "Security",
    capacity: 500,
    latency: 3,
    cost: 9,
    names: { aws: "AWS WAF", gcp: "Cloud Armor", azure: "Azure WAF" },
  },
};
