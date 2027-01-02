import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  catalog,
  catalogVersion,
  providerNames,
  regions,
  type CatalogEntry,
} from "../../../packages/catalog-loader/index.ts";
import {
  missions,
  sandbox,
  scenarioVersion,
} from "../../../packages/scenario-loader/index.ts";
import {
  createSimulation,
  type Tick,
} from "../../../packages/simulation-engine/index.ts";
import {
  canConnect,
  canContain,
  decodeArchitecture,
} from "../../../packages/architecture-validator/index.ts";
import {
  loadArchitecture,
  loadHistory,
  saveArchitecture,
  saveResult,
} from "../../../packages/persistence/index.ts";
import { scoreRun } from "../../../packages/scoring-engine/index.ts";
import { explain, zoneLabel } from "../../../packages/incident-engine/index.ts";
import {
  providers,
  type Architecture,
  type Resource,
  type Provider,
  type SimulatedKind,
  type Incident,
  type ZoneScope,
} from "../../../packages/shared-types/index.ts";
import { ResourceIcon, ResourcePalette } from "./resource-palette.tsx";
import {
  frameBounds,
  moveResource,
  placeInFrame,
  placeOnCanvas,
} from "./diagram-layout.ts";
import { RunSummary } from "./run-summary.tsx";
import "./style.css";

