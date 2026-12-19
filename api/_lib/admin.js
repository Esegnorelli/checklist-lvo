import { json, metodoNaoPermitido } from './http.js';
import { senhaConfere, bearerDe } from './senha.js';
import { configSupabase, listarDiagnosticos } from './postgrest.js';

export async function handleAdmin(request, deps) {
  if (request.method !== 'GET') return metodoNaoPermitido(['GET']);
  const senha = bearerDe(request);
  if (!senhaConfere(senha, deps.env?.ADMIN_PASSWORD)) return json(401, { erro: 'nao_autorizado' });
  const cfg = configSupabase(deps.env);
  if (!cfg) return json(500, { erro: 'falha' });
  const lista = await listarDiagnosticos(deps.fetch, cfg);
  if (!lista.ok) return json(500, { erro: 'falha' });
  return json(200, { itens: lista.itens });
}
