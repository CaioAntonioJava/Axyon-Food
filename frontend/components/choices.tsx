import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Product, money, imageUrl } from "../lib/food";
import { Modal } from "./shared";

export type CartLine = {
  key: string;
  productId: number;
  quantity: number;
  name: string;
  size: string | null;
  extras: string[];
  unitPrice: number;
  details: string;
  revision: string;
};
export function bundle(p: Product, products: Product[]) {
  return p.options.combo
    .map(
      (c) =>
        c.quantity + "× " + products.find((x) => x.id === c.productId)?.name,
    )
    .join(" · ");
}
export function revision(p: Product, products: Product[]) {
  return JSON.stringify([p.name, p.price, p.options, bundle(p, products)]);
}
export function custom(p: Product) {
  return !!(p.options.sizes.length || p.options.extras.length);
}
export function line(
  p: Product,
  products: Product[],
  size: string | null = null,
  extras: string[] = [],
): CartLine {
  const added = p.options.extras.filter((x) => extras.includes(x.name));
  const price =
    p.price +
    (p.options.sizes.find((x) => x.name === size)?.extra ?? 0) +
    added.reduce((value, item) => value + item.extra, 0);
  const names = added.map((x) => x.name);
  return {
    key: JSON.stringify([p.id, size, names]),
    size,
    extras: names,
    productId: p.id,
    name: p.name,
    quantity: 1,
    unitPrice: price,
    details: [size, ...names.map((x) => "+ " + x), bundle(p, products)]
      .filter(Boolean)
      .join(" · "),
    revision: revision(p, products),
  };
}

export function Stepper({
  label,
  value,
  change,
  disabled,
}: {
  label: string;
  value: number;
  change: (step: number) => void;
  disabled: boolean;
}) {
  return (
    <div className="row quantity">
      <button
        type="button"
        aria-label={"Remover " + label}
        disabled={!value}
        onClick={() => change(-1)}
      >
        <Minus />
      </button>
      {value}
      <button
        type="button"
        aria-label={"Adicionar " + label}
        disabled={disabled}
        onClick={() => change(1)}
      >
        <Plus />
      </button>
    </div>
  );
}
export function Choices({
  product: p,
  products,
  add,
  close,
}: {
  product: Product;
  products: Product[];
  add: (item: CartLine) => void;
  close: () => void;
}) {
  const { sizes, extras, limit } = p.options;
  const [size, setSize] = useState(
    sizes.find((x) => x.extra === 0)?.name ?? null,
  );
  const [selected, setSelected] = useState<string[]>([]);
  const current = line(p, products, size, selected);
  return (
    <Modal title={p.name} close={close}>
      <div className="stack choices">
        {p.photo && <img src={imageUrl(p.photo)} alt={p.name} />}
        {p.description && <p>{p.description}</p>}
        {p.options.combo.length > 0 && <p>{bundle(p, products)}</p>}
        {sizes.length > 0 && (
          <fieldset>
            <legend>Tamanho</legend>
            {sizes.map((s) => (
              <label key={s.name} className="row">
                <input
                  type="radio"
                  name="variant"
                  checked={size === s.name}
                  onChange={() => setSize(s.name)}
                />
                {s.name}
                <b>{money(p.price + s.extra)}</b>
              </label>
            ))}
          </fieldset>
        )}
        {extras.length > 0 && (
          <fieldset>
            <legend>Adicionais · até {limit}</legend>
            {extras.map((x) => (
              <label key={x.name} className="row">
                <input
                  type="checkbox"
                  checked={selected.includes(x.name)}
                  disabled={
                    selected.length >= limit && !selected.includes(x.name)
                  }
                  onChange={(e) =>
                    setSelected(
                      e.target.checked
                        ? [...selected, x.name]
                        : selected.filter((name) => name !== x.name),
                    )
                  }
                />
                {x.name}
                <b>{x.extra ? "+ " + money(x.extra) : "Grátis"}</b>
              </label>
            ))}
          </fieldset>
        )}
        <button className="primary" type="button" onClick={() => add(current)}>
          Adicionar · {money(current.unitPrice)}
        </button>
      </div>
    </Modal>
  );
}
