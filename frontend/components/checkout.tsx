"use client";
import { FormEvent, useState } from "react";
import { Minus, Plus, Bike, ShoppingBag, Clock3 } from "lucide-react";
import { api, date, hour, Menu, message, Mode, money } from "../lib/food";
import { ErrorText } from "./shared";

export function Checkout({
  menu,
  onPlaced,
  reload,
}: {
  menu: Menu;
  onPlaced: (token: string) => void;
  reload: () => void;
}) {
  const [cart, setCart] = useState<Record<number, number>>({});
  const [mode, setMode] = useState<Mode>("PICKUP");
  const [slot, setSlot] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [category, setCategory] = useState("");
  const categories = Array.from(new Set(menu.products.map((p) => p.category)));
  const active = categories.includes(category) ? category : "";
  const removed = Object.entries(cart).some(
    ([id, qty]) => qty > 0 && !menu.products.some((p) => p.id === Number(id)),
  );
  const chosen = menu.products.filter((p) => cart[p.id] > 0);
  const subtotal = chosen.reduce((sum, p) => sum + cart[p.id] * p.price, 0);
  const fee = mode === "DELIVERY" ? menu.deliveryFee : 0;
  const available = menu.slots.some((s) => s.left > 0);
  const validSlot = menu.slots.some((s) => s.time === slot && s.left > 0);
  function adjust(id: number, step: number) {
    setCart((old) => ({
      ...old,
      [id]: Math.max(0, Math.min(50, (old[id] || 0) + step)),
    }));
  }
  async function place(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !validSlot || !chosen.length || removed) return;
    const form = new FormData(e.currentTarget);
    setBusy(true);
    try {
      const result = await api<{ token: string }>(
        "public/" + menu.slug + "/orders",
        "POST",
        {
          customer: form.get("customer"),
          mode,
          address: form.get("address"),
          note: form.get("note"),
          slot,
          expectedTotal: subtotal + fee,
          items: chosen.map((p) => ({ productId: p.id, quantity: cart[p.id] })),
        },
      );
      onPlaced(result.token);
    } catch (e) {
      setError(message(e));
      setBusy(false);
      reload();
    }
  }
  return (
    <form onSubmit={place} className="checkout">
      <div className="products">
        {categories.length > 1 && (
          <div className="category-tabs">
            {["", ...categories].map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={c === active}
                onClick={() => setCategory(c)}
              >
                {c || "Todos"}
              </button>
            ))}
          </div>
        )}
        {!menu.products.length && (
          <div className="empty">Nenhum item disponível no momento.</div>
        )}
        {menu.products
          .filter((p) => !active || active === p.category)
          .map((p) => (
            <article className="row spread product" key={p.id}>
              <div>
                <h3>{p.name}</h3>
                <p>{p.description}</p>
                <strong>{money(p.price)}</strong>
              </div>
              <div className="row quantity">
                <button
                  type="button"
                  aria-label={"Remover " + p.name}
                  disabled={!cart[p.id]}
                  onClick={() => adjust(p.id, -1)}
                >
                  <Minus />
                </button>
                {cart[p.id] || 0}
                <button
                  type="button"
                  aria-label={"Adicionar " + p.name}
                  disabled={cart[p.id] === 50}
                  onClick={() => adjust(p.id, 1)}
                >
                  <Plus />
                </button>
              </div>
            </article>
          ))}
      </div>
      <section className="stack summary">
        <h2>Seu pedido</h2>
        <div className="row mode">
          {(["PICKUP", "DELIVERY"] as const).map((m) => (
            <button
              key={m}
              aria-pressed={mode === m}
              type="button"
              onClick={() => setMode(m)}
            >
              {m === "PICKUP" ? (
                <>
                  <ShoppingBag />
                  Retirada
                </>
              ) : (
                <>
                  <Bike />
                  Entrega
                </>
              )}
            </button>
          ))}
        </div>
        <label>
          Nome
          <input
            required
            name="customer"
            placeholder="Seu nome"
            maxLength={60}
            pattern=".*[^ ].*"
          />
        </label>
        {mode === "DELIVERY" && (
          <label>
            Endereço
            <input
              required
              name="address"
              placeholder="Rua, número e bairro"
              maxLength={240}
              minLength={5}
            />
          </label>
        )}
        <label>
          <span className="row">
            <Clock3 />
            Horário de {mode === "PICKUP" ? "retirada" : "entrega"}
          </span>
          <select
            required
            name="slot"
            value={validSlot ? slot : ""}
            onChange={(e) => setSlot(Number(e.target.value))}
          >
            <option value="" disabled>
              {available ? "Escolha um horário" : "Sem horários disponíveis"}
            </option>
            {menu.slots.map((s) => (
              <option value={s.time} disabled={!s.left} key={s.time}>
                {date(s.time).slice(0, 5)} às {hour(s.time)} · {s.left}{" "}
                {s.left === 1 ? "vaga" : "vagas"}
              </option>
            ))}
          </select>
        </label>
        <label>
          Observações
          <input name="note" placeholder="Ex. sem cebola" maxLength={240} />
        </label>
        <div className="bill">
          {chosen.map((p) => (
            <p key={p.id} className="row spread">
              {cart[p.id]}× {p.name}
              <span>{money(p.price * cart[p.id])}</span>
            </p>
          ))}
          <p className="row spread">
            Subtotal <span>{money(subtotal)}</span>
          </p>
          <p className="row spread">
            Frete <span>{money(fee)}</span>
          </p>
          <h3 className="row spread">
            Total <span>{money(subtotal + fee)}</span>
          </h3>
        </div>
        <small>
          Pagamento na {mode === "PICKUP" ? "retirada" : "entrega"}.
        </small>
        <ErrorText text={error} />
        {removed && (
          <>
            <ErrorText text="Um item ficou indisponível. Revise seu pedido." />
            <button
              type="button"
              onClick={() => {
                setCart(
                  Object.fromEntries(chosen.map((p) => [p.id, cart[p.id]])),
                );
                setError("");
              }}
            >
              Remover itens indisponíveis
            </button>
          </>
        )}
        <button
          className="primary"
          disabled={busy || !subtotal || !validSlot || removed}
        >
          {menu.paused
            ? "Loja pausada"
            : busy
              ? "Enviando…"
              : "Confirmar pedido"}
        </button>
      </section>
    </form>
  );
}
