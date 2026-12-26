export type Product = {
  id: number;
  name: string;
  description: string;
  price: number;
};
export type Menu = {
  slug: string;
  name: string;
  deliveryFee: number;
  paused: boolean;
  products: Product[];
  slots: { time: number; left: number }[];
};
export type Mode = "DELIVERY" | "PICKUP";
export const stages = {
  NEW: "Novos pedidos",
  PREPARING: "Em preparo",
  READY: "Prontos",
  OUT_FOR_DELIVERY: "Em entrega",
  COMPLETED: "Concluídos",
  CANCELLED: "Cancelados",
};
export type Stage = keyof typeof stages;
export type Tracking = {
  id: number;
  mode: Mode;
  slot: number;
  stage: Stage;
  total: number;
  items: {
    productId: number;
    name: string;
    unitPrice: number;
    quantity: number;
  }[];
};
export type Ticket = Tracking & {
  token: string;
  customer: string;
  address: string;
  note: string;
  created: number;
};
export type Dashboard = { menu: Menu; capacity: number; orders: Ticket[] };
export const money = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const hour = (time: number) =>
  new Date(time).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  });
export const date = (time: number) =>
  new Date(time).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
export const modes = { DELIVERY: "Entrega", PICKUP: "Retirada" };
export const number = (id: number) => "#" + String(id).padStart(4, "0");
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await fetch("/api/v1/" + path, {
    method,
    cache: "no-store",
    headers: { "Content-Type": "application/json", "X-Axyon": "1" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok) {
    const details = await response.json().catch(() => null);
    throw new ApiError(
      response.status,
      details?.error ||
        "Não foi possível concluir a operação. Tente novamente.",
    );
  }
  return response.status === 204 ? (undefined as T) : response.json();
}
export function message(e: unknown) {
  return e instanceof ApiError
    ? e.message
    : "Não foi possível conectar ao servidor.";
}
