// Pruebas de estrés de ControlTSR con k6: buscan el punto de quiebre.
//
//   TIPO=estres → sube por etapas hasta 1000 usuarios virtuales con pausas
//                 mínimas, para ver dónde se degradan los tiempos y aparecen
//                 errores.
//   TIPO=pico   → salta de 0 a 200 usuarios en 10 s (todos abren la app a la
//                 vez al empezar el turno) y luego baja; mide la recuperación.
//                 Se usa 200 porque el escalonado mostró que 500 tumba la API
//                 de Supabase en el plan gratuito.
//
//   docker run --rm --network controltsr_repo_default -e TIPO=estres -e BASE_URL=http://panel:3000 \
//     -v ./pruebas/k6:/scripts grafana/k6 run --summary-export=/scripts/resumen_estres.json /scripts/estres.js
//
// Igual que carga.js: una sola sesión real (HU-01 admite una por placa+rol) y
// solo lectura. Los umbrales no detienen la prueba: se usan para reportar.

import http from "k6/http";
import exec from "k6/execution";
import { check, sleep } from "k6";
import { Rate, Trend, Counter } from "k6/metrics";

const BASE = __ENV.BASE_URL || "http://panel:3000";
const TIPO = __ENV.TIPO || "estres";
const PLACA = __ENV.PLACA || "B2V826";
const ROL = __ENV.ROL || "chofer";

const errores = new Rate("errores");
const tiempoApi = new Trend("tiempo_api", true);
const timeouts = new Counter("timeouts");

// Etapas del estrés: se mide cada escalón por separado (etiqueta "etapa").
const ESCALONES = [100, 200, 300, 400, 500];

const escenarios = {
  // Primera corrida (3 nov 2026): 100 → 300 → 500 → 800 → 1000 sin freno.
  // Con 1000 usuarios cayó la API de Supabase (plan gratuito, instancia Nano)
  // y hubo que reiniciar el proyecto. Por eso esta versión sube de 100 en 100
  // y se detiene sola si los errores pasan del 10 %.
  estres: {
    executor: "ramping-vus",
    startVUs: 0,
    stages: ESCALONES.flatMap((n) => [
      { duration: "20s", target: n },
      { duration: "40s", target: n },
    ]).concat([{ duration: "20s", target: 0 }]),
    gracefulRampDown: "15s",
  },
  pico: {
    executor: "ramping-vus",
    startVUs: 0,
    stages: [
      { duration: "10s", target: 200 },
      { duration: "1m", target: 200 },
      { duration: "10s", target: 0 },
      { duration: "30s", target: 0 },
    ],
    gracefulRampDown: "15s",
  },
};

const porEtapa = {};
for (const n of ESCALONES) {
  porEtapa[`tiempo_api{etapa:${n}}`] = ["p(95)<3000"];
  porEtapa[`errores{etapa:${n}}`] = ["rate<0.05"];
}

export const options = {
  scenarios: { [TIPO]: escenarios[TIPO] },
  thresholds: {
    http_req_duration: ["p(95)<3000"],
    // Freno de seguridad: corta la prueba si más del 10 % falla.
    http_req_failed: [{ threshold: "rate<0.10", abortOnFail: true, delayAbortEval: "20s" }],
    errores: ["rate<0.05"],
    ...(TIPO === "estres" ? porEtapa : {}),
  },
  summaryTrendStats: ["avg", "med", "p(90)", "p(95)", "p(99)", "max"],
  teardownTimeout: "2m",
};

/** Escalón actual según los usuarios activos (para medir cada etapa). */
function etapa() {
  const activos = exec.instance.vusActive;
  return String(ESCALONES.find((n) => activos <= n) ?? ESCALONES.at(-1));
}

const json = { headers: { "Content-Type": "application/json" } };

export function setup() {
  const otp = http.post(`${BASE}/api/auth/solicitar-otp`, JSON.stringify({ placa: PLACA, rol: ROL }), json);
  if (otp.status !== 200 || !otp.json("dev_codigo")) {
    throw new Error(`No se pudo pedir el código (${otp.status}): ${otp.body}`);
  }
  const ses = http.post(
    `${BASE}/api/auth/verificar-otp`,
    JSON.stringify({ placa: PLACA, rol: ROL, codigo: otp.json("dev_codigo") }),
    json
  );
  if (ses.status !== 200) throw new Error(`No se pudo iniciar sesión (${ses.status}): ${ses.body}`);
  return { token: ses.json("token") };
}

export default function ({ token }) {
  const auth = { headers: { Authorization: `Bearer ${token}` }, timeout: "30s" };
  for (const ruta of ["/api/home", "/api/viajes?filtro=hoy", "/api/destinos"]) {
    const tags = { ruta, etapa: etapa() };
    const r = http.get(`${BASE}${ruta}`, { ...auth, tags });
    if (r.error_code === 1050) timeouts.add(1, tags);
    tiempoApi.add(r.timings.duration, tags);
    errores.add(!check(r, { [`${ruta} 200`]: (x) => x.status === 200 }), tags);
    sleep(0.2);
  }
  sleep(0.5);
}

export function teardown({ token }) {
  http.post(`${BASE}/api/auth/logout`, "{}", { headers: { ...json.headers, Authorization: `Bearer ${token}` } });
}
