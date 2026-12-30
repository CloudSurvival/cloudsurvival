# ADR 0001 — Local deterministic game

Use pure TypeScript for the engine, React for the UI and Vite for deployable static assets. A request makes short synchronous traversals through a typed, acyclic resource graph. Budgets and service parameters are virtual. At most 80 resources are accepted in the editor. Offload larger workloads to workers when measured browser cost justifies it.

Use npm on this branch because pnpm and React Flow could not be installed in the restricted environment. The canvas currently uses positioned DOM controls and SVG edges. The versioned bootstrap data is bundled at build time. Move it to validated, pinned catalog and scenario sources when those repositories become available.

Authentication and global rankings require a backend. Local scores are informational. A future ranked service must replay bounded, versioned inputs and calculate the result server-side.
