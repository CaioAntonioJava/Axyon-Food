export type Choice = { name: string; extra: number };
export type Part = { productId: number; quantity: number };
export type Options = {
  sizes: Choice[];
  extras: Choice[];
  limit: number;
  combo: Part[];
};
export const imageUrl = (id: string) => "/api/v1/public/photos/" + id;
export type Product = {
  id: number;
  name: string;
  description: string;
  price: number;
  category: string;
  available: boolean;
  photo: string | null;
  options: Options;
};
export type Menu = {
  openNow: boolean;
  service: Service;
  accent: string;
  logo: string | null;
  tagline: string;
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
  bill: Bill | null;
  id: number;
  mode: Mode;
  slot: number;
  stage: Stage;
  total: number;
  items: {
    details: string;
    lineNo: number;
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
export const roles = {
  OWNER: "Titular",
  COUNTER: "Balcão",
  KITCHEN: "Cozinha",
};
export type Role = keyof typeof roles;
export type Staff = {
  id: number;
  name: string;
  email: string;
  role: Role;
  enabled: boolean;
};
export type Dashboard = {
  menu: Menu;
  capacity: number;
  orders: Ticket[];
  user: { name: string; role: Role; restaurantId: number };
};
export function cents(field: FormDataEntryValue | null) {
  return Math.round(Number(String(field).replace(",", ".")) * 100);
}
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
export const payments = { PIX: "Pix", CARD: "Cartão", CASH: "Dinheiro" };
export type Payment = keyof typeof payments;
export type Hours = { enabled: boolean; start: string; end: string };
export type District = { name: string; fee: number; minimum: number };
export type Service = {
  week: Hours[];
  delivery: boolean;
  districts: District[];
  payments: Payment[];
};
export type Coupon = {
  code: string;
  kind: "PERCENT" | "FIXED";
  value: number;
  minimum: number;
  maxUses: number;
  expires: string;
  enabled: boolean;
};
export type Rules = { service: Service; coupons: Coupon[] };
export type Bill = {
  subtotal: number;
  freight: number;
  discount: number;
  coupon: string;
  payment: Payment | "UNKNOWN";
  tendered: number | null;
  change: number;
  received: boolean;
  neighborhood: string;
};
export const weekDays = [
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
  "Domingo",
];
export function hoursLabel(h: Hours) {
  return !h.enabled
    ? "Fechado"
    : h.start === h.end
      ? "24 horas"
      : h.start + " – " + h.end + (h.end < h.start ? " (+1 dia)" : "");
}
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
