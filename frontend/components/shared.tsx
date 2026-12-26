"use client";
import { useEffect, useRef } from "react";
import { Utensils, X } from "lucide-react";
import { money, Tracking } from "../lib/food";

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
