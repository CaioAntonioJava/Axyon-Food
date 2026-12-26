"use client";
import { useState, ChangeEvent } from "react";
import { ImagePlus, Plus, X } from "lucide-react";
import { Choice, imageUrl, Menu, Options, Product } from "../lib/food";
import { ErrorText } from "./shared";

export function PhotoField({
  name,
  current,
  label,
}: {
  name: string;
  current?: string | null;
  label: string;
}) {
  const [value, setValue] = useState(current ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    input.value = "";
    input.setCustomValidity("Aguarde o processamento da imagem.");
    setError("");
    setBusy(true);
    try {
      if (
        !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size > 8 * 1024 * 1024
      )
        throw Error();
      const bitmap = await createImageBitmap(file);
      try {
        const ratio = Math.min(
          1,
          (name === "logo" ? 360 : 840) / Math.max(bitmap.width, bitmap.height),
        );
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
        canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const result = canvas.toDataURL("image/jpeg", 0.85);
        if (result.length > 1000000) throw Error();
        setValue(result);
      } finally {
        bitmap.close();
      }
    } catch {
      setError("Use uma imagem JPG, PNG ou WebP de até 8 MB.");
    } finally {
      input.setCustomValidity("");
      setBusy(false);
    }
  }
  return (
    <div className="photo-field">
      <b>{label}</b>
      <div className="row">
        {value && (
          <img
            alt="Prévia"
            src={value.startsWith("data:") ? value : imageUrl(value)}
          />
        )}
        <label className="pick row">
          <ImagePlus />
          {busy ? "Processando…" : value ? "Trocar imagem" : "Escolher imagem"}
          <input
            type="file"
            aria-label={label}
            accept="image/jpeg,image/png,image/webp"
            aria-disabled={busy}
            onClick={(e) => {
              if (busy) e.preventDefault();
            }}
            onChange={pick}
          />
        </label>
        {value && (
          <button
            aria-label={"Remover " + label}
            type="button"
            disabled={busy}
            onClick={() => setValue("")}
          >
            <X />
          </button>
        )}
      </div>
      <input type="hidden" name={name} value={value} />
      <small>JPG, PNG ou WebP · até 8 MB</small>
      <ErrorText text={error} />
    </div>
  );
}

export function Branding({ menu }: { menu: Menu }) {
  return (
    <section className="stack personalization">
      <h3>Aparência do cardápio</h3>
      <label>
        Mensagem de apresentação
        <input
          name="tagline"
          maxLength={140}
          defaultValue={menu.tagline}
          placeholder="Ex. Comida caseira desde 1995"
        />
      </label>
      <label className="row spread">
        Cor da loja
        <input type="color" name="accent" defaultValue={menu.accent} />
      </label>
      <PhotoField label="Logo da loja" name="logo" current={menu.logo} />
    </section>
  );
}

