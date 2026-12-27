"use client";
import { FormEvent, useState, useEffect } from "react";
import {
  Clock,
  Bike,
  CreditCard,
  TicketPercent,
  Plus,
  Trash2,
  Check,
} from "lucide-react";
import {
  api,
  cents,
  Coupon,
  District,
  message,
  payments,
  Payment,
  Rules,
  weekDays,
} from "../lib/food";
import { ErrorText } from "./shared";

const tabs = [
  ["Horários", Clock],
  ["Entregas", Bike],
  ["Pagamento", CreditCard],
  ["Cupons", TicketPercent],
] as const;
type WithKey<T> = T & { key: number };
function Price({
  name,
  value,
  max = 100000,
}: {
  name: string;
  value: number;
  max?: number;
}) {
  return (
    <input
      type="number"
      min="0"
      max={max}
      step="0.01"
      required
      name={name}
      defaultValue={(value / 100).toFixed(2)}
    />
  );
}
function CouponFields({
  coupon: c,
  index,
  remove,
}: {
  coupon: Coupon;
  index: number;
  remove: () => void;
}) {
  const [kind, setKind] = useState(c.kind);
  const prefix = "coupon" + index;
  return (
    <section className="coupon-block">
      <div className="row spread">
        <label className="row">
          <input
            type="checkbox"
            name={prefix + "enabled"}
            defaultChecked={c.enabled}
          />
          Cupom ativo
        </label>
        <button
          className="icon"
          type="button"
          aria-label={"Excluir cupom " + (index + 1)}
          onClick={remove}
        >
          <Trash2 />
        </button>
      </div>
      <div className="rule-grid">
        <label>
          Código
          <input
            name={prefix + "code"}
            placeholder="ALMOCO10"
            required
            minLength={3}
            maxLength={32}
            defaultValue={c.code}
            pattern={"[a-zA-Z0-9_\\-]{3,32}"}
            title="Use letras sem acentos, números, hífen ou sublinhado."
            style={{ textTransform: "uppercase" }}
          />
        </label>
        <label>
          Tipo
          <select
            name={prefix + "kind"}
            value={kind}
            onChange={(e) => setKind(e.target.value as Coupon["kind"])}
          >
            <option value="PERCENT">Percentual</option>
            <option value="FIXED">Valor fixo</option>
          </select>
        </label>
        <label>
          {kind === "FIXED" ? "Desconto (R$)" : "Desconto (%)"}
          <input
            key={kind}
            required
            name={prefix + "value"}
            type="number"
            min={kind === "FIXED" ? 0.01 : 1}
            max={kind === "FIXED" ? 100000 : 99}
            step={kind === "FIXED" ? 0.01 : 1}
            defaultValue={
              kind !== c.kind ? "" : kind === "FIXED" ? c.value / 100 : c.value
            }
          />
        </label>
        <label>
          Pedido mínimo (R$)
          <Price name={prefix + "minimum"} value={c.minimum} />
        </label>
        <label>
          Validade (opcional)
          <input
            type="date"
            name={prefix + "expires"}
            defaultValue={c.expires || ""}
          />
        </label>
        <label>
          Usos (0 = ilimitado)
          <input
            type="number"
            name={prefix + "uses"}
            min={0}
            max={1000000}
            defaultValue={c.maxUses}
            required
          />
        </label>
      </div>
    </section>
  );
}

