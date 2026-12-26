import { FormEvent, useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ChefHat,
  Check,
  Clock3,
  Bike,
} from "lucide-react";
import { api, message } from "../lib/food";
import { Brand, ErrorText } from "./shared";

export function Login({ refresh }: { refresh: () => void }) {
  const [error, setError] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  async function enter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      await api(
        "session",
        "POST",
        Object.fromEntries(new FormData(e.currentTarget)),
      );
      refresh();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login">
      <section className="pitch">
        <Brand />
        <div className="intro">
          <span className="eyebrow">GESTÃO PARA RESTAURANTES</span>
          <h1>
            Do pedido
            <br />à <em>entrega.</em>
          </h1>
          <p>Acompanhe o balcão, a cozinha e as entregas em um só painel.</p>
        </div>
        <div className="preview" aria-hidden="true">
          <div className="sample">
            <div className="row spread">
              <b>#0042</b>
              <span className="badge DELIVERY">
                <Bike />
                Entrega
              </span>
            </div>
            <div className="lines">
              <div className="row">
                <b>2×</b>Frango grelhado
              </div>
              <div className="row">
                <b>1×</b>Suco de laranja
              </div>
            </div>
            <div className="row spread">
              <small className="row">
                <Clock3 />
                Para 12:45
              </small>
              <b>R$ 68,80</b>
            </div>
          </div>
          <div className="floating cook row">
            <ChefHat />
            Em preparo
          </div>
          <div className="floating done row">
            <Check />
            Pedido pronto
          </div>
        </div>
      </section>
      <section className="access">
        <Brand />
        <form className="stack" onSubmit={enter}>
          <h1>Entrar no painel</h1>
          <p>Use a conta do seu estabelecimento.</p>
          <label>
            E-mail
            <div className="field row">
              <Mail />
              <input
                autoComplete="username"
                type="email"
                name="email"
                defaultValue="loja@axyon.test"
                required
              />
            </div>
          </label>
          <label>
            Senha
            <div className="field row">
              <LockKeyhole />
              <input
                autoComplete="current-password"
                placeholder="Digite sua senha"
                type={show ? "text" : "password"}
                name="password"
                required
              />
              <button
                className="icon"
                type="button"
                aria-label={show ? "Ocultar senha" : "Mostrar senha"}
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
          <ErrorText text={error} />
          <button className="primary" disabled={busy}>
            {busy ? "Entrando…" : "Entrar"} <ArrowRight />
          </button>
          <div className="demo">
            <strong>Ambiente de demonstração</strong>
            <p>
              A senha local está no campo DEMO_PASSWORD do arquivo .env do
              projeto.
            </p>
            <a href="/sabor-da-casa">
              Ver cardápio do cliente <ArrowRight />
            </a>
          </div>
        </form>
      </section>
    </main>
  );
}
