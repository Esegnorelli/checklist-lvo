import { json, metodoNaoPermitido, lerCorpo, lerJson } from './http.js';
import { uuidNormalizado, ehUuid } from './uuid.js';
import { configSupabase, inserirDiagnostico, buscarDiagnostico } from './postgrest.js';
import { validarPayload, registroParaGravar } from './validar.js';

export async function handleDiagnosticos(request, deps) {
  if (request.method === 'POST') return handlePost(request, deps);
  if (request.method === 'GET') return handleGetPorId(request, deps);
  return metodoNaoPermitido(['GET', 'POST']);
}

async function handlePost(request, deps) {
  const corpo = await lerCorpo(request);
  if (!corpo.ok) return json(corpo.status, { erro: corpo.status === 413 ? 'grande' : 'invalido' });
  const parsed = lerJson(corpo.texto);
  if (!parsed.ok) return json(400, { erro: 'invalido' });
  const validado = validarPayload(parsed.valor);
  if (!validado.ok) return json(400, { erro: 'invalido' });
  const cfg = configSupabase(deps.env);
  if (!cfg) return json(500, { erro: 'falha' });
  const inserido = await inserirDiagnostico(deps.fetch, cfg, registroParaGravar(validado.dados));
  if (!inserido.ok || !inserido.linha || !ehUuid(inserido.linha.id) || typeof inserido.linha.created_at !== 'string') {
    return json(500, { erro: 'falha' });
  }
  const id = inserido.linha.id.toLowerCase();
  return json(201, {
    id,
    created_at: inserido.linha.created_at,
    url: `https://metodolvo.com/?r=${id}`,
  });
}

async function handleGetPorId(request, deps) {
  const id = uuidNormalizado(new URL(request.url).searchParams.get('id'));
  if (!id) return json(400, { erro: 'invalido' });
  const cfg = configSupabase(deps.env);
  if (!cfg) return json(500, { erro: 'falha' });
  const busca = await buscarDiagnostico(deps.fetch, cfg, id);
  if (!busca.ok) return json(500, { erro: 'falha' });
  if (!busca.linha) return json(404, { erro: 'nao_encontrado' });
  return json(200, busca.linha);
}