export function RulesPanel({ refresh }: { refresh: () => void }) {
  const [tab, setTab] = useState(0);
  const [rules, setRules] = useState<Rules>();
  const [districts, setDistricts] = useState<WithKey<District>[]>([]);
  const [coupons, setCoupons] = useState<WithKey<Coupon>[]>([]);
  const [delivery, setDelivery] = useState(true);
  const [methods, setMethods] = useState<Payment[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    api<Rules>("admin/rules")
      .then((r) => {
        setRules(r);
        setDelivery(r.service.delivery);
        setMethods(r.service.payments);
        setDistricts(r.service.districts.map((d, key) => ({ ...d, key })));
        setCoupons(r.coupons.map((c, key) => ({ ...c, key })));
      })
      .catch((e) => setError(message(e)));
  }, []);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    const next: Rules = {
      service: {
        week: weekDays.map((_, i) => ({
          enabled: form.has("open" + i),
          start: text("start" + i),
          end: text("end" + i),
        })),
        payments: methods,
        delivery,
        districts: districts.map((_, i) => ({
          name: text("district" + i),
          fee: cents(form.get("fee" + i)),
          minimum: cents(form.get("minimum" + i)),
        })),
      },
      coupons: coupons.map((_, i) => {
        const prefix = "coupon" + i;
        const kind = text(prefix + "kind") as Coupon["kind"];
        return {
          code: text(prefix + "code").toUpperCase(),
          kind,
          value:
            kind === "FIXED"
              ? cents(form.get(prefix + "value"))
              : Number(text(prefix + "value")),
          minimum: cents(form.get(prefix + "minimum")),
          expires: text(prefix + "expires"),
          maxUses: Number(text(prefix + "uses")),
          enabled: form.has(prefix + "enabled"),
        };
      }),
    };
    setSaved(false);
    setError("");
    if (!methods.length) {
      setTab(2);
      setError("Selecione ao menos uma forma de pagamento.");
      return;
    }
    setBusy(true);
    try {
      await api("admin/rules", "PUT", next);
      refresh();
      setSaved(true);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  if (!rules) return <p>{error || "Carregando atendimento…"}</p>;
  return (
    <section className="rules">
      <h1>Atendimento</h1>
      <p>Configure os horários, as entregas e as condições de venda da loja.</p>
      <div className="rule-tabs">
        {tabs.map(([name, Icon], i) => (
          <button
            key={name}
            type="button"
            aria-pressed={tab === i}
            onClick={() => setTab(i)}
          >
            <Icon />
            {name}
          </button>
        ))}
      </div>
      <form
        className="card"
        onSubmit={save}
        onChange={() => setSaved(false)}
        onInvalidCapture={(e) => {
          const section = (e.target as HTMLElement).closest<HTMLElement>(
            "[data-panel]",
          );
          if (section) setTab(Number(section.dataset.panel));
        }}
      >
        <fieldset disabled={busy}>
          <div data-panel="0" hidden={tab !== 0}>
            <h2>Horários da semana</h2>
            <p>
              Horário de São Paulo. Horas iguais indicam 24 horas. Se o
              fechamento for anterior à abertura, o turno termina no dia
              seguinte.
            </p>
            {rules.service.week.map((h, i) => (
              <div className="hours-row" key={i}>
                <label className="row">
                  <input
                    type="checkbox"
                    name={"open" + i}
                    defaultChecked={h.enabled}
                  />
                  {weekDays[i]}
                </label>
                <label>
                  Abertura
                  <input
                    required
                    aria-label={"Abertura " + weekDays[i]}
                    name={"start" + i}
                    type="time"
                    defaultValue={h.start}
                  />
                </label>
                <label>
                  Fechamento
                  <input
                    required
                    aria-label={"Fechamento " + weekDays[i]}
                    name={"end" + i}
                    type="time"
                    defaultValue={h.end}
                  />
                </label>
              </div>
            ))}
            <small>
              Desmarque os dias sem atendimento. Uma pausa manual da loja impede
              novos pedidos.
            </small>
          </div>
          <div data-panel="1" hidden={tab !== 1}>
            <h2>Áreas de entrega</h2>
            <label className="row delivery-switch">
              <input
                type="checkbox"
                checked={delivery}
                onChange={(e) => setDelivery(e.target.checked)}
              />
              Aceitar entregas
            </label>
            <p>
              Com a lista vazia, vale a taxa padrão de Configurações. Se
              cadastrar bairros, a entrega fica limitada a eles. O mínimo
              considera os produtos antes dos descontos.
            </p>
            {districts.map((d, i) => (
              <div className="district-row" key={d.key}>
                <label>
                  Bairro
                  <input
                    required
                    maxLength={80}
                    name={"district" + i}
                    defaultValue={d.name}
                    placeholder="Ex. Centro"
                  />
                </label>
                <label>
                  Frete (R$)
                  <Price name={"fee" + i} value={d.fee} max={1000} />
                </label>
                <label>
                  Mínimo (R$)
                  <Price name={"minimum" + i} value={d.minimum} />
                </label>
                <button
                  type="button"
                  className="icon"
                  aria-label={"Excluir bairro " + (i + 1)}
                  onClick={() => {
                    setDistricts(districts.filter((x) => x.key !== d.key));
                    setSaved(false);
                  }}
                >
                  <Trash2 />
                </button>
              </div>
            ))}
            <button
              type="button"
              disabled={districts.length >= 35}
              onClick={() => {
                setDistricts([
                  ...districts,
                  { key: Date.now(), name: "", minimum: 0, fee: 0 },
                ]);
                setSaved(false);
              }}
            >
              <Plus />
              Adicionar bairro
            </button>
          </div>
          <div data-panel="2" hidden={tab !== 2}>
            <h2>Formas de pagamento</h2>
            <p>
              Selecione as opções disponíveis na entrega e na retirada. A equipe
              confirma o recebimento nos detalhes do pedido.
            </p>
            {(Object.keys(payments) as Payment[]).map((m) => (
              <label className="row payment-option" key={m}>
                <input
                  type="checkbox"
                  checked={methods.includes(m)}
                  onChange={(e) =>
                    setMethods(
                      e.target.checked
                        ? [...methods, m]
                        : methods.filter((x) => x !== m),
                    )
                  }
                />
                {payments[m]}
              </label>
            ))}
            <small>O sistema não realiza cobrança online.</small>
          </div>
          <div data-panel="3" hidden={tab !== 3}>
            <h2>Cupons de desconto</h2>
            <p>
              Um cupom por pedido. O desconto incide sobre os produtos e deve
              ser menor que o subtotal. Pedidos cancelados liberam o uso.
            </p>
            {coupons.map((c, i) => (
              <CouponFields
                key={c.key}
                coupon={c}
                index={i}
                remove={() => {
                  setCoupons(coupons.filter((x) => x.key !== c.key));
                  setSaved(false);
                }}
              />
            ))}
            <button
              type="button"
              disabled={coupons.length >= 25}
              onClick={() => {
                setCoupons([
                  ...coupons,
                  {
                    key: Date.now(),
                    code: "",
                    kind: "PERCENT",
                    value: 10,
                    minimum: 0,
                    expires: "",
                    enabled: true,
                    maxUses: 0,
                  },
                ]);
                setSaved(false);
              }}
            >
              <Plus />
              Novo cupom
            </button>
          </div>
        </fieldset>
        <ErrorText text={error} />
        <div className="save-rules row spread">
          <div>
            {saved && (
              <span className="row" role="status">
                <Check />
                Alterações salvas
              </span>
            )}
          </div>
          <button className="primary" disabled={busy}>
            {busy ? "Salvando…" : "Salvar atendimento"}
          </button>
        </div>
      </form>
    </section>
  );
}
