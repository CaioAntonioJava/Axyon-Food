import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
const base = "http://127.0.0.1:13000";
const browser = await chromium.launch({ channel: "chrome" });
const shop = await browser.newPage({ viewport: { width: 1440, height: 960 } });
const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
const id = "operacao-" + Date.now();
const button = (page, name) => page.getByRole("button", { name, exact: true });
const field = (name, page = shop) => page.locator('form [name="' + name + '"]');
const errors = [];
try {
  for (const p of [shop, phone]) {
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(12000);
  }
  await shop.goto(base);
  await button(shop, "Cadastrar restaurante").click();
  await field("restaurant").fill("Cantina do Centro");
  await field("slug").fill(id);
  await field("name").fill("Joana");
  await field("email").fill(id + "@example.test");
  await field("password").fill(randomBytes(16).toString("hex"));
  await button(shop, "Criar restaurante").click();
  await button(shop, "Novo produto").click();
  await field("name").fill("Almoço");
  await field("price").fill("20");
  await field("category").fill("Pratos");
  await button(shop, "Salvar").click();
  await button(shop, "Editar Almoço").waitFor();
  await button(shop, "Atendimento").click();
  const panel = shop.locator(".rules");
  await button(panel, "Entregas").click();
  await button(shop, "Adicionar bairro").click();
  await field("district0").fill("Centro");
  await field("minimum0").fill("15");
  await field("fee0").fill("7");
  await button(panel, "Cupons").click();
  await button(shop, "Novo cupom").click();
  await field("coupon0code").fill("ALMOCO-10");
  await field("coupon0uses").fill("1");
  await button(shop, "Salvar atendimento").click();
  await shop.getByText("Alterações salvas").waitFor();
  await shop.screenshot({ path: "../test-output/coupons.png" });
  await phone.goto(base + "/" + id);
  await button(phone, "Adicionar Almoço").click();
  await button(phone, "Entrega").click();
  await field("customer", phone).fill("Ana");
  await field("neighborhood", phone).selectOption("Centro");
  await field("address", phone).fill("Rua Um, 10");
  await field("slot", phone).selectOption({ index: 2 });
  await field("payment", phone).selectOption("CASH");
  await field("cash", phone).fill("22");
  assert.ok(await button(phone, "Confirmar pedido").isDisabled());
  await field("cash", phone).fill("30");
  await field("coupon", phone).fill("almoco-10");
  await button(phone, "Aplicar").click();
  await phone.getByText(/Troco de.*5,00/).waitFor();
  assert.equal(await phone.evaluate(() => document.body.scrollWidth), 390);
  await phone.screenshot({ path: "../test-output/bill.png", fullPage: true });
  await button(phone, "Confirmar pedido").click();
  await phone.getByText("Pedido recebido").waitFor();
  assert.match(await phone.locator(".receipt h3").innerText(), /25,00/);
  await button(shop, "Pedidos").click();
  await button(shop, "Aceitar pedido").click();
  await button(shop, "Marcar como pronto").click();
  await button(shop, "Enviar para entrega").click();
  await button(shop, "Entregas").click();
  await button(shop, "Concluir entrega").click();
  await button(shop, "Histórico").click();
  await shop.locator(".ticket button").first().click();
  shop.once("dialog", (d) => d.accept());
  await button(shop, "Confirmar recebimento").click();
  await shop.locator("dialog").waitFor({ state: "hidden" });
  await phone.getByText("Recebido", { exact: true }).waitFor();
  await button(shop, "Relatórios").click();
  await shop.locator(".stats").waitFor();
  assert.match(await shop.locator(".stats .card").nth(1).innerText(), /25,00/);
  await shop.screenshot({ path: "../test-output/sales.png" });
  await shop.setViewportSize({ width: 390, height: 844 });
  assert.equal(await shop.evaluate(() => document.body.scrollWidth), 390);
  await shop.screenshot({ path: "../test-output/sales-mobile.png" });
  const request = shop.context().request;
  const api = base + "/api/v1/";
  const headers = { "X-Axyon": "1" };
  const rules = await (await request.get(api + "admin/rules")).json();
  const menuPath = api + "public/" + id + "/menu";
  const menu = await (await request.get(menuPath)).json();
  const data = {
    customer: "Teste",
    mode: "PICKUP",
    payment: "PIX",
    slot: menu.slots[4].time,
    coupon: "ALMOCO-10",
    items: [{ productId: menu.products[0].id, quantity: 1 }],
  };
  const buy = () =>
    request.post(api + "public/" + id + "/orders", { headers, data });
  assert.equal((await buy()).status(), 400);
  rules.coupons[0].code = "UNICO";
  const saveRules = async () =>
    assert.equal(
      (
        await request.put(api + "admin/rules", { headers, data: rules })
      ).status(),
      204,
    );
  await saveRules();
  data.coupon = "UNICO";
  const attempts = await Promise.all(Array.from({ length: 5 }, buy));
  assert.deepEqual(
    attempts.map((r) => r.status()).sort(),
    [201, 400, 400, 400, 400],
  );
  const { token } = await attempts.find((r) => r.ok()).json();
  const order = await (await request.get(api + "public/track/" + token)).json();
  assert.equal(
    (
      await request.patch(api + "admin/orders/" + order.id, {
        headers,
        data: { expected: "NEW", cancel: true },
      })
    ).status(),
    204,
  );
  assert.equal((await buy()).status(), 201);
  rules.service.week.forEach((day) => (day.enabled = false));
  await saveRules();
  const closed = await (await request.get(menuPath)).json();
  assert.equal(closed.openNow, false);
  assert.equal(closed.slots.length, 0);
  assert.equal((await buy()).status(), 409);
  assert.deepEqual(errors, []);
  console.log(
    "OK: service rules, district, discount, change, delivery, receipt, sales and mobile",
  );
} catch (e) {
  console.log(
    errors,
    await shop.locator("[role=alert]").allTextContents(),
    await phone.locator("[role=alert]").allTextContents(),
  );
  await shop.screenshot({ path: "../test-output/operations-error.png" });
  await phone.screenshot({ path: "../test-output/operations-phone-error.png" });
  throw e;
} finally {
  await browser.close();
}
