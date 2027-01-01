import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { preview } from "vite";

const server = await preview({
  root: "apps/web",
  base: "/cloudsurvival/",
  preview: { host: "127.0.0.1", port: 0, strictPort: true },
});
const { port } = server.httpServer.address();
const url = `http://127.0.0.1:${port}/cloudsurvival/`;
let browser;
try {
  browser = await chromium.launch(
    process.env.CLOUDSURVIVAL_BROWSER
      ? { executablePath: process.env.CLOUDSURVIVAL_BROWSER }
      : {},
  );

  const editor = await browser.newPage();
  await editor.goto(url);
  const appearance = editor.getByRole("combobox", { name: /^Appearance/ });
  const root = editor.locator("html");
  await appearance.waitFor();
  assert.equal(await root.getAttribute("data-appearance"), "light");
  await editor.getByRole("button", { name: "Start simulation" }).click();
  await editor
    .getByRole("status")
    .filter({ hasText: "Add a resource or load the starter architecture" })
    .waitFor();
  await appearance.selectOption("dark");
  assert.equal(await root.getAttribute("data-appearance"), "dark");
  assert.equal(
    await root.evaluate((element) => getComputedStyle(element).colorScheme),
    "dark",
  );
  await editor.reload();
  assert.equal(await appearance.inputValue(), "dark");
  await appearance.selectOption("light");
  assert.equal(await root.getAttribute("data-appearance"), "light");

  const environment = editor.getByRole("combobox", { name: /^Environment/ });
  await environment.selectOption("aws,gcp,azure");
  const catalogIcons = editor.locator(".resource .resource-icon");
  assert.equal(await catalogIcons.count(), 15);
  assert.equal(
    await catalogIcons.evaluateAll(async (icons) => {
      await Promise.all(icons.map((icon) => icon.decode()));
      return new Set(icons.map((icon) => icon.currentSrc)).size;
    }),
    15,
  );
  await environment.selectOption("aws");
  const canvasNodes = editor.locator(".canvas-node");
  await editor.locator(".resource").filter({ hasText: "EC2" }).click();
  await canvasNodes.first().waitFor();
  await editor.keyboard.press("Delete");
  await canvasNodes.first().waitFor({ state: "detached" });
  await editor
    .getByRole("button", { name: "Load starter architecture" })
    .click();
  await editor.locator(".canvas-node").nth(2).waitFor();
  assert.equal(await editor.locator(".canvas-node").count(), 3);
  const canvasIcons = editor.locator(".canvas-node .resource-icon");
  assert.equal(await canvasIcons.count(), 3);
  await canvasIcons.evaluateAll((icons) =>
    Promise.all(icons.map((icon) => icon.decode())),
  );

  const compute = canvasNodes.filter({ hasText: "EC2" });
  await compute.click();
  const name = editor.getByLabel("Name", { exact: true });
  await name.press("Home");
  await name.press("Delete");
  assert.equal(await name.inputValue(), "C2");
  assert.equal(await canvasNodes.count(), 3);
  await name.fill("EC2");
  await compute.press("Delete");
  await compute.waitFor({ state: "detached" });
  assert.equal(await canvasNodes.count(), 2);
  const wires = editor.locator(".wires line");
  assert.equal(await wires.count(), 0);
  await editor.getByRole("button", { name: "Undo", exact: true }).click();
  await compute.waitFor();
  assert.equal(await wires.count(), 2);

  const downloadEvent = editor.waitForEvent("download");
  await editor.getByRole("button", { name: "Export", exact: true }).click();
  const download = await downloadEvent;
  assert.equal(download.suggestedFilename(), "cloudsurvival-architecture.json");
  const exported = await readFile(await download.path());
  const graph = JSON.parse(exported);
  assert.equal(graph.version, 1);
  assert.equal(graph.nodes.length, 3);
  assert.equal(graph.edges.length, 2);
  await editor.close();

  const mission = await browser.newPage();
  mission.setDefaultTimeout(10000);
  await mission.goto(url);
  const upload = mission.locator('input[type="file"]');
  const notice = mission.getByRole("status");
  const invalid = {
    name: "architecture.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ ...graph, version: 0 })),
  };
  const valid = { ...invalid, buffer: exported };
  await upload.setInputFiles(valid);
  await mission.locator(".canvas-node").nth(2).waitFor();
  await mission
    .getByRole("button", { name: /^Application Load Balancer AWS/ })
    .click();
  await mission
    .getByLabel("Name", { exact: true })
    .fill("Edited load balancer");

  await upload.setInputFiles(invalid);
  await notice
    .filter({ hasText: "Unsupported architecture format or size." })
    .waitFor();
  assert.equal(
    await mission.getByLabel("Name", { exact: true }).inputValue(),
    "Edited load balancer",
  );
  await upload.setInputFiles(valid);
  await mission
    .getByText("Select a resource to edit its configuration", { exact: false })
    .waitFor();
  assert.equal(await mission.locator(".canvas-node").count(), 3);
  assert.doesNotMatch(await notice.innerText(), /Unsupported architecture/);
  await mission.reload();
  await mission
    .getByRole("button", { name: /^Application Load Balancer AWS/ })
    .waitFor();
  assert.equal(await mission.locator(".canvas-node").count(), 3);

  await mission
    .getByRole("combobox", { name: /^Mission/ })
    .selectOption("zone-outage");
  await mission.getByRole("combobox", { name: /^Speed/ }).selectOption("10");
  await mission.getByRole("button", { name: "Start simulation" }).click();
  await mission.getByText(/running .* tick [1-9]/).waitFor();
  await mission.getByRole("button", { name: "Pause", exact: true }).click();
  await mission.getByText(/paused .* tick/).waitFor();
  const lockedTile = mission.locator(".canvas-node").first();
  await lockedTile.click();
  await lockedTile.press("Delete");
  assert.equal(await mission.locator(".canvas-node").count(), 3);
  await mission.getByRole("button", { name: "Stop run", exact: true }).click();
  await mission.getByText(/stopped .* tick [1-9]/).waitFor();
  await notice.filter({ hasText: "No mission score was recorded" }).waitFor();
  assert.equal(
    await mission.getByRole("heading", { name: /\/ 10,000$/ }).count(),
    0,
  );
  await mission.reload();
  assert.equal(
    await mission.getByText("Local mission history", { exact: true }).count(),
    0,
  );

  await mission
    .getByRole("combobox", { name: /^Mission/ })
    .selectOption("zone-outage");
  await mission.getByRole("combobox", { name: /^Speed/ }).selectOption("10");
  await mission.getByRole("button", { name: "Start simulation" }).click();
  await mission.getByText(/running .* tick [1-9]/).waitFor();
  await mission.getByRole("button", { name: "Pause", exact: true }).click();
  await mission.getByText(/paused .* tick/).waitFor();
  assert.equal(
    await mission
      .getByRole("button", { name: "Import", exact: true })
      .isDisabled(),
    true,
  );
  await mission.getByRole("button", { name: "Resume", exact: true }).click();
  await notice.filter({ hasText: "Zone a unavailable." }).waitFor();
  await mission.getByText(/complete .* tick 30\/30/).waitFor();
  await mission.getByRole("heading", { name: /\/ 10,000$/ }).waitFor();
  await mission.getByText("Local mission history", { exact: true }).click();
  const result = mission.getByText(/Survive the Outage .* seed 42 .* 30 ticks/);
  await result.waitFor();
  await mission.reload();
  await mission.getByText("Local mission history", { exact: true }).click();
  await result.waitFor();
  await mission.evaluate(() => {
    const key = "cloudsurvival.history.v1";
    const saved = JSON.parse(localStorage.getItem(key));
    saved.push({ ...saved[0], ticks: 2 });
    localStorage.setItem(key, JSON.stringify(saved));
  });
  await mission.reload();
  await mission.getByText("Local mission history", { exact: true }).click();
  await mission.getByText(/2 ticks .* stopped early/).waitFor();
  console.log("Production browser coverage passed");
} finally {
  try {
    await browser?.close();
  } finally {
    await new Promise((resolve, reject) => {
      server.httpServer.close((error) => (error ? reject(error) : resolve()));
    });
  }
}
