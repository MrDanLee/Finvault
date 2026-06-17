/* eslint-disable */
// Prueba de carga con k6 (https://k6.io). NO es código de la app: se ejecuta con
// el binario de k6, no con Node.
//
//   k6 run -e BASE_URL=http://localhost:3001 -e EMAIL=demo@finvault.dev -e PASSWORD=Segura123 apps/api/k6/load-test.js
//
// Simula usuarios concurrentes haciendo login y consultando datos, y comprueba
// objetivos de latencia (p95/p99) y tasa de error.
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3001';
const EMAIL = __ENV.EMAIL || 'demo@finvault.dev';
const PASSWORD = __ENV.PASSWORD || 'Segura123';

export const options = {
  // Rampa: sube a 50 VUs, sostiene, y baja. Ajusta para tu objetivo (1000 VUs).
  stages: [
    { duration: '30s', target: 50 },
    { duration: '1m', target: 50 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    // El 95% de las peticiones debe responder < 200ms; el 99% < 500ms.
    http_req_duration: ['p(95)<200', 'p(99)<500'],
    http_req_failed: ['rate<0.01'], // menos del 1% de errores
  },
};

function login() {
  const res = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({ email: EMAIL, password: PASSWORD }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  check(res, { 'login 200': (r) => r.status === 200 });
  return res.json('accessToken');
}

export default function () {
  const token = login();
  const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

  const summary = http.get(`${BASE_URL}/stats/summary`, authHeaders);
  check(summary, { 'summary 200': (r) => r.status === 200 });

  const txs = http.get(`${BASE_URL}/transactions?limit=20`, authHeaders);
  check(txs, { 'transactions 200': (r) => r.status === 200 });

  sleep(1);
}
