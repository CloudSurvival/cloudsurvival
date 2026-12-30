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

## Verify and deploy

```sh
npm run format
npm run typecheck
npm test
npm run build
```

The build writes to apps/web/dist and uses the /cloudsurvival/ Pages prefix. Select GitHub Actions as the Pages source before publishing from main. See [implementation status](IMPLEMENTATION_STATUS.md) for coverage and limitations.
