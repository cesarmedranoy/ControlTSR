"use client";

import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import { XIcon, ArrowRightIcon } from "./icons";
import Gotita, { EstadoGotita } from "./gotita";

type Mensaje = { rol: "usuario" | "asistente"; texto: string; error?: boolean };

const CLAVE = "ctsr_asistente";
const CLAVE_ANALISIS = "ctsr_analisis";
/** Otras pantallas pueden hacerle una pregunta: window.dispatchEvent(new CustomEvent(EVENTO, { detail: "..." })) */
export const EVENTO_PREGUNTAR = "asistente:preguntar";
const SUGERENCIAS = [
  "Dame el análisis del día",
  "¿Qué unidades no salieron hoy?",
  "¿Qué hojas de conformidad están mal en el último lote?",
  "¿Cómo dejo un reporte listo para SEDAPAL?",
  "¿Cómo registro una nueva cisterna con su chofer?",
  "Un chofer no puede entrar a la app, ¿qué reviso?",
];

/** Negritas (**texto**) dentro de una línea. */
function enLinea(t: string): ReactNode[] {
  return t.split(/(\*\*[^*]+\*\*)/g).map((parte, i) =>
    parte.startsWith("**") && parte.endsWith("**") ? (
      <strong key={i} className="font-semibold text-ink">
        {parte.slice(2, -2)}
      </strong>
    ) : (
      parte
    )
  );
}

/** Markdown mínimo: párrafos, listas con viñetas o numeradas, títulos y negritas. */
function Formato({ texto }: { texto: string }) {
  const bloques: ReactNode[] = [];
  let lista: { tipo: "ul" | "ol"; inicio: number; items: string[] } | null = null;
  const cerrar = () => {
    if (!lista) return;
    const Tag = lista.tipo;
    bloques.push(
      <Tag
        key={bloques.length}
        start={lista.tipo === "ol" ? lista.inicio : undefined}
        className={`my-1.5 space-y-1 pl-5 ${lista.tipo === "ol" ? "list-decimal" : "list-disc"}`}
      >
        {lista.items.map((it, i) => (
          <li key={i}>{enLinea(it)}</li>
        ))}
      </Tag>
    );
    lista = null;
  };

  for (const linea of texto.split("\n")) {
    const l = linea.trim();
    const ul = l.match(/^[-*•]\s+(.*)/);
    const ol = l.match(/^(\d+)[.)]\s+(.*)/);
    if (ul || ol) {
      const tipo = ul ? "ul" : "ol";
      if (lista && lista.tipo !== tipo) cerrar();
      lista ??= { tipo, inicio: ol ? Number(ol[1]) : 1, items: [] };
      lista.items.push(ul ? ul[1] : ol![2]);
      continue;
    }
    cerrar();
    if (!l) continue;
    const titulo = l.match(/^#{1,4}\s+(.*)/);
    bloques.push(
      titulo ? (
        <p key={bloques.length} className="mt-2 font-semibold text-ink">
          {enLinea(titulo[1])}
        </p>
      ) : (
        <p key={bloques.length} className="my-1">
          {enLinea(l)}
        </p>
      )
    );
  }
  cerrar();
  return <>{bloques}</>;
}