function ChoiceFields({
  title,
  rows,
  onChange,
  max,
}: {
  title: string;
  rows: Choice[];
  max: number;
  onChange: (choices: Choice[]) => void;
}) {
  const singular = title === "Tamanhos" ? "tamanho" : "adicional";
  return (
    <section className="option-group">
      <div className="row spread">
        <h3>{title}</h3>
        <button
          type="button"
          disabled={rows.length >= max}
          onClick={() => onChange([...rows, { name: "", extra: 0 }])}
        >
          <Plus />
          Adicionar {singular}
        </button>
      </div>
      {rows.length > 0 && (
        <small>
          {singular === "tamanho"
            ? "O cliente escolhe um tamanho. Deixe pelo menos um com acréscimo de R$ 0."
            : "Cada adicional pode ser escolhido uma vez."}
        </small>
      )}
      {rows.map((item, i) => (
        <div className="option-editor" key={i}>
          <input
            placeholder={singular === "tamanho" ? "Ex. Grande" : "Ex. Queijo"}
            aria-label={"Nome do " + singular + " " + (i + 1)}
            maxLength={45}
            required
            value={item.name}
            onChange={(e) =>
              onChange(
                rows.map((v, j) =>
                  j === i ? { ...v, name: e.target.value } : v,
                ),
              )
            }
          />
          <label>
            + R$
            <input
              required
              aria-label={"Acréscimo do " + singular + " " + (i + 1)}
              type="number"
              min="0"
              max="8000"
              step=".01"
              value={
                Number.isFinite(item.extra) ? String(item.extra / 100) : ""
              }
              onChange={(e) =>
                onChange(
                  rows.map((v, j) =>
                    j === i
                      ? {
                          ...v,
                          extra: Math.round(e.target.valueAsNumber * 100),
                        }
                      : v,
                  ),
                )
              }
            />
          </label>
          <button
            type="button"
            className="icon"
            aria-label={"Remover " + singular + " " + (i + 1)}
            onClick={() => onChange(rows.filter((_, j) => j !== i))}
          >
            <X />
          </button>
        </div>
      ))}
    </section>
  );
}
export function OptionsEditor({
  product,
  products,
}: {
  product: Product | null;
  products: Product[];
}) {
  const [opts, set] = useState<Options>(
    product?.options ?? { sizes: [], extras: [], limit: 0, combo: [] },
  );
  const singles = products.filter(
    (p) => p.id !== product?.id && !p.options.combo.length,
  );
  return (
    <>
      <input type="hidden" name="options" value={JSON.stringify(opts)} />
      <ChoiceFields
        title="Tamanhos"
        max={8}
        rows={opts.sizes}
        onChange={(sizes) => set({ ...opts, sizes })}
      />
      <ChoiceFields
        title="Adicionais"
        max={12}
        rows={opts.extras}
        onChange={(extras) =>
          set({
            ...opts,
            extras,
            limit:
              opts.limit === opts.extras.length
                ? extras.length
                : Math.min(opts.limit, extras.length),
          })
        }
      />
      {!!opts.extras.length && (
        <label>
          Limite de adicionais
          <select
            value={opts.limit}
            onChange={(e) => set({ ...opts, limit: Number(e.target.value) })}
          >
            {opts.extras.map((_, i) => (
              <option key={i}>{i + 1}</option>
            ))}
          </select>
        </label>
      )}
      <section className="option-group">
        <div className="row spread">
          <h3>Combo</h3>
          <button
            type="button"
            disabled={
              !singles.length ||
              opts.combo.length >= Math.min(10, singles.length)
            }
            onClick={() =>
              set({
                ...opts,
                combo: [...opts.combo, { productId: 0, quantity: 1 }],
              })
            }
          >
            <Plus />
            Incluir item
          </button>
        </div>
        <small>
          {!singles.length
            ? "Cadastre outro produto para criar combos."
            : "Inclua pelo menos duas unidades. O preço do combo é o valor deste cadastro. Os componentes usam a versão base, sem opções."}
        </small>
        {opts.combo.map((part, i) => (
          <div className="option-editor" key={i}>
            <select
              aria-label={"Componente " + (i + 1)}
              required
              value={part.productId || ""}
              onChange={(e) =>
                set({
                  ...opts,
                  combo: opts.combo.map((v, j) =>
                    j === i ? { ...v, productId: Number(e.target.value) } : v,
                  ),
                })
              }
            >
              <option disabled value="">
                Produto
              </option>
              {singles.map((p) => (
                <option
                  key={p.id}
                  value={p.id}
                  disabled={opts.combo.some(
                    (v, j) => j !== i && v.productId === p.id,
                  )}
                >
                  {p.name}
                  {p.available ? "" : " (pausado)"}
                </option>
              ))}
            </select>
            <label>
              Qtd.
              <input
                aria-label={"Quantidade " + (i + 1)}
                type="number"
                min="1"
                max="20"
                required
                value={part.quantity || ""}
                onChange={(e) =>
                  set({
                    ...opts,
                    combo: opts.combo.map((v, j) =>
                      j === i ? { ...v, quantity: Number(e.target.value) } : v,
                    ),
                  })
                }
              />
            </label>
            <button
              type="button"
              className="icon"
              aria-label={"Remover componente " + (i + 1)}
              onClick={() =>
                set({ ...opts, combo: opts.combo.filter((_, j) => i !== j) })
              }
            >
              <X />
            </button>
          </div>
        ))}
      </section>
    </>
  );
}
