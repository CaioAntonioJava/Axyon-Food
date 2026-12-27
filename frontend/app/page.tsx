"use client";
import { useCallback, useEffect, useRef, useState, FormEvent } from "react";
import {
  Store,
  LayoutDashboard,
  ChefHat,
  Bike,
  History,
  BookOpen,
  Settings,
  Plus,
  LogOut,
  ExternalLink,
  Copy,
  Check,
  Users,
  CalendarClock,
  ChartNoAxesCombined,
  Menu,
  X,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  api,
  roles,
  cents,
  ApiError,
  Dashboard,
  date,
  hour,
  message,
  modes,
  money,
  number,
  stages,
  Ticket,
} from "../lib/food";
import { Login } from "../components/login";
import { Brand, ErrorText, Lines, Modal, Receipt } from "../components/shared";
import { RulesPanel } from "../components/rules";
import { Sales } from "../components/sales";
import { Board } from "../components/board";
import { Checkout } from "../components/checkout";
import { Management } from "../components/management";
import { Branding } from "../components/customize";

function Share({ slug }: { slug: string }) {
  const url = location.origin + "/" + slug;
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="stack share">
      <QRCodeSVG value={url} size={180} marginSize={2} />
      <p>Este endereço local funciona apenas neste computador.</p>
      <a href={url} target="_blank" rel="noreferrer">
        Abrir cardápio <ExternalLink />
      </a>
      <button
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          } catch {
            setError(url);
          }
        }}
      >
        {copied ? (
          <>
            <Check />
            Copiado
          </>
        ) : (
          <>
            <Copy />
            Copiar link
          </>
        )}
      </button>
      <ErrorText text={error} />
    </div>
  );
}
const links = [
  ["Pedidos", LayoutDashboard],
  ["Cozinha", ChefHat],
  ["Entregas", Bike],
  ["Histórico", History],
  ["Cardápio", BookOpen],
  ["Equipe", Users],
  ["Atendimento", CalendarClock],
  ["Relatórios", ChartNoAxesCombined],
  ["Configurações", Settings],
] as const;
export default function Home() {
  const [data, setData] = useState<Dashboard>();
  const [login, setLogin] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [view, setView] = useState("Pedidos");
  const [modal, setModal] = useState("");
  const [selected, setSelected] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [sync, setSync] = useState(0);
  const request = useRef(0);
  const tenant = useRef<string | undefined>(undefined);
  function reset() {
    tenant.current = undefined;
    setExpanded(false);
    request.current++;
    setLogin(true);
    setData(undefined);
    setModal("");
    setView("Pedidos");
    setError("");
    setActionError("");
  }
  const refresh = useCallback(async () => {
    const id = ++request.current;
    try {
      const dashboard = await api<Dashboard>("admin/dashboard");
      if (request.current !== id) return;
      const scope = dashboard.user.restaurantId + ":" + dashboard.user.role;
      if (tenant.current !== scope) {
        setModal("");
        setSelected(undefined);
        setView(
          dashboard.user.role === "KITCHEN"
            ? "Cozinha"
            : dashboard.user.role === "OWNER" && !dashboard.menu.products.length
              ? "Cardápio"
              : "Pedidos",
        );
        tenant.current = scope;
      }
      setData(dashboard);
      setLogin(false);
      setError("");
      setSync(Date.now());
    } catch (e) {
      if (request.current !== id) return;
      if (e instanceof ApiError && e.status === 401) reset();
      else setError(message(e));
    }
  }, []);
  useEffect(() => {
    if (login) return;
    refresh();
    const timer = setInterval(refresh, 5000);
    return () => clearInterval(timer);
  }, [login, refresh]);
  function open(name: string) {
    setModal(name);
    setActionError("");
  }
  async function mutate(path: string, method: string, body?: unknown) {
    if (busy) return;
    setBusy(true);
    try {
      await api(path, method, body);
      if (path === "session") {
        reset();
        return;
      }
      open("");
      await refresh();
    } catch (e) {
      setActionError(message(e));
      await refresh();
    } finally {
      setBusy(false);
    }
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    mutate("admin/settings", "PUT", {
      logo: form.get("logo"),
      accent: form.get("accent"),
      tagline: form.get("tagline"),
      capacity: Number(form.get("capacity")),
      deliveryFee: cents(form.get("deliveryFee")),
      name: form.get("name"),
      paused: form.has("paused"),
    });
  }
  function advance(o: Ticket, cancel = false) {
    if (!cancel || confirm("Cancelar o pedido " + number(o.id) + "?"))
      mutate("admin/orders/" + o.id, "PATCH", { expected: o.stage, cancel });
  }
  if (login) return <Login refresh={() => setLogin(false)} />;
  if (!data)
    return (
      <main className="public">
        <Brand />
        <p>{error || "Carregando painel…"}</p>
      </main>
    );
  const { menu, orders, user } = data;
  const owner = user.role === "OWNER";
  const kitchen = user.role === "KITCHEN";
  const ticket = orders.find((o) => o.id === selected);
  return (
    <div className="dashboard">
      <aside className={expanded ? "expanded" : ""}>
        <Brand />
        <button
          className="nav-toggle"
          aria-expanded={expanded}
          aria-controls="navigation"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <X /> : <Menu />} Menu
        </button>
        <nav id="navigation">
          {links.map(
            ([name, Icon], i) =>
              (owner ||
                (!kitchen && i < 4) ||
                (kitchen && name === "Cozinha")) && (
                <div key={name}>
                  {(i === 0 || i === 4) && (
                    <small>{i === 0 ? "OPERAÇÃO" : "GESTÃO"}</small>
                  )}
                  <button
                    className={name === view ? "active" : ""}
                    onClick={() => {
                      setExpanded(false);
                      if (name === "Configurações") open(name);
                      else setView(name);
                    }}
                  >
                    <Icon />
                    {name}
                  </button>
                </div>
              ),
          )}
        </nav>
        <div className="profile row">
          <span className="avatar">
            {user.name
              .split(" ")
              .map((w) => w[0])
              .slice(0, 2)
              .join("")}
          </span>
          <div>
            {user.name}
            <small>{roles[user.role]}</small>
          </div>
        </div>
        <button onClick={() => mutate("session", "DELETE")}>
          <LogOut />
          Sair
        </button>
      </aside>
      <div className="workspace">
        <header className="row spread">
          <b className="row">
            <Store />
            {menu.name}
          </b>
          <div className="row">
            <small>Atualizado às {hour(sync)}</small>
            <button
              className={
                "badge " + (menu.paused || !menu.openNow ? "paused" : "open")
              }
              disabled={!owner}
              onClick={() => open("Configurações")}
            >
              <i />
              {menu.paused
                ? "Loja pausada"
                : menu.openNow
                  ? "Loja aberta"
                  : "Fora do horário"}
            </button>
          </div>
        </header>
        <main>
          {owner && view === "Atendimento" ? (
            <RulesPanel key={user.restaurantId} refresh={refresh} />
          ) : owner && view === "Relatórios" ? (
            <Sales key={user.restaurantId} />
          ) : owner && (view === "Cardápio" || view === "Equipe") ? (
            <Management
              key={view + user.restaurantId}
              catalog={view === "Cardápio"}
              share={() => open("Compartilhar cardápio")}
              refresh={refresh}
            />
          ) : (
            <>
              <div className="row spread title">
                <div>
                  <h1>{view === "Pedidos" ? "Painel de pedidos" : view}</h1>
                  <p>
                    {new Date(sync).toLocaleDateString("pt-BR", {
                      dateStyle: "full",
                      timeZone: "America/Sao_Paulo",
                    })}
                  </p>
                </div>
                {!kitchen && (
                  <button
                    className="primary"
                    onClick={() => open("Novo pedido")}
                  >
                    <Plus /> Novo pedido
                  </button>
                )}
              </div>
              <ErrorText text={error || (!modal ? actionError : "")} />
              <Board
                kitchen={kitchen}
                key={view}
                orders={orders}
                view={view}
                busy={busy}
                advance={advance}
                details={(o) => {
                  setSelected(o.id);
                  open("Pedido " + number(o.id));
                }}
              />
            </>
          )}
          <small>Demonstração local · Use apenas dados fictícios</small>
        </main>
      </div>
      {modal && (
        <Modal title={modal} close={() => open("")}>
          <ErrorText text={actionError} />
          {modal === "Compartilhar cardápio" ? (
            <Share slug={menu.slug} />
          ) : modal === "Novo pedido" ? (
            <Checkout
              menu={menu}
              reload={refresh}
              onPlaced={() => {
                open("");
                setView("Pedidos");
                refresh();
              }}
            />
          ) : modal === "Configurações" ? (
            <form className="stack" onSubmit={save}>
              <label>
                Nome do restaurante
                <input
                  name="name"
                  required
                  maxLength={100}
                  defaultValue={menu.name}
                />
              </label>
              <label>
                Taxa de entrega (R$)
                <input
                  name="deliveryFee"
                  type="number"
                  min="0"
                  max="1000"
                  step="0.01"
                  required
                  defaultValue={(menu.deliveryFee / 100).toFixed(2)}
                />
              </label>
              <label>
                Pedidos por intervalo de 15 minutos
                <input
                  type="number"
                  required
                  min="1"
                  max="100"
                  name="capacity"
                  defaultValue={data.capacity}
                />
              </label>
              <label className="row">
                <input
                  type="checkbox"
                  name="paused"
                  defaultChecked={menu.paused}
                />
                Pausar novos pedidos
              </label>
              <Branding menu={menu} />
              <button disabled={busy} className="primary">
                Salvar
              </button>
            </form>
          ) : (
            ticket && (
              <div className="stack">
                <h3>{ticket.customer}</h3>
                <p>
                  {modes[ticket.mode]} · {date(ticket.slot)} às{" "}
                  {hour(ticket.slot)} · {stages[ticket.stage]}
                </p>
                {ticket.address && <p>{ticket.address}</p>}
                <Lines order={ticket} prices={!kitchen} />
                {ticket.note && <p className="note">{ticket.note}</p>}
                {!kitchen && (
                  <>
                    <Receipt order={ticket} />
                    {ticket.bill &&
                      !ticket.bill.received &&
                      ticket.stage !== "CANCELLED" && (
                        <button
                          disabled={busy}
                          className="primary"
                          onClick={() => {
                            if (
                              confirm(
                                "Confirma que recebeu " +
                                  money(ticket.total) +
                                  "?",
                              )
                            )
                              mutate(
                                "admin/orders/" + ticket.id + "/receipt",
                                "PUT",
                              );
                          }}
                        >
                          Confirmar recebimento
                        </button>
                      )}
                    {ticket.bill?.received && ticket.stage === "CANCELLED" && (
                      <p className="note">
                        Verifique o estorno deste pagamento.
                      </p>
                    )}
                    <a
                      href={"/acompanhar?t=" + ticket.token}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Acompanhar pedido <ExternalLink />
                    </a>
                    {!["COMPLETED", "CANCELLED"].includes(ticket.stage) && (
                      <button
                        disabled={busy}
                        className="danger"
                        onClick={() => advance(ticket, true)}
                      >
                        Cancelar pedido
                      </button>
                    )}
                  </>
                )}
              </div>
            )
          )}
        </Modal>
      )}
    </div>
  );
}
