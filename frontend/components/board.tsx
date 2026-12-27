import {
  Clock3,
  ShoppingBag,
  Bike,
  Ellipsis,
  ArrowRight,
  Search,
  ReceiptText,
  ChefHat,
  CircleCheck,
  Wallet,
  Inbox,
} from "lucide-react";
import { useState } from "react";
import {
  date,
  hour,
  money,
  modes,
  number,
  Stage,
  stages,
  Ticket,
} from "../lib/food";
import { Lines } from "./shared";

const lanes: Record<string, Stage[]> = {
  Pedidos: ["NEW", "PREPARING", "READY"],
  Cozinha: ["PREPARING", "READY"],
  Entregas: ["READY", "OUT_FOR_DELIVERY"],
  Histórico: ["COMPLETED", "CANCELLED"],
};
type Actions = {
  kitchen: boolean;
  details: (o: Ticket) => void;
  advance: (o: Ticket) => void;
  busy: boolean;
};
function Card({
  order: o,
  details,
  advance,
  busy,
  kitchen,
}: Actions & { order: Ticket }) {
  const elapsed = Math.max(0, Math.floor((Date.now() - o.created) / 60000));
  const actions = {
    NEW: "Aceitar pedido",
    PREPARING: "Marcar como pronto",
    READY: kitchen
      ? ""
      : o.mode === "DELIVERY"
        ? "Enviar para entrega"
        : "Concluir retirada",
    OUT_FOR_DELIVERY: "Concluir entrega",
    COMPLETED: "",
    CANCELLED: "",
  };
  return (
    <article className="card ticket">
      <div className="row spread">
        <h3>{number(o.id)}</h3>
        <small className="row">
          <Clock3 />
          {elapsed >= 1440 ? date(o.created) : elapsed + " min"}
        </small>
      </div>
      <div className="row spread customer">
        <b>{o.customer}</b>
        <span className={"badge " + o.mode}>
          {o.mode === "PICKUP" ? <ShoppingBag /> : <Bike />}
          {modes[o.mode]}
        </span>
      </div>
      <Lines order={o} />
      {o.note && <p className="note">{o.note}</p>}
      <div className="row spread">
        <small>
          Para{" "}
          {date(o.slot) !== date(Date.now())
            ? date(o.slot).slice(0, 5) + " às "
            : ""}
          {hour(o.slot)}
        </small>
        {!kitchen && <b>{money(o.total)}</b>}
      </div>
      <div className="row actions">
        {actions[o.stage] && (
          <button
            className={o.stage === "NEW" ? "primary" : ""}
            disabled={busy}
            onClick={() => advance(o)}
          >
            {actions[o.stage]}
            <ArrowRight />
          </button>
        )}
        <button
          aria-label={"Detalhes " + number(o.id)}
          onClick={() => details(o)}
        >
          {actions[o.stage] ? <Ellipsis /> : "Ver detalhes"}
        </button>
      </div>
    </article>
  );
}
export function Board({
  orders,
  view,
  ...actions
}: Actions & { orders: Ticket[]; view: string }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const today = orders.filter(
    (o) => date(o.created) === date(Date.now()) && o.stage !== "CANCELLED",
  );
  const stats = [
    { title: "Pedidos hoje", value: today.length, Icon: ReceiptText },
    {
      title: "Em preparo",
      value: orders.filter((o) => o.stage === "PREPARING").length,
      Icon: ChefHat,
    },
    {
      title: "Prontos",
      value: orders.filter((o) => o.stage === "READY").length,
      Icon: CircleCheck,
    },
    {
      title: "Total em pedidos hoje",
      value: money(today.reduce((sum, o) => sum + o.total, 0)),
      Icon: Wallet,
    },
  ];
  const filtered = orders.filter(
    (o) =>
      (view === "Entregas"
        ? o.mode === "DELIVERY"
        : !filter || o.mode === filter) &&
      (number(o.id) + " " + o.customer)
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      {!actions.kitchen && (
        <div className="stats">
          {stats.map(({ title, value, Icon }) => (
            <div key={title} className="card row">
              <span className="symbol">
                <Icon />
              </span>
              <div>
                <small>{title}</small>
                <strong>{value}</strong>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="toolbar row spread">
        <div className="field row">
          <Search />
          <input
            value={query}
            placeholder="Buscar pedido ou cliente"
            aria-label="Buscar pedido ou cliente"
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {view !== "Entregas" && (
          <select
            aria-label="Modalidade"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="">Todos os tipos</option>
            <option value="DELIVERY">Entrega</option>
            <option value="PICKUP">Retirada</option>
          </select>
        )}
      </div>
      <div className="board">
        {lanes[view].map((stage) => {
          const list = filtered.filter((o) => o.stage === stage);
          return (
            <section key={stage} className={"lane " + stage}>
              <h3 className="row">
                <i />
                {stages[stage]} <span>{list.length}</span>
              </h3>
              {list.map((o) => (
                <Card order={o} key={o.id} {...actions} />
              ))}
              {!list.length && (
                <div className="empty">
                  <Inbox />
                  <p>Nenhum pedido</p>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
