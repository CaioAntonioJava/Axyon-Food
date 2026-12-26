"use client";
import { use, useEffect, useState, useCallback } from "react";
import { api, Menu, message } from "../../lib/food";
import { Brand, ErrorText } from "../../components/shared";
import { Checkout } from "../../components/checkout";
import { Store } from "lucide-react";

export default function Storefront({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const [menu, setMenu] = useState<Menu>();
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      setMenu(await api<Menu>("public/" + encodeURIComponent(slug) + "/menu"));
      setError("");
    } catch (e) {
      setError(message(e));
    }
  }, [slug]);
  useEffect(() => {
    load();
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, [load]);
  return (
    <main className="public">
      <Brand />
      <ErrorText text={error} />
      {menu && (
        <>
          <header className="row">
            <span className="symbol">
              <Store />
            </span>
            <div>
              <h1>{menu.name}</h1>
              <p>Cardápio de demonstração · Use dados fictícios</p>
            </div>
          </header>
          <Checkout
            menu={menu}
            reload={load}
            onPlaced={(token) => location.assign("/acompanhar?t=" + token)}
          />
        </>
      )}
    </main>
  );
}
