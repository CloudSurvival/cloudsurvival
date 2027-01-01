import cloudIcons from "./cloud-icons.json";
import type { Frame, SimulatedKind, Provider } from "../shared-types/index.ts";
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
  SimulatedKind,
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

export const networkIcons = {
  aws: { network: "network/vpc", subnet: "network/private-subnet" },
  gcp: { network: "network/virtual-private-cloud", subnet: "network/network" },
  azure: { network: "network/virtual-networks", subnet: "network/subnets" },
};
export const frameNames = {
  aws: { network: "VPC", subnet: "Subnet" },
  gcp: { network: "VPC network", subnet: "Subnet" },
  azure: { network: "Virtual network (VNet)", subnet: "Subnet" },
};

export function hasIcon(provider: Provider, icon: string) {
  return cloudIcons[provider].includes(icon);
}

export interface CatalogEntry {
  name: string;
  category: string;
  kind: SimulatedKind | "diagram";
  icon?: string;
  frame?: Frame;
}

export const diagramCatalog = Object.fromEntries(
  Object.entries(cloudIcons).map(([key, icons]) => {
    const provider = key as Provider;
    const frames = (["network", "subnet"] as const).map(
      (frame): CatalogEntry => ({
        name: frameNames[provider][frame],
        category: "Network layers",
        kind: "diagram",
        icon: networkIcons[provider][frame],
        frame,
      }),
    );
    return [
      key,
      [
        ...frames,
        ...icons.map((icon): CatalogEntry => {
          const [category, name] = icon.split("/");
          return {
            name: name
              .replaceAll("-", " ")
              .replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
              .slice(0, 100),
            category: category
              .replaceAll("-", " ")
              .replace(/^./, (letter) => letter.toUpperCase()),
            kind: "diagram",
            icon,
          };
        }),
      ],
    ];
  }),
) as Record<Provider, CatalogEntry[]>;

export const resourceAliases: Record<
  Provider,
  Partial<Record<SimulatedKind, string>>
> = {
  aws: {
    compute: "elastic compute cloud ec2",
    gateway: "alb elb lb",
    database: "relational database service",
  },
  gcp: { compute: "gce vm", gateway: "lb", database: "sql database" },
  azure: {
    compute: "virtual machine vm",
    gateway: "app gateway lb",
    database: "sql database",
  },
};
