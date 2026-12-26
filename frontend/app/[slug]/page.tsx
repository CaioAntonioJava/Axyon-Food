"use client";
import { use, useEffect, useState, useCallback } from "react";
import { api, imageUrl, Menu, message } from "../../lib/food";
import { Brand, ErrorText } from "../../components/shared";
import { Checkout } from "../../components/checkout";
import { Store } from "lucide-react";

function theme(accent: string) {
  const channels = [1, 3, 5].map(
    (i) => parseInt(accent.slice(i, i + 2), 16) / 255,
  );
  const [r, g, b] = channels.map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  const light = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179;
  return {
    "--accent": accent,
    "--on-accent": light ? "#111" : "#fff",
  } as React.CSSProperties;
}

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
    <main
      className="public storefront"
      style={theme(menu?.accent ?? "#cb411b")}
    >
      <ErrorText text={error} />
      {menu && (
        <>
          <header className="row">
            {menu.logo ? (
              <img
                className="store-logo"
                alt={menu.name}
                src={imageUrl(menu.logo)}
              />
            ) : (
              <span className="symbol">
                <Store />
              </span>
            )}
            <div>
              <h1>{menu.name}</h1>
              {menu.tagline && <p>{menu.tagline}</p>}
              <small>Cardápio de demonstração · Use dados fictícios</small>
            </div>
          </header>
          <Checkout
            key={menu.slug}
            menu={menu}
            reload={load}
            onPlaced={(token) => location.assign("/acompanhar?t=" + token)}
          />
          <footer>
            <Brand />
          </footer>
        </>
      )}
    </main>
  );
}
