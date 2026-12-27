import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";

loadEnvFile(fileURLToPath(new URL("../../.env", import.meta.url)));
const url = process.env.ISOLATED_TESTS
  ? "http://127.0.0.1:13000"
  : "http://127.0.0.1:3000";
const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
const pages = await Promise.all([
  browser.newPage({ viewport: { width: 1440, height: 900 } }),
  browser.newPage({ viewport: { width: 390, height: 844 } }),
]);
const [admin, client] = pages;
const button = (page, name) => page.getByRole("button", { name, exact: true });
const screenshot = async (page, name) => {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "../test-output/" + name + ".png" });
};
try {
  for (const page of pages) {
    page.setDefaultTimeout(15000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400 && r.status() !== 401)
        console.warn(r.status(), r.url().split("?")[0]);
    });
  }
  await admin.goto(url);
  await admin.locator("input[name=password]").waitFor();
  await screenshot(admin, "login");
  await admin.locator("input[name=password]").fill(process.env.DEMO_PASSWORD);
  await button(admin, "Entrar").click();
  await admin.getByText("Painel de pedidos").waitFor();
  await screenshot(admin, "dashboard");
  await button(admin, "Novo pedido").click();
  await admin.locator("dialog .product").first().waitFor();
  await button(admin, "Fechar").click();
  await button(admin, "Cardápio").click();
  await button(admin, "Compartilhar").click();
  await admin.getByText("Abrir cardápio").waitFor();
  await button(admin, "Fechar").click();
  await button(admin, "Pedidos").click();
  await client.goto(url + "/sabor-da-casa");
  await button(client, "Adicionar Frango grelhado").click();
  assert.equal(await client.evaluate(() => document.body.scrollWidth), 390);
  await screenshot(client, "menu");
  const name = "Teste E2E " + Date.now();
  await client.locator("input[name=customer]").fill(name);
  const slot = await client
    .locator("select[name=slot] option:enabled")
    .first()
    .getAttribute("value");
  await client.locator("select[name=slot]").selectOption(slot);
  await button(client, "Confirmar pedido").click();
  await client.getByText("Pedido recebido").waitFor();
  assert.match(await client.locator(".tracking h3").innerText(), /26,90/);
  const card = admin.locator("article").filter({ hasText: name });
  await button(card, "Aceitar pedido").click();
  await client.getByText("Em preparo").waitFor();
  await button(card, "Marcar como pronto").click();
  await button(card, "Concluir retirada").click();
  await client.getByText("Pedido concluído").waitFor();
  await button(admin, "Histórico").click();
  await card.waitFor();
  await button(admin, "Sair").click();
  await button(admin, "Entrar").waitFor();
  await admin.reload();
  await button(admin, "Entrar").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "OK: login, desktop, QR, mobile, checkout, kitchen, tracking, pickup, history and logout",
  );
} catch (e) {
  console.log(errors);
  await screenshot(admin, "admin-error");
  await screenshot(client, "client-error");
  throw e;
} finally {
  await browser.close();
}
