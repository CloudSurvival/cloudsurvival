# CloudSurvival

Build. Scale. Defend. Survive.

CloudSurvival is an independent open-source educational cloud architecture game.

## Run locally

Install Node.js 24 on Windows, Linux or macOS.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. Pick a mission and provider, load a starter architecture or add resources from the catalog, and connect them using the inspector. Start the run, observe the telemetry, and reset to revise the design. For the outage mission, put redundant routes in zone b before starting. Use Sandbox to mix providers.

Architectures and mission history are stored in this browser. Export architecture JSON before clearing browser storage. Costs, capacities and security outcomes are teaching models.

Select a resource and press **Delete** while focused in the architecture editor to remove it and its connections. **Undo** restores both.

Play through the final tick to record a mission score. **Stop run** keeps the current telemetry available until you reset. Early stops saved by older builds are marked in local history.

Use **Appearance** in the console header to switch between Light and Dark. The browser remembers your choice. The resource catalog and architecture canvas show provider icons for compute, databases, caches, load balancers, and WAFs. See [icon attribution](apps/web/public/third-party-icons.txt).

## Verify and deploy

```sh
npm run format
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The build writes to apps/web/dist and uses the /cloudsurvival/ Pages prefix. The browser tests serve that build and cover architecture import and export, outage telemetry, and local persistence. Select GitHub Actions as the Pages source before publishing from main. See [implementation status](IMPLEMENTATION_STATUS.md) for coverage and limitations.

## Resource catalog and network layers

Choose an **Environment**, then use **Catalog cloud**, **Category**, or **Search resources** to browse AWS, Google Cloud, and Azure. Select **Network layers** to add a VPC, virtual network, or subnet. With a network or subnet selected, add resources from the same cloud to place them inside it. Use **Network layer** in the inspector to move an existing resource into a frame. Move the frame by dragging its title card. Deleting a frame preserves its contents.

Use **Simulation services** for resources that participate in mission traffic, cost, and scoring. The bundled service icons and network frames support architecture diagrams. The palette covers the pinned icon collection, whose coverage varies by provider.

In **Sandbox**, connect a WAF in front of a load balancer or compute service, start a run, then select **Trigger synthetic traffic surge**. Observe **Filtered**, served requests and failed requests during the six-tick surge. The database security score measures database privacy and encryption.
