// Prueba de carga de ControlTSR con k6.
//
// Sube la carga por etapas (10 → 50 → 100 → 200 usuarios virtuales) para ver
// hasta dónde aguanta el backend con tiempos aceptables. Cada usuario virtual
// hace lo que hace la app al abrirse y navegar: inicio, historial, destinos y
// perfil, más la pantalla de login del panel. No crea viajes: solo lectura.
//
// Como cada placa+rol admite UNA sesión (HU-01), setup() inicia una sesión
// real (modo demo, OTP_DEV_ECHO=true) y todos los usuarios virtuales la usan.
//
//   docker run --rm -i -e BASE_URL=http://host.docker.internal:3000 \
//     -v ./pruebas/k6:/scripts grafana/k6 run /scripts/carga.js
//
// Contra nginx (BASE_URL=http://localhost) se activa su límite por IP
// (20 peticiones/s en /api): verás 429 a propósito; para medir el backend
// apunta directo al panel (puerto 3000).

import http from "k6/http";
import { check, group, sleep } from "k6";
import { Rate, Trend } from "k6/metrics";

const BASE = __ENV.BASE_URL || "http://host.docker.internal:3000";
const PLACA = __ENV.PLACA || "B2V826";
const ROL = __ENV.ROL || "chofer";

const errores = new Rate("errores");
const tiempoApi = new Trend("tiempo_api", true);

export const options = {
  scenarios: {
    escalonado: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "30s", target: 10 },
        { duration: "1m", target: 50 },
        { duration: "1m", target: 100 },
        { duration: "1m", target: 200 },
        { duration: "30s", target: 0 },
      ],
      gracefulRampDown: "10s",
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<1500"],
    tiempo_api: ["p(95)<1200"],
    errores: ["rate<0.02"],
  },
  summaryTrendStats: ["avg", "med", "p(90)", "p(95)", "max"],
};

const json = { headers: { "Content-Type": "application/json" } };

export function setup() {
  const otp = http.post(`${BASE}/api/auth/solicitar-otp`, JSON.stringify({ placa: PLACA, rol: ROL }), json);
  if (otp.status !== 200 || !otp.json("dev_codigo")) {
    throw new Error(`No se pudo pedir el código (${otp.status}): ${otp.body}. ¿Hay una sesión abierta o OTP_DEV_ECHO=false?`);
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
  const auth = { headers: { Authorization: `Bearer ${token}` } };

  group("app móvil", () => {
    for (const ruta of ["/api/home", "/api/viajes?filtro=hoy", "/api/destinos", "/api/perfil"]) {
      const r = http.get(`${BASE}${ruta}`, { ...auth, tags: { ruta } });
      tiempoApi.add(r.timings.duration);
      errores.add(!check(r, { [`${ruta} 200`]: (x) => x.status === 200 }));
      sleep(0.5);
    }
  });

  group("panel", () => {
    const r = http.get(`${BASE}/login`, { tags: { ruta: "/login" } });
    errores.add(!check(r, { "/login 200": (x) => x.status === 200 }));
  });

  sleep(1);
}

export function teardown({ token }) {
  http.post(`${BASE}/api/auth/logout`, "{}", { headers: { ...json.headers, Authorization: `Bearer ${token}` } });
}
