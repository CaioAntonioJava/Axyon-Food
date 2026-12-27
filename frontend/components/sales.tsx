"use client";
import { useEffect, useState } from "react";
import {
  Wallet,
  CheckCircle2,
  ReceiptText,
  CircleDollarSign,
  RefreshCw,
} from "lucide-react";
import { api, message, money, payments, modes } from "../lib/food";
import { ErrorText } from "./shared";

type Bucket = { name: string; count: number; amount: number };
type Report = {
  placed: number;
  completed: number;
  cancelled: number;
  total: number;
  freight: number;
  discounts: number;
  received: number;
  cancelledReceived: number;
  days: Bucket[];
  payments: Bucket[];
  modes: Bucket[];
  products: Bucket[];
};
function period(days: number) {
  const end = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const start = new Date(end + "T00:00:00Z");
  start.setUTCDate(start.getUTCDate() - days + 1);
  return { start: start.toISOString().slice(0, 10), end };
}
const labels: Record<string, string> = {
  ...payments,
  ...modes,
  UNKNOWN: "Não informado",
};
function Breakdown({
  title,
  rows,
  units = false,
  daily = false,
}: {
  title: string;
  rows: Bucket[];
  units?: boolean;
  daily?: boolean;
}) {
  const max = Math.max(1, ...rows.map((r) => r.amount));
  return (
    <section className="card breakdown">
      <h2>{title}</h2>
      <small>
        {units
          ? "Unidades e valor bruto antes do desconto"
          : "Pedidos concluídos e valor final"}
      </small>
      {!rows.length && <p className="empty">Sem vendas neste período.</p>}
      {rows.map((r) => (
        <div key={r.name} className="bucket">
          <div className="row spread">
            <span>
              {daily
                ? r.name.split("-").reverse().join("/")
                : units
                  ? r.name
                  : (labels[r.name] ?? r.name)}{" "}
              <small>
                · {r.count}{" "}
                {units ? "un." : r.count === 1 ? "pedido" : "pedidos"}
              </small>
            </span>
            <b>{money(r.amount)}</b>
          </div>
          <div className="meter">
            <div style={{ width: (100 * r.amount) / max + "%" }} />
          </div>
        </div>
      ))}
    </section>
  );
}

export function Sales() {
  const [range, setRange] = useState(() => period(7));
  const [filter, setFilter] = useState(range);
  const [data, setData] = useState<Report>();
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    setData(undefined);
    setError("");
    api<Report>("admin/sales?" + new URLSearchParams(range))
      .then((r) => {
        if (live) setData(r);
      })
      .catch((e) => {
        if (live) setError(message(e));
      });
    return () => {
      live = false;
    };
  }, [range]);
  const stats = data
    ? [
        { name: "Vendas concluídas", value: money(data.total), Icon: Wallet },
        {
          name: "Recebimento confirmado",
          value: money(data.received),
          Icon: CheckCircle2,
        },
        {
          name: "Ticket médio",
          value: money(
            data.completed ? Math.round(data.total / data.completed) : 0,
          ),
          Icon: CircleDollarSign,
        },
        {
          name: "Pedidos concluídos",
          value: data.completed,
          Icon: ReceiptText,
        },
      ]
    : [];
  return (
    <section className="sales">
      <h1>Relatórios de vendas</h1>
      <p>
        Pedidos por data de criação, no horário de São Paulo. Apenas pedidos
        concluídos entram no valor de vendas.
      </p>
      <form
        className="row spread sales-period"
        onSubmit={(e) => {
          e.preventDefault();
          setRange({ ...filter });
        }}
      >
        <div className="row">
          {[1, 7, 30].map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={
                range.start === period(n).start && range.end === period(n).end
              }
              onClick={() => {
                const p = period(n);
                setFilter(p);
                setRange(p);
              }}
            >
              {n === 1 ? "Hoje" : n + " dias"}
            </button>
          ))}
        </div>
        <div className="row">
          <label>
            De
            <input
              required
              type="date"
              value={filter.start}
              onChange={(e) => setFilter({ ...filter, start: e.target.value })}
            />
          </label>
          <label>
            Até
            <input
              required
              type="date"
              value={filter.end}
              min={filter.start}
              onChange={(e) => setFilter({ ...filter, end: e.target.value })}
            />
          </label>
          <button className="primary">
            <RefreshCw />
            Atualizar
          </button>
        </div>
      </form>
      <ErrorText text={error} />
      {!error && !data && <p>Carregando vendas…</p>}
      {data && (
        <>
          <div className="stats">
            {stats.map(({ name, value, Icon }) => (
              <div key={name} className="card row">
                <span className="symbol">
                  <Icon />
                </span>
                <div>
                  <small>{name}</small>
                  <strong>{value}</strong>
                </div>
              </div>
            ))}
          </div>
          {data.cancelledReceived > 0 && (
            <p className="note">
              Confira {money(data.cancelledReceived)} em pedidos cancelados após
              o registro de recebimento. O sistema não processa estornos.
            </p>
          )}
          <div className="report-grid">
            <section className="card breakdown">
              <h2>Resumo do período</h2>
              <small>
                {range.start.split("-").reverse().join("/")} a{" "}
                {range.end.split("-").reverse().join("/")}
              </small>
              <div className="bill">
                <p className="row spread">
                  Pedidos recebidos <b>{data.placed}</b>
                </p>
                <p className="row spread">
                  Em aberto{" "}
                  <b>{data.placed - data.cancelled - data.completed}</b>
                </p>
                <p className="row spread">
                  Cancelados <b>{data.cancelled}</b>
                </p>
              </div>
              <div className="bill">
                <p className="row spread">
                  Produtos{" "}
                  <b>{money(data.total - data.freight + data.discounts)}</b>
                </p>
                <p className="row spread">
                  Fretes <b>{money(data.freight)}</b>
                </p>
                <p className="row spread">
                  Descontos <b>− {money(data.discounts)}</b>
                </p>
                <p className="row spread">
                  Total das vendas <b>{money(data.total)}</b>
                </p>
                <p className="row spread">
                  Recebimento a confirmar{" "}
                  <b>{money(data.total - data.received)}</b>
                </p>
              </div>
            </section>
            <Breakdown title="Vendas por dia" rows={data.days} daily />
            <Breakdown title="Formas de pagamento" rows={data.payments} />
            <Breakdown title="Entregas e retiradas" rows={data.modes} />
            <Breakdown
              title="Produtos mais vendidos"
              rows={data.products}
              units
            />
          </div>
        </>
      )}
    </section>
  );
}
