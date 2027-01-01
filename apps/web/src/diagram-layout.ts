import type { Resource } from "../../../packages/shared-types/index.ts";

export function frameBounds(frame: Resource, nodes: Resource[]) {
  let left = frame.x - 12;
  let top = frame.y - 12;
  let right = frame.x + 240;
  let bottom = frame.y + 142;
  for (const child of nodes.filter(({ parent }) => parent === frame.id)) {
    const bounds = child.frame
      ? frameBounds(child, nodes)
      : {
          left: child.x,
          top: child.y,
          right: child.x + 152,
          bottom: child.y + 85,
        };
    left = Math.min(left, bounds.left - 12);
    top = Math.min(top, bounds.top - 12);
    right = Math.max(right, bounds.right + 12);
    bottom = Math.max(bottom, bounds.bottom + 12);
  }
  return { left, top, right, bottom };
}

export function moveResource(
  nodes: Resource[],
  item: Resource,
  dx: number,
  dy: number,
) {
  const moving = new Set([item.id]);
  for (const child of nodes.filter(({ parent }) => parent === item.id)) {
    moving.add(child.id);
    for (const grandchild of nodes.filter(({ parent }) => parent === child.id))
      moving.add(grandchild.id);
  }
  const members = nodes.filter(({ id }) => moving.has(id));
  const x = Math.max(
    -Math.min(...members.map((node) => node.x)),
    Math.min(dx, 9700 - Math.max(...members.map((node) => node.x))),
  );
  const y = Math.max(
    -Math.min(...members.map((node) => node.y)),
    Math.min(dy, 9700 - Math.max(...members.map((node) => node.y))),
  );
  return nodes.map((node) =>
    moving.has(node.id) ? { ...node, x: node.x + x, y: node.y + y } : node,
  );
}

export function placeInFrame(
  nodes: Resource[],
  item: Resource,
  frame: Resource,
) {
  const siblings = nodes.filter(
    (node) => node.parent === frame.id && node.id !== item.id,
  );
  const y = siblings.length
    ? Math.max(
        ...siblings.map((node) =>
          node.frame ? frameBounds(node, nodes).bottom : node.y + 85,
        ),
      ) + 16
    : frame.y + 78;
  return moveResource(nodes, item, frame.x + 24 - item.x, y - item.y).map(
    (node) => (node.id === item.id ? { ...node, parent: frame.id } : node),
  );
}

export function placeOnCanvas(nodes: Resource[], item: Resource): Resource {
  const occupied = nodes
    .filter((node) => !node.parent)
    .map((node) =>
      node.frame
        ? frameBounds(node, nodes)
        : {
            left: node.x,
            top: node.y,
            right: node.x + 152,
            bottom: node.y + 85,
          },
    );
  for (let y = 75; y < 9700; y += 112) {
    for (let x = 50; x <= 950; x += 196) {
      const candidate = { ...item, x, y };
      const { left, top, right, bottom } = item.frame
        ? frameBounds(candidate, [])
        : { left: x, top: y, right: x + 152, bottom: y + 85 };
      if (
        occupied.every(
          (box) =>
            right + 12 <= box.left ||
            left >= box.right + 12 ||
            bottom + 12 <= box.top ||
            top >= box.bottom + 12,
        )
      )
        return candidate;
    }
  }
  return item;
}
