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
import { api, message, cents } from "../lib/food";
import { Brand, ErrorText } from "./shared";

export function Login({ refresh }: { refresh: () => void }) {
  const [error, setError] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [signup, setSignup] = useState(false);
  const [slug, setSlug] = useState("");
  const [custom, setCustom] = useState(false);
  async function enter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      const form = new FormData(e.currentTarget);
      const values = Object.fromEntries(form);
      if (signup)
        await api("registrations", "POST", {
          ...values,
          deliveryFee: cents(form.get("deliveryFee")),
        });
      else await api("session", "POST", values);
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
        <form
          key={String(signup)}
          className={"stack " + (signup ? "registration" : "")}
          onSubmit={enter}
        >
          <h1>{signup ? "Cadastrar restaurante" : "Entrar no painel"}</h1>
          <p>
            {signup
              ? "Crie o acesso do titular da loja."
              : "Use a conta do seu estabelecimento."}
          </p>
          {signup && (
            <>
              <label>
                Nome do restaurante
                <input
                  name="restaurant"
                  required
                  maxLength={100}
                  placeholder="Ex. Cantina da Vila"
                  onChange={(e) => {
                    if (!custom)
                      setSlug(
                        e.target.value
                          .normalize("NFD")
                          .replace(/[\u0300-\u036f]/g, "")
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, "-")
                          .slice(0, 70)
                          .replace(/^-|-$/g, ""),
                      );
                  }}
                />
              </label>
              <label>
                Link do cardápio
                <div className="field row">
                  /
                  <input
                    name="slug"
                    required
                    value={slug}
                    onChange={(e) => {
                      setCustom(true);
                      setSlug(e.target.value.toLowerCase());
                    }}
                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    minLength={3}
                    maxLength={70}
                    title="Use letras minúsculas, números e hífens entre as palavras."
                  />
                </div>
              </label>
              <label>
                Taxa de entrega (R$)
                <input
                  required
                  name="deliveryFee"
                  type="number"
                  min="0"
                  max="1000"
                  step="0.01"
                  defaultValue="0.00"
                />
              </label>
              <label>
                Nome do titular
                <input
                  name="name"
                  autoComplete="name"
                  required
                  maxLength={80}
                />
              </label>
            </>
          )}
          <label>
            E-mail
            <div className="field row">
              <Mail />
              <input
                autoComplete="username"
                type="email"
                name="email"
                defaultValue={signup ? "" : "loja@axyon.test"}
                maxLength={180}
                required
              />
            </div>
          </label>
          <label>
            Senha
            <div className="field row">
              <LockKeyhole />
              <input
                autoComplete={signup ? "new-password" : "current-password"}
                placeholder={
                  signup ? "Pelo menos 12 caracteres" : "Digite sua senha"
                }
                minLength={signup ? 12 : 1}
                maxLength={72}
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
            {busy ? "Aguarde…" : signup ? "Criar restaurante" : "Entrar"}{" "}
            <ArrowRight />
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setSignup(!signup);
              setShow(false);
              setError("");
              setCustom(false);
              setSlug("");
            }}
          >
            {signup ? "Voltar ao login" : "Cadastrar restaurante"}
          </button>
          {!signup && (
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
          )}
        </form>
      </section>
    </main>
  );
}
