import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "vite";

const server = await createServer({
  root: "apps/web",
  server: { host: "127.0.0.1", port: 4173, strictPort: true },
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch(
    process.env.CLOUDSURVIVAL_BROWSER
      ? { executablePath: process.env.CLOUDSURVIVAL_BROWSER }
      : {},
  );
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:4173");
  await page.getByRole("button", { name: "Load starter architecture" }).click();
  assert.equal(await page.locator(".canvas-node").count(), 3);
  await page.getByRole("button", { name: "Start simulation" }).click();
  await page.getByText("running · tick 1/30").waitFor();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.getByRole("button", { name: "Resume", exact: true }).click();
  await page.getByRole("button", { name: "End run" }).click();
  await page.getByText("Local mission history").waitFor();
  await page.reload();
  assert.equal(await page.locator(".canvas-node").count(), 3);
  console.log("Browser smoke passed");
} finally {
  await browser?.close();
  await server.close();
}