type Appearance = "light" | "dark";
const appearanceKey = "cloudsurvival.appearance";
const missionDurations = new Map(
  missions.map(({ title, duration }) => [title, duration]),
);
function loadAppearance(): Appearance {
  try {
    return localStorage.getItem(appearanceKey) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

const environments = [
  "aws",
  "gcp",
  "azure",
  "aws,gcp",
  "aws,azure",
  "gcp,azure",
  "aws,gcp,azure",
];
const empty: Architecture = { version: 1, nodes: [], edges: [] };
function resource(
  provider: Provider,
  kind: SimulatedKind | "diagram",
  index: number,
): Resource {
  return {
    id: crypto.randomUUID(),
    kind,
    provider,
    name:
      kind === "diagram" ? "Diagram resource" : catalog[kind].names[provider],
    region: regions[provider],
    zone: "a",
    x: 50 + (index % 3) * 196,
    y: 75 + Math.floor(index / 3) * 112,
    size: 1,
    replicas: 1,
    autoscale: false,
    encrypted: true,
    public: kind === "gateway" || kind === "waf",
    backup: false,
  };
}
function RequiredResourceField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const [draft, setDraft] = useState<string>();
  const errorId = useId();
  return (
    <label>
      {label}
      <input
        value={draft ?? value}
        maxLength={100}
        required
        aria-invalid={draft !== undefined}
        aria-describedby={draft === undefined ? undefined : errorId}
        onChange={(event) => {
          const text = event.currentTarget.value;
          if (!text.trim()) setDraft(text);
          else {
            setDraft(undefined);
            onChange(text);
          }
        }}
        onBlur={() => setDraft(undefined)}
      />
      {draft !== undefined && (
        <small id={errorId}>Required. The last valid value is saved.</small>
      )}
    </label>
  );
}

function downloadArchitecture(contents: string, filename: string) {
  const url = URL.createObjectURL(
    new Blob([contents], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function App() {
  const [appearance, setAppearance] = useState(loadAppearance);
  useLayoutEffect(() => {
    document.documentElement.dataset.appearance = appearance;
    try {
      localStorage.setItem(appearanceKey, appearance);
    } catch {
      // The setting still applies for the current session.
    }
  }, [appearance]);
  const [saved] = useState(() => loadArchitecture(localStorage));
  const [graph, setGraph] = useState(saved.graph ?? empty);
  const [environment, setEnvironment] = useState(
    () =>
      [...new Set(graph.nodes.map((n) => n.provider))]
        .sort((a, b) => providers.indexOf(a) - providers.indexOf(b))
        .join(",") || "aws",
  );
  const [missionId, setMission] = useState("startup");
  const [selected, select] = useState("");
  const [target, setTarget] = useState("");
  const [notice, setNotice] = useState("");
  const [seed, setSeed] = useState(42);
  const [speed, setSpeed] = useState(2);
  const [zoom, setZoom] = useState(1);
  const [ticks, setTicks] = useState<Tick[]>([]);
  const [status, setStatus] = useState<
    "ready" | "running" | "paused" | "stopped" | "complete"
  >("ready");
  const [history, setHistory] = useState(() => loadHistory(localStorage));
  const previous = useRef<Architecture[]>([]);
  const future = useRef<Architecture[]>([]);
  const engine = useRef<ReturnType<typeof createSimulation> | null>(null);
  const incidents = useRef<Incident[]>([]);
  const drag = useRef<{
    node: Resource;
    x: number;
    y: number;
    before: Architecture;
  } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const mission =
    missionId === "sandbox"
      ? sandbox
      : missions.find((item) => item.id === missionId)!;
  const enabled = environment.split(",") as Provider[];
  const node = graph.nodes.find((item) => item.id === selected);
  const frames = graph.nodes
    .filter((item) => item.frame)
    .map((item) => ({
      item,
      bounds: frameBounds(item, graph.nodes),
    }));
  const tick = ticks.at(-1);
  const score = scoreRun(graph, mission, ticks);
  const locked = status !== "ready";
  const canStop = status === "running" || status === "paused";
  const zoneTargets = new Map<string, ZoneScope>();
  for (const { kind, provider, region, zone } of graph.nodes) {
    if (kind !== "diagram") {
      const scope = { provider, region, zone };
      zoneTargets.set(JSON.stringify(scope), scope);
    }
  }
  const [zoneSelection, setZoneSelection] = useState("");
  const zoneKey = zoneTargets.has(zoneSelection)
    ? zoneSelection
    : (zoneTargets.keys().next().value ?? "");
  const zoneTarget = zoneTargets.get(zoneKey);
  function edit(next: Architecture) {
    previous.current.push(graph);
    future.current = [];
    setGraph(next);
  }
  function update(patch: Partial<Resource>) {
    edit({
      ...graph,
      nodes: graph.nodes.map((item) =>
        item.id === selected ? { ...item, ...patch } : item,
      ),
    });
  }
  function deleteSelectedResource() {
    if (locked || !node) return;
    edit({
      ...graph,
      nodes: graph.nodes
        .filter((item) => item.id !== node.id)
        .map((item) =>
          item.parent === node.id ? { ...item, parent: node.parent } : item,
        ),
      edges: graph.edges.filter(
        (edge) => edge.source !== node.id && edge.target !== node.id,
      ),
    });
    select("");
    setTarget("");
    viewport.current?.focus({ preventScroll: true });
  }
  function reset() {
    engine.current = null;
    incidents.current = [];
    setTicks([]);
    setStatus("ready");
  }
  function finish(result: Tick[]) {
    setStatus("complete");
    const resultScore = scoreRun(graph, mission, result);
    if (resultScore && mission.id !== "sandbox") {
      try {
        setHistory(
          saveResult(localStorage, {
            mission: mission.title,
            score: resultScore.score,
            seed,
            ticks: result.length,
            catalog: catalogVersion,
            scenarios: scenarioVersion,
          }),
        );
      } catch {
        setNotice("Local history could not be saved.");
      }
    }
  }
  useEffect(() => {
    if (graph === empty && saved.recovery !== undefined) return;
    try {
      saveArchitecture(localStorage, graph);
    } catch {
      setNotice(
        "Local storage is unavailable. Export your architecture to save it.",
      );
    }
  }, [graph, saved.recovery]);
  useEffect(() => {
    if (status !== "running") return;
    const timer = window.setTimeout(() => {
      const next = engine.current?.next(incidents.current);
      if (!next) return;
      const result = [...ticks, next];
      setTicks(result);
      if (result.length >= mission.duration) finish(result);
    }, 1000 / speed);
    return () => clearTimeout(timer);
  });
  function start() {
    if (!graph.nodes.some((node) => node.kind !== "diagram")) {
      setNotice(
        "Add a resource or load the starter architecture before running.",
      );
      return;
    }
    if (graph.nodes.some((node) => !enabled.includes(node.provider))) {
      setNotice(
        "Choose an environment that includes all resources in this architecture.",
      );
      return;
    }
    setNotice("");
    engine.current = createSimulation(graph, mission, seed);
    setStatus("running");
  }
  function add(provider: Provider, entry: CatalogEntry) {
    if (locked || graph.nodes.length >= 80) return;
    const item = resource(provider, entry.kind, graph.nodes.length);
    item.name = entry.name;
    item.icon = entry.icon;
    item.frame = entry.frame;
    const nodes = [...graph.nodes, item];
    const selectedFrame = node?.frame
      ? node
      : nodes.find(({ id }) => id === node?.parent);
    const parent =
      selectedFrame && canContain(selectedFrame, item)
        ? selectedFrame
        : undefined;
    edit({
      ...graph,
      nodes: parent
        ? placeInFrame(nodes, item, parent)
        : [...graph.nodes, placeOnCanvas(graph.nodes, item)],
    });
    select(item.id);
  }
  function starter() {
    const [gateway, compute, database] = (
      ["gateway", "compute", "database"] as const
    ).map((kind, i) => resource(enabled[0], kind, i));
    edit({
      version: 1,
      nodes: [gateway, compute, database],
      edges: [
        { source: gateway.id, target: compute.id },
        { source: compute.id, target: database.id },
      ],
    });
    select(compute.id);
  }
  return (
    <>
      <header>
        <div className="brand">
          <span>◇</span> CloudSurvival
        </div>
        <div className="headline">
          <strong>{mission.title}</strong>
          <small>{enabled.map((p) => providerNames[p]).join(" + ")}</small>
        </div>
        <div className="header-stat">
          <small>Virtual budget</small>
          <strong>{mission.budget} credits</strong>
        </div>
        <div className="header-stat">
          <small>Run score</small>
          <strong>{score?.score.toLocaleString() ?? "—"}</strong>
        </div>
        <label className="appearance">
          Appearance
          <select
            value={appearance}
            onChange={(event) =>
              setAppearance(event.target.value === "dark" ? "dark" : "light")
            }
          >
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
        <span className="guest">Guest · local</span>
      </header>
      <div className="toolbar">
        <label>
          Mission{" "}
          <select
            value={missionId}
            disabled={locked}
            onChange={(e) => {
              setMission(e.target.value);
              if (e.target.value !== "sandbox" && enabled.length > 1)
                setEnvironment(enabled[0]);
            }}
          >
            {[...missions, sandbox].map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Environment{" "}
          <select
            value={environment}
            disabled={locked}
            onChange={(e) => {
              setEnvironment(e.target.value);
              if (e.target.value.includes(",")) setMission("sandbox");
            }}
          >
            {environments.map((value) => (
              <option key={value} value={value}>
                {value
                  .split(",")
                  .map((p) => providerNames[p as Provider])
                  .join(" + ")}
              </option>
            ))}
          </select>
        </label>
        <label>
          Seed{" "}
          <input
            type="number"
            value={seed}
            disabled={locked}
            onChange={(e) => setSeed(Number(e.target.value))}
          />
        </label>
        <button
          className="primary"
          disabled={status === "complete" || status === "stopped"}
          onClick={() =>
            status === "ready"
              ? start()
              : setStatus(status === "running" ? "paused" : "running")
          }
        >
          {status === "ready"
            ? "Start simulation"
            : status === "running"
              ? "Pause"
              : status === "paused"
                ? "Resume"
                : status === "stopped"
                  ? "Run stopped"
                  : "Run complete"}
        </button>
        <button onClick={reset} disabled={!locked}>
          Reset
        </button>
        <label>
          Speed{" "}
          <select
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
          >
            {[1, 2, 5, 10].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Outage target{" "}
          <select
            value={zoneKey}
            disabled={!zoneTargets.size}
            onChange={(event) => setZoneSelection(event.target.value)}
          >
            {!zoneTargets.size && <option value="">No resource zones</option>}
            {[...zoneTargets].map(([key, scope]) => (
              <option key={key} value={key}>
                {zoneLabel(scope)}
              </option>
            ))}
          </select>
        </label>
        <button
          disabled={!canStop || !zoneTarget}
          onClick={() => {
            if (zoneTarget)
              incidents.current.push({
                type: "zone",
                target: zoneTarget,
                start: ticks.length,
                duration: 6,
              });
          }}
        >
          Trigger zone outage
        </button>
        <button disabled={!canStop} onClick={() => setStatus("stopped")}>
          Stop run
        </button>
      </div>
      <main
        onKeyDown={(event) => {
          if (
            event.key !== "Delete" ||
            event.defaultPrevented ||
            event.repeat ||
            event.nativeEvent.isComposing ||
            event.altKey ||
            event.ctrlKey ||
            event.metaKey ||
            event.shiftKey ||
            locked ||
            !node ||
            !(event.target instanceof HTMLElement) ||
            event.target.closest("input, textarea, select, [contenteditable]")
          )
            return;
          event.preventDefault();
          deleteSelectedResource();
        }}
      >
        <ResourcePalette
          enabled={enabled}
          disabled={locked || graph.nodes.length >= 80}
          add={add}
        />
        <section className="workspace">
          <div className="canvas-bar">
            <strong>Architecture canvas</strong>
            <button
              disabled={locked || !previous.current.length}
              onClick={() => {
                future.current.push(graph);
                setGraph(previous.current.pop()!);
              }}
            >
              Undo
            </button>
            <button
              disabled={locked || !future.current.length}
              onClick={() => {
                previous.current.push(graph);
                setGraph(future.current.pop()!);
              }}
            >
              Redo
            </button>
            <button onClick={() => setZoom(Math.max(0.5, zoom - 0.1))}>
              −
            </button>
            <button onClick={() => setZoom(Math.min(1.5, zoom + 0.1))}>
              ＋
            </button>
            <button disabled={locked} onClick={() => file.current?.click()}>
              Import
            </button>
            <button
              onClick={() => {
                downloadArchitecture(
                  JSON.stringify(graph, null, 2),
                  "cloudsurvival-architecture.json",
                );
              }}
            >
              Export
            </button>
            <input
              hidden
              ref={file}
              type="file"
              accept=".json"
              onChange={async (e) => {
                const input = e.currentTarget;
                const upload = input.files?.[0];
                try {
                  if (upload && upload.size <= 250000) {
                    const g = decodeArchitecture(
                      JSON.parse(await upload.text()),
                    );
                    edit(g);
                    select("");
                    setTarget("");
                    setNotice("");
                    const next = providers.filter((p) =>
                      g.nodes.some((n) => n.provider === p),
                    );
                    if (next.length) {
                      setEnvironment(next.join(","));
                      if (next.length > 1) setMission("sandbox");
                    }
                  } else if (upload)
                    throw new Error("Architecture exceeds 250 KB.");
                } catch (error) {
                  setNotice(String(error));
                }
                input.value = "";
              }}
            />
          </div>
          <div className="viewport" ref={viewport} tabIndex={-1}>
            <div
              className="plane"
              style={{
                transform: `scale(${zoom})`,
                width: Math.max(
                  1200,
                  ...graph.nodes.map(({ x }) => x + 180),
                  ...frames.map(({ bounds }) => bounds.right + 20),
                ),
                height: Math.max(
                  1400,
                  ...graph.nodes.map(({ y }) => y + 100),
                  ...frames.map(({ bounds }) => bounds.bottom + 20),
                ),
              }}
            >
              {frames.map(({ item, bounds }) => (
                <div
                  key={item.id}
                  aria-hidden="true"
                  className={`network-frame ${item.frame}`}
                  style={{
                    left: bounds.left,
                    top: bounds.top,
                    width: bounds.right - bounds.left,
                    height: bounds.bottom - bounds.top,
                  }}
                />
              ))}
              <svg className="wires" aria-hidden="true">
                <defs>
                  <marker
                    id="arrow"
                    markerWidth="7"
                    markerHeight="7"
                    refX="6"
                    refY="3"
                    orient="auto"
                  >
                    <path d="M0 0 L6 3 L0 6Z" fill="var(--wire)" />
                  </marker>
                </defs>
                {graph.edges.map((edge) => {
                  const a = graph.nodes.find((n) => n.id === edge.source)!;
                  const b = graph.nodes.find((n) => n.id === edge.target)!;
                  const key = JSON.stringify([a.id, b.id]);
                  return (
                    <line
                      key={key}
                      className={tick?.flows[key] ? "flow" : ""}
                      x1={a.x + 76}
                      y1={a.y + 30}
                      x2={b.x + 76}
                      y2={b.y + 30}
                      markerEnd="url(#arrow)"
                    />
                  );
                })}
              </svg>
              {graph.nodes.map((item) => (
                <button
                  key={item.id}
                  className={`canvas-node ${selected === item.id ? "selected" : ""} ${tick?.health[item.id]?.down ? "down" : ""}`}
                  style={{ left: item.x, top: item.y }}
                  onClick={(event) => {
                    event.currentTarget.focus({ preventScroll: true });
                    select(item.id);
                  }}
                  onPointerDown={(e) => {
                    if (locked || e.button !== 0) return;
                    select(item.id);
                    drag.current = {
                      node: item,
                      x: e.clientX,
                      y: e.clientY,
                      before: graph,
                    };
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onPointerMove={(e) => {
                    const move = drag.current;
                    if (move?.node.id !== item.id) return;
                    setGraph({
                      ...move.before,
                      nodes: moveResource(
                        move.before.nodes,
                        item,
                        (e.clientX - move.x) / zoom,
                        (e.clientY - move.y) / zoom,
                      ),
                    });
                  }}
                  onLostPointerCapture={() => {
                    if (drag.current) {
                      if (drag.current.before !== graph) {
                        previous.current.push(drag.current.before);
                        future.current = [];
                      }
                      drag.current = null;
                    }
                  }}
                >
                  <ResourceIcon
                    provider={item.provider}
                    kind={item.kind}
                    icon={item.icon}
                  />
                  <span className="node-label">
                    <strong>{item.name}</strong>
                    <small>
                      {providerNames[item.provider]} ·{" "}
                      {item.kind === "diagram"
                        ? item.frame === "network"
                          ? "Network"
                          : item.frame === "subnet"
                            ? "Subnet"
                            : "Diagram"
                        : `${item.zone} · `}
                      {item.kind !== "diagram" &&
                        (tick?.health[item.id]?.down
                          ? "Down"
                          : `${tick?.health[item.id]?.replicas ?? item.replicas} repl.`)}
                    </small>
                  </span>
                </button>
              ))}
              {!graph.nodes.length && (
                <div className="empty">
                  <span>◇</span>
                  <h2>Build your first architecture</h2>
                  <p>{mission.description}</p>
                  <button
                    className="primary"
                    disabled={locked}
                    onClick={starter}
                  >
                    Load starter architecture
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
        <aside>
          <h2>Resource inspector</h2>
          {node ? (
            <fieldset disabled={locked}>
              <RequiredResourceField
                key={node.id + ":name"}
                label="Name"
                value={node.name}
                onChange={(name) => update({ name })}
              />
              {node.frame !== "network" && (
                <label>
                  Network layer
                  <select
                    value={node.parent ?? ""}
                    onChange={(event) => {
                      const parent = graph.nodes.find(
                        ({ id }) => id === event.target.value,
                      );
                      if (parent)
                        edit({
                          ...graph,
                          nodes: placeInFrame(graph.nodes, node, parent),
                        });
                      else update({ parent: undefined });
                    }}
                  >
                    <option value="">Outside network layers</option>
                    {graph.nodes
                      .filter((item) => canContain(item, node))
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              {node.kind !== "diagram" && (
                <>
                  <RequiredResourceField
                    key={node.id + ":region"}
                    label="Region"
                    value={node.region}
                    onChange={(region) => update({ region })}
                  />
                  <label>
                    Zone{" "}
                    <select
                      value={node.zone}
                      onChange={(e) => update({ zone: e.target.value })}
                    >
                      {["a", "b", "c"].map((z) => (
                        <option key={z}>{z}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Size{" "}
                    <select
                      value={node.size}
                      onChange={(e) => update({ size: +e.target.value })}
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Replicas{" "}
                    <select
                      value={node.replicas}
                      onChange={(e) => update({ replicas: +e.target.value })}
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                    </select>
                  </label>
                  {(
                    ["public", "encrypted", "backup", "autoscale"] as const
                  ).map((key) => (
                    <label className="check" key={key}>
                      <input
                        type="checkbox"
                        checked={node[key]}
                        onChange={(e) => update({ [key]: e.target.checked })}
                      />
                      {
                        {
                          public: "Public access",
                          encrypted: "Encryption",
                          backup: "Backups",
                          autoscale: "Autoscaling",
                        }[key]
                      }
                    </label>
                  ))}
                  <label>
                    Connect to{" "}
                    <select
                      value={target}
                      onChange={(e) => setTarget(e.target.value)}
                    >
                      <option value="">Select a resource</option>
                      {graph.nodes
                        .filter((n) => n.id !== node.id && n.kind !== "diagram")
                        .map((n) => (
                          <option key={n.id} value={n.id}>
                            {n.name} ({n.zone})
                          </option>
                        ))}
                    </select>
                  </label>
                  <button
                    disabled={!target}
                    onClick={() => {
                      if (!canConnect(graph, node.id, target)) {
                        setNotice(
                          "Invalid connection. Use WAF → load balancer → compute → cache or database.",
                        );
                        return;
                      }
                      edit({
                        ...graph,
                        edges: [...graph.edges, { source: node.id, target }],
                      });
                      setNotice("");
                      setTarget("");
                    }}
                  >
                    Connect
                  </button>
                  {graph.edges
                    .filter((e) => e.source === node.id)
                    .map((edge) => (
                      <button
                        key={edge.target}
                        onClick={() =>
                          edit({
                            ...graph,
                            edges: graph.edges.filter((e) => e !== edge),
                          })
                        }
                      >
                        Disconnect{" "}
                        {graph.nodes.find((n) => n.id === edge.target)?.name}
                      </button>
                    ))}
                </>
              )}
              <button
                disabled={graph.nodes.length >= 80}
                onClick={() => {
                  const duplicate = {
                    ...node,
                    id: crypto.randomUUID(),
                    x: node.x + 25,
                    y: node.y + 46,
                  };
                  edit({ ...graph, nodes: [...graph.nodes, duplicate] });
                  select(duplicate.id);
                }}
              >
                Duplicate
              </button>
              <button
                aria-keyshortcuts="Delete"
                title="Delete selected resource (Delete)"
                onClick={deleteSelectedResource}
              >
                Delete
              </button>
            </fieldset>
          ) : (
            <p>
              Select a resource to edit its configuration and connect
              dependencies.
            </p>
          )}
        </aside>
      </main>
      {saved.recovery !== undefined && (
        <div className="toolbar">
          <span role="alert">
            The saved architecture could not be opened. Download a recovery copy
            before replacing it.
          </span>
          <button
            onClick={() =>
              downloadArchitecture(
                saved.recovery!,
                "cloudsurvival-recovery.json",
              )
            }
          >
            Download recovery copy
          </button>
        </div>
      )}
      <div className="monitor">
        <div className="monitor-head">
          <h2>Simulation telemetry</h2>
          <span>
            {status} · tick {ticks.length}/{mission.duration}
          </span>
        </div>
        <h3>Current tick</h3>
        <div className="metrics">
          {Object.entries({
            "Requests / sec": tick?.requests,
            Served: tick?.success,
            Failed: tick?.failed,
            "P95 latency": tick?.success ? `${tick.p95} ms` : undefined,
            "Virtual cost": tick?.cost.toFixed(1),
            Filtered: tick?.blocked,
          }).map(([label, value]) => (
            <div key={label}>
              <small>{label}</small>
              <strong>{value ?? "—"}</strong>
            </div>
          ))}
        </div>
        <p role="status">
          {status === "stopped"
            ? "Run stopped before the final tick. No mission score was recorded. Reset to try again."
            : notice ||
              tick?.active.map(explain).join(" ") ||
              mission.description}
        </p>
        {score && (
          <RunSummary
            graph={graph}
            ticks={ticks}
            availability={score.availability}
          />
        )}
        {status === "complete" && score && (
          <section>
            <h2>{score.score.toLocaleString()} / 10,000</h2>
            <p>
              {Object.entries(score.breakdown)
                .map(([key, value]) => `${key} ${Math.round(value * 100)}%`)
                .join(" · ")}
            </p>
            <ul>
              {score.feedback.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </section>
        )}
        {history.length > 0 && (
          <details>
            <summary>Local mission history</summary>
            <ul>
              {history.map((r, i) => (
                <li key={i}>
                  {r.mission} · {r.score} · seed {r.seed} · {r.ticks} ticks
                  {r.scenarios === scenarioVersion &&
                  r.ticks < (missionDurations.get(r.mission) ?? 0)
                    ? " · stopped early"
                    : ""}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
