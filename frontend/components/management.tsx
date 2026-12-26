"use client";
import { FormEvent, useState, useEffect, useCallback } from "react";
import {
  Plus,
  Search,
  Pencil,
  Tags,
  QrCode,
  Users,
  Trash2,
  LockKeyhole,
  Utensils,
} from "lucide-react";
import { api, cents, message, money, Product, Staff, roles } from "../lib/food";
import { ErrorText, Modal } from "./shared";
import { OptionsEditor, PhotoField } from "./customize";
import { imageUrl } from "../lib/food";

type ManagementProps = {
  catalog: boolean;
  share: () => void;
  refresh: () => void;
};
type Entry = Product | Staff;

export function Management({ catalog, share, refresh }: ManagementProps) {
  const path = catalog ? "admin/products" : "admin/team";
  const [rows, setRows] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [edit, setEdit] = useState<Entry | null>();
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const title = catalog ? "Cardápio" : "Equipe";
  const action = catalog ? "Novo produto" : "Novo usuário";
  const load = useCallback(async () => {
    try {
      setRows(await api<Entry[]>(path));
    } catch (e) {
      setError(message(e));
    } finally {
      setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    load();
  }, [load]);
  function open(row: Entry | null | undefined) {
    setEdit(row);
    setError("");
    setFeedback("");
  }
  async function persist(method: string, body?: unknown) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api(path + (edit ? "/" + edit.id : ""), method, body);
      open(undefined);
      setFeedback(
        method === "DELETE"
          ? "Produto excluído."
          : catalog
            ? "Produto salvo."
            : "Acesso atualizado.",
      );
      setFilter("");
      setQuery("");
      await load();
      refresh();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const body = Object.fromEntries(form);
    persist(
      edit ? "PUT" : "POST",
      catalog
        ? {
            ...body,
            price: cents(form.get("price")),
            available: form.has("available"),
            options: JSON.parse(String(form.get("options"))),
          }
        : { ...body, enabled: form.has("enabled") },
    );
  }
  const categories = Array.from(
    new Set(rows.flatMap((r) => ("price" in r ? [r.category] : []))),
  );
  const filters = catalog ? categories : Object.values(roles);
  const visible = rows.filter((r) => {
    const label = "price" in r ? r.category : roles[r.role];
    const text = [r.name, label, "price" in r ? r.description : r.email]
      .join(" ")
      .toLowerCase();
    return (
      (!filter || filter === label) && text.includes(query.trim().toLowerCase())
    );
  });
  const products = rows.filter((r): r is Product => "price" in r);
  function isActive(r: Entry) {
    return "price" in r
      ? r.available &&
          r.options.combo.every((c) =>
            products.some((p) => p.id === c.productId && p.available),
          )
      : r.enabled;
  }
  const count = rows.filter(isActive).length;
  return (
    <section className="management">
      <div className="row spread title">
        <div>
          <h1>{title}</h1>
          <p>
            {catalog
              ? "Organize os produtos e escolha o que aparece para os clientes."
              : "Controle quem pode acessar sua loja e quais ações cada pessoa pode realizar."}
          </p>
        </div>
        <div className="row">
          {catalog && (
            <button onClick={share}>
              <QrCode />
              Compartilhar
            </button>
          )}
          <button className="primary" onClick={() => open(null)}>
            <Plus />
            {action}
          </button>
        </div>
      </div>
      {edit === undefined && <ErrorText text={error} />}
      {feedback && (
        <p role="status" className="success">
          {feedback}
        </p>
      )}
      <div className="card management-list">
        <div className="toolbar row spread">
          <h3 className="row">
            {catalog ? <Tags /> : <Users />}
            {catalog ? "Disponíveis" : "Ativos"} · {count} de {rows.length}
          </h3>
          <div className="row tools">
            <div className="field row">
              <Search />
              <input
                value={query}
                aria-label="Buscar"
                placeholder={
                  catalog ? "Buscar produto" : "Buscar nome ou e-mail"
                }
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <select
              aria-label={catalog ? "Categoria" : "Perfil"}
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">
                {catalog ? "Todas as categorias" : "Todos os perfis"}
              </option>
              {filters.map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </div>
        </div>
        {loading ? (
          <p>Carregando…</p>
        ) : !visible.length ? (
          <div className="empty">
            {catalog ? <Utensils /> : <Users />}
            <h3>
              {rows.length ? "Nenhum resultado" : "Cadastre o primeiro produto"}
            </h3>
            <p>
              {rows.length
                ? "Tente outro nome ou filtro."
                : "Os produtos disponíveis aparecem no cardápio da loja assim que você salva."}
            </p>
          </div>
        ) : (
          visible.map((r) => {
            const product = "price" in r;
            const active = isActive(r);
            const owner = !product && r.role === "OWNER";
            return (
              <article key={r.id} className="management-row">
                <div>
                  {product && r.photo && (
                    <img className="thumbnail" alt="" src={imageUrl(r.photo)} />
                  )}
                  <h3>{r.name}</h3>
                  <p>{product ? r.description : r.email}</p>
                  {product && r.options.combo.length > 0 && (
                    <small>
                      Combo
                      {r.available && !active ? " · Componente pausado" : ""}
                    </small>
                  )}
                </div>
                <span className="group">
                  {product ? r.category : roles[r.role]}
                </span>
                {product && <b>{money(r.price)}</b>}
                <span className={"badge " + (active ? "open" : "paused")}>
                  <i />
                  {product
                    ? active
                      ? "Disponível"
                      : "Pausado"
                    : active
                      ? "Ativo"
                      : "Suspenso"}
                </span>
                {owner ? (
                  <small className="row">
                    <LockKeyhole />
                    Você
                  </small>
                ) : (
                  <button
                    aria-label={"Editar " + r.name}
                    onClick={() => open(r)}
                  >
                    <Pencil />
                    Editar
                  </button>
                )}
              </article>
            );
          })
        )}
      </div>
      {!catalog && (
        <div className="permissions">
          <div>
            <b>Titular</b>
            <p>Gerencia a loja, o cardápio e os acessos da equipe.</p>
          </div>
          <div>
            <b>Balcão</b>
            <p>
              Lança, aceita, cancela e conclui pedidos. Acompanha entregas e
              histórico.
            </p>
          </div>
          <div>
            <b>Cozinha</b>
            <p>
              Consulta os itens e observações da fila e marca pedidos como
              prontos.
            </p>
          </div>
        </div>
      )}
      {edit !== undefined && (
        <Modal
          title={
            edit ? (catalog ? "Editar produto" : "Editar usuário") : action
          }
          close={() => {
            if (!busy) open(undefined);
          }}
        >
          <form onSubmit={save} className="stack">
            {catalog ? (
              <ProductFields
                products={products}
                product={edit as Product | null}
                categories={categories}
              />
            ) : (
              <StaffFields member={edit as Staff | null} />
            )}
            <ErrorText text={error} />
            <button disabled={busy} className="primary">
              {busy ? "Salvando…" : "Salvar"}
            </button>
            {edit && catalog && (
              <button
                className="danger"
                disabled={busy}
                type="button"
                onClick={() => {
                  if (
                    confirm(
                      "Excluir " +
                        edit.name +
                        " do cardápio? Os pedidos existentes serão mantidos.",
                    )
                  )
                    persist("DELETE");
                }}
              >
                <Trash2 />
                Excluir produto
              </button>
            )}
          </form>
        </Modal>
      )}
    </section>
  );
}
function ProductFields({
  products,
  product,
  categories,
}: {
  product: Product | null;
  products: Product[];
  categories: string[];
}) {
  return (
    <>
      <label>
        Nome do produto
        <input
          name="name"
          defaultValue={product?.name}
          maxLength={100}
          required
          placeholder="Ex. Bife à parmegiana"
        />
      </label>
      <label>
        Categoria
        <input
          list="categories"
          name="category"
          maxLength={60}
          required
          defaultValue={product?.category}
          placeholder="Escolha ou digite uma categoria"
        />
      </label>
      <datalist id="categories">
        {categories.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <label>
        Descrição
        <textarea
          rows={3}
          name="description"
          defaultValue={product?.description}
          maxLength={300}
          placeholder="Ingredientes, tamanho e acompanhamentos"
        />
      </label>
      <label>
        Preço (R$)
        <input
          name="price"
          type="number"
          required
          step="0.01"
          min="0.01"
          max="8000"
          defaultValue={product ? (product.price / 100).toFixed(2) : ""}
          placeholder="0,00"
        />
      </label>
      <label className="row">
        <input
          type="checkbox"
          name="available"
          defaultChecked={product?.available ?? true}
        />
        Disponível no cardápio
      </label>
      <PhotoField
        name="photo"
        label="Foto do produto"
        current={product?.photo}
      />
      <OptionsEditor product={product} products={products} />
    </>
  );
}
function StaffFields({ member }: { member: Staff | null }) {
  return (
    <>
      <label>
        Nome
        <input
          name="name"
          required
          maxLength={80}
          defaultValue={member?.name}
        />
      </label>
      <label>
        E-mail
        <input
          name="email"
          type="email"
          required
          maxLength={180}
          defaultValue={member?.email}
        />
      </label>
      <label>
        Perfil
        <select name="role" defaultValue={member?.role ?? "COUNTER"}>
          <option value="COUNTER">Balcão</option>
          <option value="KITCHEN">Cozinha</option>
        </select>
      </label>
      <label>
        {member ? "Nova senha (opcional)" : "Senha"}
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={12}
          maxLength={72}
          required={!member}
          placeholder="Pelo menos 12 caracteres"
        />
      </label>
      <label className="row">
        <input
          type="checkbox"
          name="enabled"
          defaultChecked={member?.enabled ?? true}
        />
        Acesso ativo
      </label>
      {member && (
        <small>
          Ao salvar, o usuário precisará entrar novamente. Desmarque o acesso
          para suspendê-lo.
        </small>
      )}
    </>
  );
}
