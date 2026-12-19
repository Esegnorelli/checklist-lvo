export const LIMITE_CORPO = 16384;

export function json(status, corpo) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export function metodoNaoPermitido(permitidos) {
  const res = json(405, { erro: 'metodo' });
  res.headers.set('Allow', permitidos.join(', '));
  return res;
}

// Lê o corpo como texto, respeitando o teto. Devolve { ok, texto } ou { ok:false, status }.
export async function lerCorpo(request) {
  const declarado = Number(request.headers.get('content-length'));
  if (Number.isFinite(declarado) && declarado > LIMITE_CORPO) return { ok: false, status: 413 };
  const texto = await request.text();
  if (new TextEncoder().encode(texto).length > LIMITE_CORPO) return { ok: false, status: 413 };
  return { ok: true, texto };
}

export function lerJson(texto) {
  try {
    return { ok: true, valor: JSON.parse(texto) };
  } catch {
    return { ok: false };
  }
}
