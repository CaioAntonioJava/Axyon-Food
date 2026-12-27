"use client";
import { useEffect, useRef } from "react";
import { Utensils, X } from "lucide-react";
import { money, Tracking, payments } from "../lib/food";

export function Receipt({ order }: { order: Tracking }) {
  const b = order.bill;
  if (!b) return null;
  return (
    <div className="bill receipt">
      <p className="row spread">
        Subtotal<span>{money(b.subtotal)}</span>
      </p>
      {order.mode === "DELIVERY" && (
        <p className="row spread">
          Frete {b.neighborhood}
          <span>{money(b.freight)}</span>
        </p>
      )}
      {b.discount > 0 && (
        <p className="row spread saving">
          Cupom {b.coupon}
          <span>− {money(b.discount)}</span>
        </p>
      )}
      <h3 className="row spread">
        Total<span>{money(order.total)}</span>
      </h3>
      <p className="row spread">
        {b.payment === "UNKNOWN"
          ? "Pagamento não informado"
          : payments[b.payment]}
        <span>
          {b.received
            ? "Recebido"
            : order.stage === "CANCELLED"
              ? "Cancelado"
              : "A receber"}
        </span>
      </p>
      {b.tendered !== null && (
        <p className="row spread">
          Troco para {money(b.tendered)}
          <b>{money(b.change)}</b>
        </p>
      )}
    </div>
  );
}

export function Brand() {
  return (
    <div className="brand">
      <span>
        <Utensils size={23} />
      </span>
      Axyon<strong>Food</strong>
    </div>
  );
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: React.ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.stopPropagation();
        close();
      }}
    >
      <div className="row spread dialog-title">
        <h2>{title}</h2>
        <button className="icon" aria-label="Fechar" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Lines({
  order,
  prices = false,
}: {
  order: Tracking;
  prices?: boolean;
}) {
  return (
    <div className="lines">
      {order.items.map((i) => (
        <div className="row" key={i.productId + "-" + i.lineNo}>
          <b>{i.quantity}×</b>
          <span>
            {i.name}
            {i.details && <small className="line-spec">{i.details}</small>}
          </span>
          {prices && <small>{money(i.unitPrice * i.quantity)}</small>}
        </div>
      ))}
    </div>
  );
}
export function ErrorText({ text }: { text: string }) {
  return text ? (
    <p className="error" role="alert">
      {text}
    </p>
  ) : null;
}
