"use client";
import { FormEvent, useState } from "react";
import { Bike, ShoppingBag, Clock3 } from "lucide-react";
import {
  api,
  date,
  hour,
  Menu,
  message,
  Mode,
  money,
  imageUrl,
  Product,
  Payment,
  payments,
  cents,
} from "../lib/food";
import { ErrorText } from "./shared";
import {
  bundle,
  CartLine,
  Choices,
  custom,
  line,
  revision,
  Stepper,
} from "./choices";

export function Checkout({
  menu,
  onPlaced,
  reload,
}: {
  menu: Menu;
  onPlaced: (token: string) => void;
  reload: () => void;
}) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [picker, setPicker] = useState<number>();
  const current = menu.products.find((p) => p.id === picker);
  const [mode, setMode] = useState<Mode>("PICKUP");
  const [slot, setSlot] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [category, setCategory] = useState("");
  const categories = Array.from(new Set(menu.products.map((p) => p.category)));
  const active = categories.includes(category) ? category : "";
  function valid(item: CartLine) {
    const p = menu.products.find((p) => p.id === item.productId);
    return p && revision(p, menu.products) === item.revision;
  }
  const removed = cart.some((c) => !valid(c));
  const subtotal = cart.reduce(
    (sum, item) => sum + item.quantity * item.unitPrice,
    0,
  );
  const quantity = (id: number) =>
    cart.filter((i) => i.productId === id).reduce((n, i) => n + i.quantity, 0);
  const [area, setArea] = useState("");
  const [method, setMethod] = useState<Payment>();
  const [cash, setCash] = useState("");
  const [coupon, setCoupon] = useState("");
  const [checking, setChecking] = useState(false);
  const [quote, setQuote] = useState<{
    coupon: string;
    subtotal: number;
    discount: number;
    key: string;
  }>();
  const { districts, delivery, payments: allowed } = menu.service;
  const payment = method ?? allowed[0];
  const areaRequired = mode === "DELIVERY" && districts.length > 0;
  const district = areaRequired
    ? districts.find((d) => d.name === area)
    : undefined;
  const fee =
    mode === "PICKUP"
      ? 0
      : areaRequired
        ? (district?.fee ?? 0)
        : menu.deliveryFee;
  const underMinimum = district && subtotal < district.minimum;
  const items = cart.map(({ productId, quantity, size, extras }) => ({
    productId,
    quantity,
    size,
    extras,
  }));
  const key = JSON.stringify(items);
  const applied =
    quote &&
    quote.key === key &&
    quote.subtotal === subtotal &&
    quote.coupon === coupon.trim().toUpperCase();
  const discount = applied ? quote.discount : 0;
  const total = subtotal + fee - discount;
  const tendered = payment === "CASH" && cash ? cents(cash) : null;
  const insufficient = tendered !== null && tendered < total;
  const blocked =
    checking ||
    !!underMinimum ||
    insufficient ||
    !allowed.includes(payment) ||
    (mode === "DELIVERY" && !delivery) ||
    (areaRequired && !district) ||
    !!(coupon.trim() && !applied);
  async function applyCoupon() {
    setChecking(true);
    setError("");
    setQuote(undefined);
    try {
      const result = await api<{
        coupon: string;
        subtotal: number;
        discount: number;
      }>("public/" + menu.slug + "/discount", "POST", { coupon, items });
      if (result.subtotal !== subtotal) {
        setError("O preço mudou. Confira o carrinho.");
        reload();
        return;
      }
      setQuote({ ...result, key });
    } catch (e) {
      setError(message(e));
    } finally {
      setChecking(false);
    }
  }
  const available = menu.slots.some((s) => s.left > 0);
  const validSlot = menu.slots.some((s) => s.time === slot && s.left > 0);
  function adjust(item: CartLine, step: number) {
    const existing = cart.find((c) => c.key === item.key);
    if (
      step > 0 &&
      (removed ||
        quantity(item.productId) >= 50 ||
        (!existing && cart.length >= 50))
    )
      return;
    if (!existing && step > 0) setCart([...cart, item]);
    else
      setCart(
        cart
          .map((c) =>
            c.key === item.key ? { ...c, quantity: c.quantity + step } : c,
          )
          .filter((c) => c.quantity > 0),
      );
  }
  function entry(p: Product) {
    const count = quantity(p.id);
    const disabled = removed || count >= 50 || cart.length >= 50;
    return (
      <article className="row spread product" key={p.id}>
        {p.photo && (
          <img
            className="food-photo"
            src={imageUrl(p.photo)}
            alt={p.name}
            loading="lazy"
          />
        )}
        <div className="product-text">
          {p.options.combo.length > 0 && (
            <small className="combo-badge">Combo</small>
          )}
          <h3>{p.name}</h3>
          {p.description && <p>{p.description}</p>}
          {p.options.combo.length > 0 && <p>{bundle(p, menu.products)}</p>}
          <strong>
            {custom(p) ? "A partir de " : ""}
            {money(p.price)}
          </strong>
        </div>
        {custom(p) ? (
          <button
            type="button"
            className="choose"
            disabled={disabled}
            aria-label={"Escolher " + p.name}
            onClick={() => setPicker(p.id)}
          >
            Escolher{count > 0 ? " (" + count + ")" : ""}
          </button>
        ) : (
          <Stepper
            label={p.name}
            value={count}
            disabled={disabled}
            change={(step) => adjust(line(p, menu.products), step)}
          />
        )}
      </article>
    );
  }
  async function place(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !validSlot || !cart.length || removed || blocked || current)
      return;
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
          expectedTotal: total,
          items,
          neighborhood: district?.name,
          payment,
          tendered,
          coupon: applied ? quote.coupon : undefined,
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
          .map(entry)}
        {current && (
          <Choices
            key={revision(current, menu.products)}
            product={current}
            products={menu.products}
            close={() => setPicker(undefined)}
            add={(item) => {
              adjust(item, 1);
              setPicker(undefined);
            }}
          />
        )}
      </div>
      <section className="stack summary">
        <h2>Seu pedido</h2>
        <div className="row mode">
          {(["PICKUP", "DELIVERY"] as const).map((m) => (
            <button
              key={m}
              aria-pressed={mode === m}
              disabled={m === "DELIVERY" && !delivery}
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
        {mode === "DELIVERY" && !delivery && (
          <ErrorText text="A loja aceita apenas retiradas." />
        )}
        {areaRequired && (
          <label>
            Bairro
            <select
              required
              name="neighborhood"
              value={district?.name ?? ""}
              onChange={(e) => setArea(e.target.value)}
            >
              <option value="" disabled>
                Selecione seu bairro
              </option>
              {districts.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name} · {money(d.fee)}
                </option>
              ))}
            </select>
            {district && district.minimum > 0 && (
              <small className={underMinimum ? "below" : ""}>
                Pedido mínimo de {money(district.minimum)} antes do desconto.
              </small>
            )}
          </label>
        )}
        {mode === "DELIVERY" && (
          <label>
            Endereço
            <input
              required
              name="address"
              placeholder={
                areaRequired
                  ? "Rua, número e complemento"
                  : "Rua, número e bairro"
              }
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
        <label>
          Pagamento
          <select
            name="payment"
            required
            value={allowed.includes(payment) ? payment : ""}
            onChange={(e) => setMethod(e.target.value as Payment)}
          >
            <option disabled value="">
              Escolha outra forma
            </option>
            {allowed.map((m) => (
              <option value={m} key={m}>
                {payments[m]}
              </option>
            ))}
          </select>
        </label>
        {payment === "CASH" && (
          <label>
            Troco para (R$)
            <input
              name="cash"
              type="number"
              min="0.01"
              step="0.01"
              max="21474836"
              placeholder="Sem troco"
              value={cash}
              onChange={(e) => setCash(e.target.value)}
            />
            {tendered !== null && (
              <small className={insufficient ? "below" : ""}>
                {insufficient
                  ? "Valor inferior ao total."
                  : "Troco de " + money(tendered - total)}
              </small>
            )}
          </label>
        )}
        <div className="coupon-entry">
          <label htmlFor="discount-code">Cupom de desconto</label>
          <div className="row">
            <input
              id="discount-code"
              name="coupon"
              maxLength={32}
              value={coupon}
              disabled={checking || !!applied}
              placeholder="Código"
              onChange={(e) => {
                setCoupon(e.target.value.toUpperCase());
                setError("");
              }}
            />
            {applied ? (
              <button
                type="button"
                onClick={() => {
                  setQuote(undefined);
                  setCoupon("");
                  setError("");
                }}
              >
                Remover
              </button>
            ) : (
              <button
                type="button"
                disabled={checking || removed || !coupon.trim() || !subtotal}
                onClick={applyCoupon}
              >
                {checking ? "Verificando…" : "Aplicar"}
              </button>
            )}
          </div>
          {coupon.trim() && !applied && (
            <small>Aplique o cupom ou apague o código para continuar.</small>
          )}
        </div>
        <div className="bill">
          {cart.map((item) => (
            <div className="cart-item" key={item.key}>
              <p className="row spread">
                {item.name}
                <span>{money(item.unitPrice * item.quantity)}</span>
              </p>
              {item.details && <small>{item.details}</small>}
              {valid(item) ? (
                <Stepper
                  value={item.quantity}
                  label={item.name + " do carrinho"}
                  disabled={removed || quantity(item.productId) >= 50}
                  change={(step) => adjust(item, step)}
                />
              ) : (
                <small>Alterado ou indisponível</small>
              )}
            </div>
          ))}
          <p className="row spread">
            Subtotal <span>{money(subtotal)}</span>
          </p>
          <p className="row spread">
            Frete{" "}
            <span>{areaRequired && !district ? "A definir" : money(fee)}</span>
          </p>
          {applied && (
            <p className="row spread saving">
              Cupom {quote.coupon} <span>− {money(discount)}</span>
            </p>
          )}
          <h3 className="row spread">
            Total{" "}
            <span>
              {areaRequired && !district ? "A definir" : money(total)}
            </span>
          </h3>
        </div>
        <small>
          Pagamento na {mode === "PICKUP" ? "retirada" : "entrega"}.
        </small>
        <ErrorText text={error} />
        {removed && (
          <>
            <ErrorText text="O cardápio mudou. Remova os itens alterados e refaça a escolha." />
            <button
              type="button"
              onClick={() => {
                setCart(cart.filter(valid));
                setError("");
              }}
            >
              Remover itens alterados
            </button>
          </>
        )}
        <button
          className="primary"
          disabled={
            blocked || busy || !subtotal || !validSlot || removed || !!current
          }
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