export default function Asistente() {
  const [abierto, setAbierto] = useState(false);
  // El chat arranca cerrado, así que restaurar la conversación aquí no altera
  // el HTML inicial (no hay desajuste de hidratación).
  const [mensajes, setMensajes] = useState<Mensaje[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      return JSON.parse(sessionStorage.getItem(CLAVE) ?? "[]");
    } catch {
      return [];
    }
  });
  const [texto, setTexto] = useState("");
  const [cargando, setCargando] = useState(false);
  const [hablando, setHablando] = useState(false);
  const [saludo, setSaludo] = useState(false);
  const finRef = useRef<HTMLDivElement>(null);
  const timerHabla = useRef<ReturnType<typeof setTimeout> | null>(null);

  const estado: EstadoGotita = cargando ? "pensando" : hablando ? "hablando" : saludo ? "saludando" : "reposo";

  useEffect(() => {
    try {
      sessionStorage.setItem(CLAVE, JSON.stringify(mensajes.slice(-30)));
    } catch {}
    finRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [mensajes, abierto, cargando]);

  useEffect(() => () => {
    if (timerHabla.current) clearTimeout(timerHabla.current);
  }, []);

  async function consultar(cuerpo: object, mensajeUsuario?: string) {
    setCargando(true);
    try {
      const res = await fetch("/api/admin/asistente", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpo),
      });
      const data = await res.json().catch(() => ({}));
      const prefijo = mensajeUsuario ? "" : "**Análisis del día**\n";
      setMensajes((m) => [
        ...m,
        res.ok
          ? { rol: "asistente", texto: prefijo + (data.texto || "No tengo una respuesta para eso.") }
          : { rol: "asistente", texto: data.error ?? "No se pudo responder.", error: true },
      ]);
      if (res.ok) {
        setHablando(true);
        if (timerHabla.current) clearTimeout(timerHabla.current);
        timerHabla.current = setTimeout(() => setHablando(false), 2200);
      }
    } catch {
      setMensajes((m) => [...m, { rol: "asistente", texto: "Error de conexión.", error: true }]);
    } finally {
      setCargando(false);
    }
  }

  function enviar(pregunta: string) {
    const q = pregunta.trim();
    if (!q || cargando) return;
    const nuevos: Mensaje[] = [...mensajes, { rol: "usuario", texto: q }];
    setMensajes(nuevos);
    setTexto("");
    consultar({ mensajes: nuevos.filter((m) => !m.error).map(({ rol, texto }) => ({ rol, texto })) }, q);
  }

  const enviarRef = useRef(enviar);
  useEffect(() => {
    enviarRef.current = enviar;
  });

  // Análisis temprano: una vez por sesión, al entrar al panel.
  useEffect(() => {
    let yaMostrado = true;
    try {
      yaMostrado = sessionStorage.getItem(CLAVE_ANALISIS) === "1";
      sessionStorage.setItem(CLAVE_ANALISIS, "1");
    } catch {}
    if (yaMostrado) return;
    const t = setTimeout(() => {
      setAbierto(true);
      consultar({ modo: "analisis" });
    }, 800);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const alPreguntar = (e: Event) => {
      const pregunta = (e as CustomEvent<string>).detail;
      if (!pregunta) return;
      setAbierto(true);
      enviarRef.current(pregunta);
    };
    window.addEventListener(EVENTO_PREGUNTAR, alPreguntar);
    return () => window.removeEventListener(EVENTO_PREGUNTAR, alPreguntar);
  }, []);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    enviar(texto);
  }

  return (
    <>
      {!abierto && (
        <button
          onClick={() => setAbierto(true)}
          onMouseEnter={() => setSaludo(true)}
          onMouseLeave={() => setSaludo(false)}
          onFocus={() => setSaludo(true)}
          onBlur={() => setSaludo(false)}
          aria-label="Abrir asistente"
          className="group fixed bottom-4 right-4 z-40 flex items-end gap-1"
        >
          <span className="tsr-fade mb-10 rounded-2xl rounded-br-sm bg-white px-3 py-1.5 text-xs font-semibold text-navy shadow-pop ring-1 ring-line transition group-hover:-translate-y-0.5">
            ¿Te ayudo?
          </span>
          <Gotita estado={saludo ? "saludando" : "reposo"} size={68} className="drop-shadow-lg" />
        </button>
      )}

      {abierto && (
        <div className="tsr-fade fixed inset-x-3 bottom-3 z-40 flex h-[min(640px,calc(100vh-1.5rem))] flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-[410px]">
          <div className="relative flex items-center justify-between gap-3 overflow-visible bg-gradient-to-r from-navy-deep to-navy px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="-my-2 flex h-14 w-14 items-center justify-center">
                <Gotita estado={estado} size={50} />
              </span>
              <div className="leading-tight">
                <p className="text-sm font-semibold">Gotita · Asistente ControlTSR</p>
                <p className="text-[11px] text-white/55">
                  {cargando ? "Pensando…" : "Te guío en el panel y consulto los datos"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {mensajes.length > 0 && (
                <button
                  onClick={() => setMensajes([])}
                  className="rounded-lg px-2 py-1 text-[11px] font-semibold text-white/60 hover:bg-white/10 hover:text-white"
                >
                  Nueva
                </button>
              )}
              <button
                onClick={() => setAbierto(false)}
                aria-label="Cerrar asistente"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
              >
                <XIcon size={18} />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-canvas px-4 py-4 text-sm">
            {mensajes.length === 0 && !cargando && (
              <div className="tsr-fade">
                <div className="mb-4 flex flex-col items-center text-center">
                  <Gotita estado="saludando" size={84} />
                  <p className="mt-2 font-semibold text-ink">¡Hola! Soy Gotita</p>
                  <p className="mt-1 text-body">
                    Te ayudo con el trabajo de oficina: la operación del día, la flota, los reportes y las hojas de
                    conformidad.
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  {SUGERENCIAS.map((s) => (
                    <button
                      key={s}
                      onClick={() => enviar(s)}
                      className="rounded-xl border border-line bg-white px-3 py-2 text-left text-[13px] text-body transition hover:border-brand/40 hover:text-navy"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mensajes.map((m, i) =>
              m.rol === "usuario" ? (
                <div key={i} className="tsr-fade flex justify-end">
                  <p className="max-w-[85%] rounded-2xl rounded-br-md bg-navy px-3.5 py-2 text-white">{m.texto}</p>
                </div>
              ) : (
                <div key={i} className="tsr-fade flex items-end justify-start gap-1.5">
                  <span className="mb-0.5 shrink-0">
                    <Gotita size={36} />
                  </span>
                  <div
                    className={`max-w-[86%] rounded-2xl rounded-bl-md px-3.5 py-2 leading-relaxed ${
                      m.error
                        ? "border border-danger/20 bg-danger-soft text-danger"
                        : "border border-line bg-white text-body"
                    }`}
                  >
                    <Formato texto={m.texto} />
                  </div>
                </div>
              )
            )}

            {cargando && (
              <div className="tsr-fade flex items-end gap-1.5">
                <Gotita estado="pensando" size={48} />
                <span className="mb-6 rounded-2xl border border-line bg-white px-3 py-1.5 text-xs text-muted">
                  Pensando…
                </span>
              </div>
            )}
            <div ref={finRef} />
          </div>

          <form onSubmit={onSubmit} className="flex items-end gap-2 border-t border-line bg-white p-3">
            <textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  enviar(texto);
                }
              }}
              rows={1}
              maxLength={2000}
              placeholder="Pregúntale a Gotita…"
              className="max-h-28 min-h-10 flex-1 resize-none rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-ink outline-none transition placeholder:text-faint focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10"
            />
            <button
              type="submit"
              disabled={cargando || !texto.trim()}
              aria-label="Enviar"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy text-white transition hover:bg-navy-soft disabled:opacity-40"
            >
              <ArrowRightIcon size={18} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
