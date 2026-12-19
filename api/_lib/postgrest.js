export function configSupabase(env = {}) {
  const url = String(env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = String(env.SUPABASE_SERVICE_ROLE_KEY || '');
  if (!url || !key) return null;
  return { url, key };
}

export function headersServico(key, extras = {}) {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    Accept: 'application/json',
    ...extras,
  };
}

async function lerArray(res) {
  const dados = await res.json();
  return Array.isArray(dados) ? dados : null;
}

export async function inserirDiagnostico(fetchFn, cfg, registro) {
  try {
    const res = await fetchFn(`${cfg.url}/rest/v1/diagnosticos`, {
      method: 'POST',
      headers: headersServico(cfg.key, {
        'Content-Type': 'application/json',
        Prefer: 'return=representation',
      }),
      body: JSON.stringify(registro),
    });
    if (res.status !== 201) return { ok: false, status: res.status, linha: null };
    const linhas = await lerArray(res);
    if (!linhas || linhas.length === 0 || !linhas[0] || typeof linhas[0] !== 'object') {
      return { ok: false, status: res.status, linha: null };
    }
    return { ok: true, status: res.status, linha: linhas[0] };
  } catch {
    return { ok: false, status: 0, linha: null };
  }
}

export async function buscarDiagnostico(fetchFn, cfg, id) {
  try {
    const select = 'id,created_at,restaurante,operacao,respostas,complementos,notas,faixas,versao';
    const res = await fetchFn(`${cfg.url}/rest/v1/diagnosticos?id=eq.${id}&select=${select}`, {
      method: 'GET',
      headers: headersServico(cfg.key),
    });
    if (!res.ok) return { ok: false, linha: null };
    const linhas = await lerArray(res);
    if (!linhas) return { ok: false, linha: null };
    return { ok: true, linha: linhas[0] ?? null };
  } catch {
    return { ok: false, linha: null };
  }
}

export async function listarDiagnosticos(fetchFn, cfg) {
  try {
    const select = 'id,created_at,restaurante,operacao,notas,faixas';
    const res = await fetchFn(`${cfg.url}/rest/v1/diagnosticos?select=${select}&order=created_at.desc&limit=500`, {
      method: 'GET',
      headers: headersServico(cfg.key),
    });
    if (!res.ok) return { ok: false, itens: [] };
    const linhas = await lerArray(res);
    if (!linhas) return { ok: false, itens: [] };
    return { ok: true, itens: linhas };
  } catch {
    return { ok: false, itens: [] };
  }
}
