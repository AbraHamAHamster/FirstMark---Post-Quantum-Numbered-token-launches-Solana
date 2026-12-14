import { chromium } from "@playwright/test";
import { Keypair } from "@solana/web3.js";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1360, height: 900 },
  });
  page.on("pageerror", (e) => console.log(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 180));
  });
  await page.addInitScript((address) => {
    window.solana = {
      publicKey: address,
      connect: async () => ({ publicKey: address }),
      signAndSendTransaction: async (tx) => {
        window.requested =
          tx.signatures[1].some(Boolean) && !tx.signatures[0].some(Boolean);
        throw Object.assign(Error("Rejected"), { code: 4001 });
      },
    };
  }, Keypair.generate().publicKey.toString());
  await page.goto("http://127.0.0.1:3120/");
  await page.waitForTimeout(2000);

  await page
    .getByText("Launch a coin", { exact: true })
    .first()
    .click({ timeout: 5000 });
  await page.getByText("Launch summary").waitFor();
  assert.equal(await page.locator("aside h3").count(), 0);
  for (const n of ["0", "0.01"]) {
    await page.locator("[name=name]").fill("IntegrationCheck");
    await page.locator("[name=symbol]").fill("check");
    assert.equal(
      await page.locator("aside h3").innerText(),
      "IntegrationCheck · $CHECK",
    );
    await page.locator("[type=number]").fill(n);
    await page.locator("[type=file]").setInputFiles({
      name: "test.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=",
        "base64",
      ),
    });
    await page.evaluate(() => (window.requested = false));
    await page.getByText("Upload & review in wallet").click({ timeout: 5000 });
    await page.locator("fieldset:not([disabled])").waitFor({ timeout: 20000 });
    console.log(n, await page.locator("[role=status]").innerText());
    assert.equal(await page.evaluate(() => window.requested), true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
} finally {
  await browser.close();
}
