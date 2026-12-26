"use client";
import { useEffect, useState } from "react";
import {
  api,
  date,
  hour,
  message,
  modes,
  money,
  number,
  Tracking,
} from "../../lib/food";
import { Brand, ErrorText, Lines } from "../../components/shared";
import { CheckCircle2 } from "lucide-react";

export default function Track() {
  const [order, setOrder] = useState<Tracking>();
  const [error, setError] = useState("");
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("t");
    if (!token) {
      setError("Link inválido.");
      return;
    }
    async function load() {
      try {
        setOrder(
          await api<Tracking>("public/track/" + encodeURIComponent(token!)),
        );
        setError("");
      } catch (e) {
        setError(message(e));
      }
    }
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, []);
  const labels = {
    NEW: "Pedido recebido",
    PREPARING: "Em preparo",
    READY: "Pedido pronto",
    OUT_FOR_DELIVERY: "Saiu para entrega",
    COMPLETED: "Pedido concluído",
    CANCELLED: "Pedido cancelado",
  };
  return (
    <main className="public tracking">
      <Brand />
      <ErrorText text={error} />
      {order && (
        <section className="card stack">
          <h2>Pedido {number(order.id)}</h2>
          <h1 aria-live="polite" className="row">
            {order.stage !== "CANCELLED" && <CheckCircle2 />}
            {labels[order.stage]}
          </h1>
          <p>
            {modes[order.mode]} · {date(order.slot)} às {hour(order.slot)}
          </p>
          <Lines order={order} prices />
          <h3 className="row spread">
            Total com frete <span>{money(order.total)}</span>
          </h3>
          <small>
            Guarde este link privado. A situação do pedido é atualizada
            automaticamente.
          </small>
        </section>
      )}
    </main>
  );
}
