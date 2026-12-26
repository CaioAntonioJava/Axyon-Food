import assert from "node:assert/strict";
import { loadEnvFile } from "node:process";
import { fileURLToPath } from "node:url";

loadEnvFile(fileURLToPath(new URL("../../.env", import.meta.url)));
const host = process.env.ISOLATED_TESTS
  ? "http://127.0.0.1:18080"
  : "http://127.0.0.1:8080";
const docs = await fetch(host + "/v3/api-docs");
assert.ok(docs.ok);
assert.ok((await docs.json()).paths["/api/v1/admin/dashboard"]);
const request = (path, method = "GET", body, cookie = "") =>
  fetch(host + "/api/v1/" + path, {
    method,
    headers: { "Content-Type": "application/json", "X-Axyon": "1", cookie },
    body: body ? JSON.stringify(body) : undefined,
  });
async function login(email) {
  const result = await request("session", "POST", {
    email,
    password: process.env.DEMO_PASSWORD,
  });
  assert.equal(result.status, 204);
  return result.headers.get("set-cookie").split(";")[0];
}
const cafe = await login("cafe@axyon.test");
const house = await login("loja@axyon.test");
const state = async (cookie) =>
  (await request("admin/dashboard", "GET", undefined, cookie)).json();
const before = await state(cafe);
assert.equal(before.menu.slug, "cafe-central");
assert.equal((await state(house)).menu.slug, "sabor-da-casa");
const slot = before.menu.slots.findLast((s) => s.left === before.capacity);
assert.ok(slot, "Requires a free slot at the demo café");
const settings = (data) => request("admin/settings", "PUT", data, cafe);
const customer = "Teste de capacidade " + Date.now();
const data = {
  customer,
  mode: "DELIVERY",
  address: "Rua Teste, 123",
  slot: slot.time,
  items: [{ productId: before.menu.products[0].id, quantity: 1 }],
  total: 1,
};
try {
  assert.equal((await settings({ capacity: 1, paused: false })).status, 204);
  const results = await Promise.all(
    Array.from({ length: 6 }, () =>
      request("public/cafe-central/orders", "POST", data),
    ),
  );
  assert.deepEqual(
    results.map((r) => r.status).sort(),
    [201, 409, 409, 409, 409, 409],
  );
  const token = (await results.find((r) => r.status === 201).json()).token;
  const track = await (await request("public/track/" + token)).json();
  assert.equal(
    track.total,
    before.menu.deliveryFee + before.menu.products[0].price,
  );
  assert.equal(track.address, undefined);
  assert.ok(!(await state(house)).orders.some((o) => o.id === track.id));
  const path = "admin/orders/" + track.id;
  const change = { expected: "NEW", cancel: true };
  assert.equal((await request(path, "PATCH", change, house)).status, 404);
  assert.equal((await request(path, "PATCH", change, cafe)).status, 204);
  assert.equal(
    (await state(cafe)).menu.slots.find((s) => s.time === slot.time).left,
    1,
  );
  console.log(
    "OK: OpenAPI, MySQL concurrency, pricing, tenant isolation, cancellation",
  );
} finally {
  try {
    for (const order of (await state(cafe)).orders.filter(
      (o) => o.customer === customer && o.stage === "NEW",
    )) {
      await request(
        "admin/orders/" + order.id,
        "PATCH",
        { expected: "NEW", cancel: true },
        cafe,
      );
    }
  } finally {
    assert.equal(
      (
        await settings({
          capacity: before.capacity,
          paused: before.menu.paused,
        })
      ).status,
      204,
    );
  }
}
