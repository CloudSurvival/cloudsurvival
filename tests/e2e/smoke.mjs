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
  await editor
    .getByRole("button", { name: "Load starter architecture" })
    .click();
  await editor.locator(".canvas-node").nth(2).waitFor();
  assert.equal(await editor.locator(".canvas-node").count(), 3);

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
