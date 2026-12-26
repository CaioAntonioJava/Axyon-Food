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
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  api,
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
import { Brand, ErrorText, Lines, Modal } from "../components/shared";
import { Board } from "../components/board";
import { Checkout } from "../components/checkout";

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
  ["Configurações", Settings],
] as const;
export default function Home() {
  const [data, setData] = useState<Dashboard>();
  const [login, setLogin] = useState(false);
  const [view, setView] = useState("Pedidos");
  const [modal, setModal] = useState("");
  const [selected, setSelected] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [sync, setSync] = useState(0);
  const request = useRef(0);
  function reset() {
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
      capacity: Number(form.get("capacity")),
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
  const { menu, orders } = data;
  const ticket = orders.find((o) => o.id === selected);
  return (
    <div className="dashboard">
      <aside>
        <Brand />
        <nav>
          {links.map(([name, Icon], i) => (
            <div key={name}>
              {(i === 0 || i === 4) && (
                <small>{i === 0 ? "OPERAÇÃO" : "GESTÃO"}</small>
              )}
              <button
                className={name === view ? "active" : ""}
                onClick={() => (i < 4 ? setView(name) : open(name))}
              >
                <Icon />
                {name}
              </button>
            </div>
          ))}
        </nav>
        <div className="profile row">
          <span className="avatar">
            {menu.name
              .split(" ")
              .map((w) => w[0])
              .slice(0, 2)
              .join("")}
          </span>
          <div>
            {menu.name}
            <small>Loja demo</small>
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
              className={"badge " + (menu.paused ? "paused" : "open")}
              onClick={() => open("Configurações")}
            >
              <i />
              {menu.paused ? "Loja pausada" : "Loja aberta"}
            </button>
          </div>
        </header>
        <main>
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
            <button className="primary" onClick={() => open("Novo pedido")}>
              <Plus /> Novo pedido
            </button>
          </div>
          <ErrorText text={error || (!modal ? actionError : "")} />
          <Board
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
          <small>Demonstração local · Use apenas dados fictícios</small>
        </main>
      </div>
      {modal && (
        <Modal title={modal} close={() => open("")}>
          <ErrorText text={actionError} />
          {modal === "Cardápio" ? (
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
                <Lines order={ticket} prices />
                {ticket.note && <p className="note">{ticket.note}</p>}
                <b>Total com frete {money(ticket.total)}</b>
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
              </div>
            )
          )}
        </Modal>
      )}
    </div>
  );
}
