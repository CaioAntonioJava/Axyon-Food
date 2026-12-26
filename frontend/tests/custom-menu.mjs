import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { chromium } from "playwright-core";
const base = "http://127.0.0.1:13000";
const browser = await chromium.launch({ channel: "chrome" });
const shop = await browser.newPage();
const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
const button = (p, name) => p.getByRole("button", { name, exact: true });
const field = (name) => shop.locator('form [name="' + name + '"]');
const slug = "bistro-" + Date.now();
const errors = [];
try {
  for (const p of [shop, phone]) {
    p.setDefaultTimeout(10000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400 && r.status() !== 401)
        console.warn(r.status(), r.url().split("?")[0]);
    });
  }
  await shop.goto(base);
  await button(shop, "Cadastrar restaurante").click();
  await field("restaurant").fill("Bistrô da Praça");
  await field("slug").fill(slug);
  await field("name").fill("Teste");
  await field("email").fill(slug + "@example.test");
  await field("password").fill(randomBytes(16).toString("hex"));
  await button(shop, "Criar restaurante").click();
  await button(shop, "Configurações").waitFor();
  const fixture = {
    name: "sample.png",
    mimeType: "image/png",
    buffer: await shop.locator("aside .brand span").screenshot(),
  };
  await button(shop, "Configurações").click();
  await field("tagline").fill("Almoço de segunda a sábado");
  await field("accent").fill("#155640");
  await shop.locator("input[type=file]").setInputFiles(fixture);
  await shop.getByText("Trocar imagem").waitFor();
  await button(shop, "Salvar").click();
  await button(shop, "Novo produto").click();
  await field("name").fill("Ravióli");
  await field("category").fill("Massas");
  await field("price").fill("22");
  await shop.locator("input[type=file]").setInputFiles(fixture);
  await shop.getByText("Trocar imagem").waitFor();
  for (const [i, name] of ["Individual", "Grande"].entries()) {
    await button(shop, "Adicionar tamanho").click();
    await shop.getByLabel("Nome do tamanho " + (i + 1)).fill(name);
  }
  await shop.getByLabel("Acréscimo do tamanho 2").fill("7.50");
  await button(shop, "Adicionar adicional").click();
  await shop.getByLabel("Nome do adicional 1").fill("Parmesão");
  await shop.getByLabel("Acréscimo do adicional 1").fill("2.25");
  await button(shop, "Salvar").click();
  await button(shop, "Editar Ravióli").waitFor();
  await button(shop, "Novo produto").click();
  await field("name").fill("Dupla da casa");
  await field("category").fill("Combos");
  await field("price").fill("39.90");
  await button(shop, "Incluir item").click();
  await shop
    .getByLabel("Componente 1", { exact: true })
    .selectOption({ label: "Ravióli" });
  await shop.getByLabel("Quantidade 1").fill("2");
  await button(shop, "Salvar").click();
  await button(shop, "Editar Dupla da casa").waitFor();
  await phone.goto(base + "/" + slug);
  await phone.getByText("Almoço de segunda a sábado").waitFor();
  await phone.waitForFunction(() =>
    [".food-photo", ".store-logo"].every(
      (selector) => document.querySelector(selector)?.naturalWidth > 0,
    ),
  );
  assert.equal(await phone.evaluate(() => document.body.scrollWidth), 390);
  await button(phone, "Escolher Ravióli").click();
  await phone.locator("dialog .primary").click();
  await button(phone, "Escolher Ravióli").click();
  await phone.getByLabel(/Grande/).check();
  await phone.getByLabel(/Parmesão/).check();
  assert.match(await phone.locator("dialog .primary").innerText(), /31,75/);
  await phone.locator("dialog .primary").click();
  await button(phone, "Adicionar Dupla da casa").click();
  assert.match(await phone.locator(".bill h3").innerText(), /93,65/);
  await phone.screenshot({
    path: "../test-output/variants.png",
    fullPage: true,
  });
  await phone.locator("input[name=customer]").fill("Ana");
  await phone.locator("select[name=slot]").selectOption({ index: 1 });
  await button(phone, "Confirmar pedido").click();
  await phone.getByText("Pedido recebido").waitFor();
  await phone.getByText("Grande · + Parmesão").waitFor();
  await phone.getByText("2× Ravióli").waitFor();
  await button(shop, "Pedidos").click();
  await shop.getByText("Grande · + Parmesão").waitFor();
  await button(shop, "Cardápio").click();
  await button(shop, "Editar Ravióli").click();
  await button(shop, "Remover Foto do produto").click();
  await field("available").uncheck();
  await button(shop, "Salvar").click();
  await shop.getByText(/Componente pausado/).waitFor();
  await phone.goto(base + "/" + slug);
  await phone.getByText("Nenhum item disponível no momento.").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "OK: logo, image, options, combo, multiple variants, ticket and tracking",
  );
} catch (e) {
  console.error(
    errors,
    await shop.locator("[role=alert]").allTextContents(),
    await phone.locator("[role=alert]").allTextContents(),
  );
  await shop.screenshot({ path: "../test-output/variant-shop-error.png" });
  await phone.screenshot({ path: "../test-output/variant-phone-error.png" });
  throw e;
} finally {
  await browser.close();
}
