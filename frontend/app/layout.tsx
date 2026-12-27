import type { Metadata } from "next";
import "@fontsource-variable/inter/index.css";
import "./styles.css";
import "./management.css";
import "./menu.css";
import "./operations.css";

export const metadata: Metadata = {
  title: "Axyon Food | Gestão de pedidos",
  description: "Cardápio, cozinha e entregas do seu restaurante.",
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
