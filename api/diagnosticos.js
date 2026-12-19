import { handleDiagnosticos } from './_lib/diagnosticos.js';

export function GET(request) {
  return handleDiagnosticos(request, { fetch: globalThis.fetch, env: process.env });
}

export function POST(request) {
  return handleDiagnosticos(request, { fetch: globalThis.fetch, env: process.env });
}
