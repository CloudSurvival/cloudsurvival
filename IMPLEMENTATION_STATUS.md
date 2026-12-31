# Implementation status

| Phase                | State        | Evidence                                                                             |
| -------------------- | ------------ | ------------------------------------------------------------------------------------ |
| Bootstrap            | Partial      | Core feature branch, npm workspace configuration and lockfile                        |
| Website              | Live         | Static landing page deployed at https://cloudsurvival.github.io/                     |
| Game foundation      | Local        | React workspace, three providers, architecture editing, local saves and JSON export  |
| Simulation           | Local        | Seeded requests, capacity, cache, scale-out delays, routing, latency and cost        |
| Survival             | Local        | Three selectable missions, outage events, scoring and local history                  |
| Browser validation   | Implemented  | Playwright exercises the built Pages route, architecture round trips and outage play |
| Console appearance   | Implemented  | Persistent light and dark themes and icons for all 15 catalog entries                |
| Mission completion   | Implemented  | Full-length missions record scores; early stops preserve telemetry for review        |
| Multi-cloud          | Experimental | Sandbox combinations with fixed cross-provider latency and egress                    |
| Community and deploy | Partial      | Core checks and Pages workflow; remote repository bootstrap and deployment pending   |
| Backend              | Planned      | Guest workflow only                                                                  |

Catalog and missions are bootstrap fixtures until their repositories can publish versioned definitions. The core GitHub workflow runs browser checks on pull requests and deploys the game to https://cloudsurvival.github.io/cloudsurvival/ from main. Queues, richer incidents, replay recording, worker integration and backend services remain planned.
