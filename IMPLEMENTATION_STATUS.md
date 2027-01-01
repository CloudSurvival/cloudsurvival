# Implementation status

| Phase                | State        | Evidence                                                                                                             |
| -------------------- | ------------ | -------------------------------------------------------------------------------------------------------------------- |
| Bootstrap            | Partial      | Core feature branch, npm workspace configuration and lockfile                                                        |
| Website              | Live         | Static landing page deployed at https://cloudsurvival.github.io/                                                     |
| Game foundation      | Local        | Three providers, architecture editing with keyboard deletion, local saves and export                                 |
| Simulation           | Local        | Seeded requests, capacity, cache, scale-out delays, routing, latency and cost                                        |
| Survival             | Local        | Three selectable missions, outage events, scoring and local history                                                  |
| Browser validation   | Implemented  | Playwright exercises the built Pages route, architecture round trips and outage play                                 |
| Console appearance   | Implemented  | Persistent light and dark themes                                                                                     |
| Resource catalog     | Implemented  | 1,544 bundled AWS, Google Cloud and Azure icons, provider and category filters, and nested network and subnet frames |
| Mission completion   | Implemented  | Full-length missions record scores; early stops preserve telemetry for review                                        |
| Multi-cloud          | Experimental | Sandbox combinations with fixed cross-provider latency and egress                                                    |
| Community and deploy | Partial      | Core checks and Pages workflow; remote repository bootstrap and deployment pending                                   |
| Backend              | Planned      | Guest workflow only                                                                                                  |

Catalog and missions are bootstrap fixtures until their repositories can publish versioned definitions. The core GitHub workflow runs browser checks on pull requests and deploys the game to https://cloudsurvival.github.io/cloudsurvival/ from main. Queues, richer incidents, replay recording, worker integration and backend services remain planned.

The catalog reflects the pinned icon collection. The 15 simulation services have gameplay behavior. The broader catalog and network frames are diagram shapes. Network membership is saved locally and included in architecture exports.
