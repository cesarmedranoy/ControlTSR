"use client";

import { useEffect, useRef } from "react";

type TurnstileApi = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id?: string) => void;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_ID = "cf-turnstile-script";
const SCRIPT_SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

/**
 * Widget de Cloudflare Turnstile. Si NEXT_PUBLIC_TURNSTILE_SITE_KEY no está
 * definida no muestra nada (la verificación queda desactivada).
 * `resetKey`: súbelo para pedir un desafío nuevo (el token es de un solo uso).
 */
export default function Turnstile({
  onToken,
  resetKey,
}: {
  onToken: (token: string | null) => void;
  resetKey: number;
}) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const contenedor = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  const alToken = useRef(onToken);

  useEffect(() => {
    alToken.current = onToken;
  });

  useEffect(() => {
    if (!siteKey) return;
    let cancelado = false;

    function pintar() {
      if (cancelado || widgetId.current || !contenedor.current || !window.turnstile) return;
      widgetId.current = window.turnstile.render(contenedor.current, {
        sitekey: siteKey,
        callback: (t: string) => alToken.current(t),
        "expired-callback": () => alToken.current(null),
        "error-callback": () => alToken.current(null),
      });
    }

    let script = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (window.turnstile) {
      pintar();
    } else {
      if (!script) {
        script = document.createElement("script");
        script.id = SCRIPT_ID;
        script.src = SCRIPT_SRC;
        script.async = true;
        document.head.appendChild(script);
      }
      script.addEventListener("load", pintar);
    }

    return () => {
      cancelado = true;
      script?.removeEventListener("load", pintar);
      if (widgetId.current && window.turnstile) {
        window.turnstile.remove(widgetId.current);
      }
      widgetId.current = null;
    };
  }, [siteKey]);

  useEffect(() => {
    if (resetKey > 0 && widgetId.current && window.turnstile) {
      window.turnstile.reset(widgetId.current);
      alToken.current(null);
    }
  }, [resetKey]);

  if (!siteKey) return null;
  return <div ref={contenedor} className="flex justify-center" />;
}
