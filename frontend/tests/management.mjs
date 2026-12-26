import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

const base = "http://127.0.0.1:13000";
const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
const password = randomBytes(16).toString("hex");
const id = Date.now();
const email = "cook" + id + "@example.test";
const button = (p, name) => p.getByRole("button", { name, exact: true });
const field = (p, name) => p.locator('form [name="' + name + '"]');
const snap = async (p, name) =>
  p.screenshot({ path: "../test-output/" + name + ".png" });
const owner = await browser.newPage({ viewport: { width: 1366, height: 835 } });
const cook = await browser.newPage();
const customer = await browser.newPage({
  viewport: { width: 390, height: 844 },
});
try {
  for (const page of [owner, cook, customer]) {
    page.setDefaultTimeout(10000);
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("response", (r) => {
      if (r.status() >= 400 && r.status() !== 401)
        console.warn(r.status(), r.url().split("?")[0]);
    });
  }
  await owner.goto(base);
  await button(owner, "Cadastrar restaurante").click();
  await field(owner, "restaurant").fill("Cantina da Vila");
  await field(owner, "slug").fill("cantina-" + id);
  await field(owner, "name").fill("João Mendes");
  await field(owner, "email").fill("owner" + id + "@example.test");
  await field(owner, "password").fill(password);
  await button(owner, "Criar restaurante").click();
  await button(owner, "Novo produto").click();
  await field(owner, "name").fill("Lasanha da casa");
  await field(owner, "price").fill("29.90");
  await field(owner, "category").fill("Massas");
  await field(owner, "description").fill("Molho de tomate e queijo");
  await button(owner, "Salvar").click();
  await button(owner, "Editar Lasanha da casa").waitFor();
  await button(owner, "Editar Lasanha da casa").click();
  await field(owner, "price").fill("31.90");
  await button(owner, "Salvar").click();
  await owner.getByText(/31,90/).waitFor();
  await snap(owner, "catalog");
  await owner.setViewportSize({ width: 390, height: 844 });
  assert.equal(await owner.evaluate(() => document.body.scrollWidth), 390);
  await snap(owner, "catalog-mobile");
  await button(owner, "Menu").click();
  await button(owner, "Equipe").click();
  await owner.locator("h1").filter({ hasText: "Equipe" }).waitFor();
  assert.equal(await owner.evaluate(() => document.body.scrollWidth), 390);
  await owner.setViewportSize({ width: 1366, height: 835 });
  await button(owner, "Equipe").click();
  await button(owner, "Novo usuário").click();
  await field(owner, "name").fill("Luiza");
  await field(owner, "email").fill(email);
  await field(owner, "role").selectOption("KITCHEN");
  await field(owner, "password").fill(password);
  await button(owner, "Salvar").click();
  await button(owner, "Editar Luiza").waitFor();
  await snap(owner, "team");
  await cook.goto(base);
  await field(cook, "email").fill(email);
  await field(cook, "password").fill(password);
  await button(cook, "Entrar").click();
  await cook.locator(".board").waitFor();
  assert.equal(await cook.locator("nav button").count(), 1);
  await customer.goto(base + "/cantina-" + id);
  await button(customer, "Adicionar Lasanha da casa").click();
  await field(customer, "customer").fill("Paula");
  await field(customer, "slot").selectOption({ index: 1 });
  await button(customer, "Confirmar pedido").click();
  await customer.getByText("Pedido recebido").waitFor();
  await button(owner, "Pedidos").click();
  await button(owner, "Aceitar pedido").click();
  await button(cook, "Marcar como pronto").click();
  await customer.getByText("Pedido pronto").waitFor();
  assert.doesNotMatch(await cook.locator(".board").innerText(), /Paula|R\$/);
  await button(owner, "Equipe").click();
  await button(owner, "Editar Luiza").click();
  await field(owner, "enabled").uncheck();
  await button(owner, "Salvar").click();
  await owner.getByText("Suspenso", { exact: true }).waitFor();
  await button(cook, "Entrar").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "OK: registration, menu, pricing, mobile, staff, limited kitchen, order, access revocation",
  );
} catch (e) {
  console.log(errors);
  console.log(await owner.locator("[role=alert]").allTextContents());
  await snap(owner, "management-failure");
  throw e;
} finally {
  await browser.close();
}
