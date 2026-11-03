/**
 * Conversación con OpenAI usada por los dos asistentes (panel y app móvil):
 * arma el historial, deja que el modelo llame a las herramientas de solo
 * lectura y devuelve el texto final o un error legible.
 */

export const MAX_MENSAJES = 12;
export const MAX_CARACTERES = 2000;
const MAX_RONDAS_HERRAMIENTAS = 4;

export type MensajeOpenAI = {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[];
  tool_call_id?: string;
};

export type Resultado = { texto: string } | { error: string; status: number };

/** Normaliza el historial que manda el cliente: solo usuario/asistente, recortado. */
export function historialValido(mensajes: unknown): MensajeOpenAI[] {
  if (!Array.isArray(mensajes)) return [];
  return mensajes
    .filter(
      (m): m is { rol: string; texto: string } =>
        !!m && (m.rol === "usuario" || m.rol === "asistente") && typeof m.texto === "string" && !!m.texto.trim()
    )
    .slice(-MAX_MENSAJES)
    .map((m) => ({ role: m.rol === "usuario" ? "user" : "assistant", content: m.texto.slice(0, MAX_CARACTERES) }));
}

export const fechaLima = () =>
  new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", dateStyle: "full", timeStyle: "short" }).format(
    new Date()
  );

export async function conversar(opciones: {
  instrucciones: string;
  historial: MensajeOpenAI[];
  herramientas: readonly unknown[];
  ejecutar: (nombre: string, argumentos: string) => Promise<string>;
  /** Herramienta que el modelo debe usar sí o sí en la primera ronda. */
  forzar?: string;
  modelo?: string;
}): Promise<Resultado> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return { error: "El asistente aún no está configurado.", status: 503 };
  if (!opciones.historial.length || opciones.historial.at(-1)!.role !== "user") {
    return { error: "Escribe una pregunta.", status: 400 };
  }

  const mensajes: MensajeOpenAI[] = [{ role: "system", content: opciones.instrucciones }, ...opciones.historial];
  const modelo = opciones.modelo ?? (process.env.OPENAI_MODEL_CHAT || "gpt-4.1-mini");

  for (let ronda = 0; ronda <= MAX_RONDAS_HERRAMIENTAS; ronda++) {
    let res: Response;
    try {
      res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: modelo,
          messages: mensajes,
          tools: opciones.herramientas.length ? opciones.herramientas : undefined,
          tool_choice: !opciones.herramientas.length
            ? undefined
            : opciones.forzar && ronda === 0
              ? { type: "function", function: { name: opciones.forzar } }
              : ronda < MAX_RONDAS_HERRAMIENTAS
                ? "auto"
                : "none",
          temperature: 0.2,
        }),
        signal: AbortSignal.timeout(60_000),
      });
    } catch {
      return { error: "No se pudo conectar con el asistente. Revisa el internet.", status: 502 };
    }

    if (!res.ok) {
      const detalle = await res.json().catch(() => ({}));
      console.error("Asistente OpenAI:", res.status, detalle?.error?.message);
      const error =
        res.status === 401
          ? "La API key de OpenAI no es válida."
          : res.status === 429
            ? "El asistente alcanzó su límite de uso. Intenta más tarde."
            : `El asistente respondió con error ${res.status}.`;
      return { error, status: 502 };
    }

    const data = await res.json();
    const respuesta = data.choices?.[0]?.message as MensajeOpenAI | undefined;
    if (!respuesta) return { error: "Respuesta vacía del asistente.", status: 502 };

    if (respuesta.tool_calls?.length) {
      mensajes.push({ role: "assistant", content: respuesta.content ?? null, tool_calls: respuesta.tool_calls });
      for (const llamada of respuesta.tool_calls) {
        mensajes.push({
          role: "tool",
          tool_call_id: llamada.id,
          content: await opciones.ejecutar(llamada.function.name, llamada.function.arguments),
        });
      }
      continue;
    }
    return { texto: respuesta.content ?? "" };
  }
  return { error: "La consulta fue demasiado compleja. Intenta dividirla.", status: 500 };
}

/** Límite simple por usuario para cuidar el gasto (en memoria, por instancia). */
const usos = new Map<string, number[]>();
export function dentroDelLimite(clave: string, maximo: number, ventanaMs = 3_600_000) {
  const ahora = Date.now();
  const recientes = (usos.get(clave) ?? []).filter((t) => ahora - t < ventanaMs);
  if (recientes.length >= maximo) return false;
  recientes.push(ahora);
  usos.set(clave, recientes);
  return true;
}
