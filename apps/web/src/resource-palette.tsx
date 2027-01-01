import { useState } from "react";
import {
  catalog,
  diagramCatalog,
  providerNames,
  resourceAliases,
  type CatalogEntry,
} from "../../../packages/catalog-loader/index.ts";
import { kinds, type Provider } from "../../../packages/shared-types/index.ts";

const resourceIcons = import.meta.glob<string>("./icons/*.png", {
  eager: true,
  import: "default",
  query: "?url",
});

export function ResourceIcon({
  provider,
  kind,
  icon,
}: {
  provider: Provider;
  kind: CatalogEntry["kind"];
  icon?: string;
}) {
  return (
    <img
      className="resource-icon"
      src={
        icon
          ? `${import.meta.env.BASE_URL}cloud-icons/${provider}/${icon}.png`
          : resourceIcons[`./icons/${provider}-${kind}.png`]
      }
      alt=""
      width="28"
      height="28"
      draggable={false}
    />
  );
}

export function ResourcePalette({
  enabled,
  disabled,
  add,
}: {
  enabled: Provider[];
  disabled: boolean;
  add: (provider: Provider, entry: CatalogEntry) => void;
}) {
  const [provider, setProvider] = useState(enabled[0]);
  const active = enabled.includes(provider) ? provider : enabled[0];
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [limit, setLimit] = useState(48);
  const entries: CatalogEntry[] = [
    ...kinds.map((kind) => ({
      name: catalog[kind].names[active],
      kind,
      category: catalog[kind].category,
    })),
    ...diagramCatalog[active],
  ];
  const group = (entry: CatalogEntry) =>
    entry.kind === "diagram" ? entry.category : "Simulation services";
  const categories = [...new Set(entries.map(group))].sort();
  const activeCategory = categories.includes(category) ? category : "";
  const words = search.trim().toLowerCase().split(/\s+/);
  const results = entries.filter(
    (entry) =>
      (!activeCategory || group(entry) === activeCategory) &&
      words.every((word) =>
        `${entry.name} ${entry.category} ${entry.kind === "diagram" ? "" : (resourceAliases[active][entry.kind] ?? "")}`
          .toLowerCase()
          .includes(word),
      ),
  );
  return (
    <aside className="palette">
      <h2>Resource catalog</h2>
      <label>
        Catalog cloud
        <select
          value={active}
          onChange={(event) => {
            setProvider(event.target.value as Provider);
            setCategory("");
            setLimit(48);
          }}
        >
          {enabled.map((value) => (
            <option key={value} value={value}>
              {providerNames[value]}
            </option>
          ))}
        </select>
      </label>
      <input
        aria-label="Search resources"
        placeholder="Search resources…"
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
          setLimit(48);
        }}
      />
      <label>
        Category
        <select
          value={activeCategory}
          onChange={(event) => {
            setCategory(event.target.value);
            setLimit(48);
          }}
        >
          <option value="">All categories</option>
          {categories.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      </label>
      <small className="catalog-count">{results.length} resources</small>
      <div className="catalog-results">
        {results.slice(0, limit).map((entry) => (
          <button
            className="resource"
            key={entry.frame ?? entry.icon ?? entry.kind}
            disabled={disabled}
            onClick={() => add(active, entry)}
          >
            <ResourceIcon
              provider={active}
              kind={entry.kind}
              icon={entry.icon}
            />
            <span>
              <strong>{entry.name}</strong>
              <small>
                {group(entry)}
                {entry.kind === "diagram" && !entry.frame && " · Diagram only"}
              </small>
            </span>
          </button>
        ))}
        {!results.length && <p>No matching resources.</p>}
        {results.length > limit && (
          <button onClick={() => setLimit(limit + 48)}>Show more</button>
        )}
      </div>
    </aside>
  );
}
