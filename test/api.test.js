import test from 'node:test';
import assert from 'node:assert/strict';
import { PERGUNTAS } from '../public/lvo.js';
import { validarPayload, registroParaGravar } from '../api/_lib/validar.js';
import { senhaConfere } from '../api/_lib/senha.js';
import { handleDiagnosticos } from '../api/_lib/diagnosticos.js';
import { handleAdmin } from '../api/_lib/admin.js';
import { GET as getDiagnosticos, POST as postDiagnosticos } from '../api/diagnosticos.js';
import { GET as getAdmin } from '../api/admin/diagnosticos.js';

const ENV = {
  SUPABASE_URL: 'https://exemplo.supabase.co',
  SUPABASE_SERVICE_ROLE_KEY: 'chave-de-teste',
  ADMIN_PASSWORD: 'senha-de-teste',
};

const OPERACAO = {
  fatUltimo: '52.000',
  fatPenultimo: '48.500,50',
  fatAntepenultimo: '50.000',
  pessoas: '6',
  marketing: '1.500',
};

const UUID = '3f1c0a6e-2b7d-4c1a-9e55-0a1b2c3d4e5f';

function todas(valor) {
  return Object.fromEntries(PERGUNTAS.map((p) => [p.id, valor]));
}

export function payloadValido(extra = {}) {
  return {
    restaurante: 'Cantina',
    operacao: { ...OPERACAO },
    respostas: todas('nao'),
    complementos: {},
    ...extra,
  };
}

function respostasLVO() {
  const r = {};
  const por = { L: ['sim', 'sim', 'parcial', 'nao', 'sim'], V: ['nao', 'sim', 'sim', 'sim', 'sim'], O: ['nao', 'parcial', 'nao', 'sim', 'nao'] };
  for (const id of ['L', 'V', 'O']) por[id].forEach((v, i) => { r[`${id}${i + 1}`] = v; });
  return r;
}

function complementosLVO() {
  return { L1: '10%', L2: '32%', L3: 'há 2 meses', L5: '50 mil', V2: '30%', V3: 'feijoada', V4: 'sim', V5: 'instagram', O2: 'sim', O4: 'semanal' };
}

function mockFetch(responder) {
  const chamadas = [];
  const fetchFn = async (url, init = {}) => {
    chamadas.push({ url: String(url), init });
    return responder(String(url), init, chamadas.length);
  };
  fetchFn.chamadas = chamadas;
  return fetchFn;
}

function jsonResponse(status, corpo) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function ler(res) {
  const corpo = await res.json();
  return { status: res.status, corpo, cache: res.headers.get('Cache-Control'), tipo: res.headers.get('Content-Type') };
}

function req(method, url, { body, headers } = {}) {
  return new Request(url, { method, headers, body });
}

// ---------- Validação ----------

test('validarPayload: payload mínimo válido com 15 nao', () => {
  const r = validarPayload(payloadValido());
  assert.equal(r.ok, true);
  assert.equal(r.dados.restaurante, 'Cantina');
  assert.deepEqual(r.dados.respostas, todas('nao'));
});

test('validarPayload: nome com 61 caracteres é inválido; 60 é válido; ausente vira vazio', () => {
  assert.equal(validarPayload(payloadValido({ restaurante: 'x'.repeat(61) })).ok, false);
  assert.equal(validarPayload(payloadValido({ restaurante: 'x'.repeat(60) })).ok, true);
  const sem = payloadValido();
  delete sem.restaurante;
  const r = validarPayload(sem);
  assert.equal(r.ok, true);
  assert.equal(r.dados.restaurante, '');
  assert.equal(validarPayload(payloadValido({ restaurante: null })).dados.restaurante, '');
  assert.equal(validarPayload(payloadValido({ restaurante: 12 })).ok, false);
});

test('validarPayload: operação incompleta ou inválida', () => {
  const semCampo = { ...OPERACAO };
  delete semCampo.pessoas;
  assert.equal(validarPayload(payloadValido({ operacao: semCampo })).ok, false);
  assert.equal(validarPayload(payloadValido({ operacao: { ...OPERACAO, pessoas: '0' } })).ok, false);
  assert.equal(validarPayload(payloadValido({ operacao: { ...OPERACAO, marketing: '0' } })).ok, true);
  assert.equal(validarPayload(payloadValido({ operacao: { ...OPERACAO, fatUltimo: 'abc' } })).ok, false);
  assert.equal(validarPayload(payloadValido({ operacao: { ...OPERACAO, fatUltimo: '52.000' } })).ok, true);
  assert.equal(validarPayload(payloadValido({ operacao: { ...OPERACAO, extra: '1' } })).ok, false);
  assert.equal(validarPayload(payloadValido({ operacao: { ...OPERACAO, pessoas: 6 } })).ok, false);
});

test('validarPayload: respostas precisam ser exatamente as 15, com sim/parcial/nao', () => {
  const quatorze = todas('nao');
  delete quatorze.O5;
  assert.equal(validarPayload(payloadValido({ respostas: quatorze })).ok, false);
  assert.equal(validarPayload(payloadValido({ respostas: { ...todas('nao'), L1: 'talvez' } })).ok, false);
  assert.equal(validarPayload(payloadValido({ respostas: { ...todas('nao'), Z9: 'sim' } })).ok, false);
});

test('validarPayload: complemento obrigatório em sim/parcial; nao pode faltar', () => {
  const simSem = payloadValido({ respostas: { ...todas('nao'), L1: 'sim' }, complementos: {} });
  assert.equal(validarPayload(simSem).ok, false);
  assert.equal(validarPayload(payloadValido({ respostas: { ...todas('nao'), L1: 'sim' }, complementos: { L1: '' } })).ok, false);
  assert.equal(validarPayload(payloadValido({ respostas: { ...todas('nao'), L1: 'sim' }, complementos: { L1: '   ' } })).ok, false);
  assert.equal(validarPayload(payloadValido({ respostas: { ...todas('nao'), L1: 'parcial' }, complementos: {} })).ok, false);
  assert.equal(validarPayload(payloadValido({ respostas: { ...todas('nao'), L1: 'sim' }, complementos: { L1: '12%' } })).ok, true);
  assert.equal(validarPayload(payloadValido()).ok, true);
  assert.equal(validarPayload(payloadValido({ complementos: { L1: 'x'.repeat(121) } })).ok, false);
  assert.equal(validarPayload(payloadValido({ respostas: { ...todas('nao'), L1: 'sim' }, complementos: { L1: 'x'.repeat(120) } })).ok, true);
  assert.equal(validarPayload(payloadValido({ complementos: { Z9: 'x' } })).ok, false);
});

test('validarPayload: notas do cliente não entram em dados; bruto precisa ser objeto', () => {
  const r = validarPayload(payloadValido({ notas: { L: 0, V: 0, O: 0 }, faixas: { L: 'critico' } }));
  assert.equal(r.ok, true);
  assert.equal('notas' in r.dados, false);
  assert.equal('faixas' in r.dados, false);
  for (const bruto of [null, [], 'texto', 3]) assert.equal(validarPayload(bruto).ok, false);
});

test('registroParaGravar recalcula notas e faixas e ignora notas do cliente', () => {
  const dados = validarPayload(payloadValido({
    respostas: respostasLVO(),
    complementos: complementosLVO(),
    notas: { L: 0, V: 0, O: 0 },
  })).dados;
  const registro = registroParaGravar(dados);
  assert.deepEqual(registro.notas, { L: 7, V: 8, O: 3 });
  assert.deepEqual(registro.faixas, { L: 'alerta', V: 'saudavel', O: 'critico' });
  assert.equal(registro.versao, 'v3');
  assert.equal(registro.restaurante, 'Cantina');
});

// ---------- Handlers ----------

test('POST válido grava notas recalculadas e responde 201 com url de produção', async () => {
  const fetchFn = mockFetch(() => jsonResponse(201, [{ id: UUID, created_at: '2026-12-19T18:40:00.000Z' }]));
  const res = await handleDiagnosticos(req('POST', 'https://preview.example/api/diagnosticos', {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payloadValido({
      respostas: respostasLVO(),
      complementos: complementosLVO(),
      notas: { L: 0, V: 0, O: 0 },
    })),
  }), { fetch: fetchFn, env: ENV });
  const out = await ler(res);
  assert.equal(out.status, 201);
  assert.equal(out.cache, 'no-store');
  assert.match(out.tipo, /application\/json/);
  assert.deepEqual(out.corpo, {
    id: UUID,
    created_at: '2026-12-19T18:40:00.000Z',
    url: `https://metodolvo.com/?r=${UUID}`,
  });
  assert.equal(fetchFn.chamadas.length, 1);
  const chamada = fetchFn.chamadas[0];
  assert.ok(chamada.url.endsWith('/rest/v1/diagnosticos'), chamada.url);
  assert.equal(chamada.init.method, 'POST');
  assert.equal(chamada.init.headers.Prefer, 'return=representation');
  assert.equal(chamada.init.headers.apikey, 'chave-de-teste');
  const gravado = JSON.parse(chamada.init.body);
  assert.equal('notas' in gravado && gravado.notas.L === 0, false);
  assert.deepEqual(gravado.notas, { L: 7, V: 8, O: 3 });
  assert.deepEqual(gravado.faixas, { L: 'alerta', V: 'saudavel', O: 'critico' });
  assert.equal(gravado.versao, 'v3');
});

test('POST inválido responde 400 e não chama o banco', async () => {
  const fetchFn = mockFetch(() => jsonResponse(201, []));
  const res = await handleDiagnosticos(req('POST', 'https://exemplo/api/diagnosticos', {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ restaurante: 'x' }),
  }), { fetch: fetchFn, env: ENV });
  const out = await ler(res);
  assert.equal(out.status, 400);
  assert.deepEqual(out.corpo, { erro: 'invalido' });
  assert.equal(fetchFn.chamadas.length, 0);
});

test('POST com corpo de 20000 bytes responde 413 e não chama o banco', async () => {
  const fetchFn = mockFetch(() => jsonResponse(201, []));
  const res = await handleDiagnosticos(req('POST', 'https://exemplo/api/diagnosticos', {
    headers: { 'Content-Type': 'application/json', 'Content-Length': '20000' },
    body: 'x'.repeat(20000),
  }), { fetch: fetchFn, env: ENV });
  const out = await ler(res);
  assert.equal(out.status, 413);
  assert.deepEqual(out.corpo, { erro: 'grande' });
  assert.equal(fetchFn.chamadas.length, 0);
});

test('GET sem id ou com id inválido responde 400 sem consultar', async () => {
  const fetchFn = mockFetch(() => jsonResponse(200, []));
  for (const url of ['https://exemplo/api/diagnosticos', 'https://exemplo/api/diagnosticos?id=nao-uuid']) {
    const out = await ler(await handleDiagnosticos(req('GET', url), { fetch: fetchFn, env: ENV }));
    assert.equal(out.status, 400, url);
    assert.deepEqual(out.corpo, { erro: 'invalido' });
  }
  assert.equal(fetchFn.chamadas.length, 0);
});

test('GET com UUID inexistente responde 404', async () => {
  const fetchFn = mockFetch(() => jsonResponse(200, []));
  const out = await ler(await handleDiagnosticos(req('GET', `https://exemplo/api/diagnosticos?id=${UUID}`), { fetch: fetchFn, env: ENV }));
  assert.equal(out.status, 404);
  assert.deepEqual(out.corpo, { erro: 'nao_encontrado' });
  assert.equal(fetchFn.chamadas.length, 1);
});

test('GET com UUID existente devolve só aquele registro, filtrado por id', async () => {
  const registro = {
    id: UUID,
    created_at: '2026-12-19T18:40:00.000Z',
    restaurante: 'Cantina',
    operacao: OPERACAO,
    respostas: todas('nao'),
    complementos: {},
    notas: { L: 0, V: 0, O: 0 },
    faixas: { L: 'critico', V: 'critico', O: 'critico' },
    versao: 'v3',
  };
  const fetchFn = mockFetch(() => jsonResponse(200, [registro]));
  const out = await ler(await handleDiagnosticos(req('GET', `https://exemplo/api/diagnosticos?id=${UUID.toUpperCase()}&select=*`), { fetch: fetchFn, env: ENV }));
  assert.equal(out.status, 200);
  assert.equal(out.cache, 'no-store');
  assert.deepEqual(out.corpo, registro);
  assert.equal(Array.isArray(out.corpo), false);
  const url = fetchFn.chamadas[0].url;
  assert.ok(url.includes(`id=eq.${UUID}`), url);
  assert.ok(!url.includes('select=*'), url);
  assert.ok(!url.includes('order=created_at'), url);
  assert.ok(url.includes('select=id,created_at,restaurante,operacao,respostas,complementos,notas,faixas,versao'), url);
});

test('admin sem header ou com senha errada responde 401 sem consultar', async () => {
  const fetchFn = mockFetch(() => jsonResponse(200, []));
  for (const headers of [undefined, { Authorization: 'Bearer errada' }, { Authorization: 'Basic senha-de-teste' }]) {
    const out = await ler(await handleAdmin(req('GET', 'https://exemplo/api/admin/diagnosticos', { headers }), { fetch: fetchFn, env: ENV }));
    assert.equal(out.status, 401);
    assert.deepEqual(out.corpo, { erro: 'nao_autorizado' });
  }
  assert.equal(fetchFn.chamadas.length, 0);
});

test('admin com a senha certa lista os mais recentes, no máximo 500', async () => {
  const itens = [{ id: UUID, created_at: '2026-12-19T18:40:00.000Z', restaurante: 'Cantina', operacao: OPERACAO, notas: { L: 7, V: 8, O: 3 }, faixas: { L: 'alerta', V: 'saudavel', O: 'critico' } }];
  const fetchFn = mockFetch(() => jsonResponse(200, itens));
  const out = await ler(await handleAdmin(req('GET', 'https://exemplo/api/admin/diagnosticos', {
    headers: { Authorization: 'Bearer senha-de-teste' },
  }), { fetch: fetchFn, env: ENV }));
  assert.equal(out.status, 200);
  assert.equal(out.cache, 'no-store');
  assert.deepEqual(out.corpo, { itens });
  const url = fetchFn.chamadas[0].url;
  assert.ok(url.includes('order=created_at.desc'), url);
  assert.ok(url.includes('limit=500'), url);
  assert.ok(!url.includes('respostas'), url);
});

test('admin sem ADMIN_PASSWORD no ambiente falha fechado com 401', async () => {
  const fetchFn = mockFetch(() => jsonResponse(200, []));
  const out = await ler(await handleAdmin(req('GET', 'https://exemplo/api/admin/diagnosticos', {
    headers: { Authorization: 'Bearer qualquer' },
  }), { fetch: fetchFn, env: { ...ENV, ADMIN_PASSWORD: '' } }));
  assert.equal(out.status, 401);
  assert.equal(fetchFn.chamadas.length, 0);
});

test('senhaConfere compara sem lançar com tamanhos diferentes', () => {
  assert.equal(senhaConfere('abc', 'abc'), true);
  assert.equal(senhaConfere('abc', 'abd'), false);
  assert.equal(senhaConfere('abc', ''), false);
  assert.equal(senhaConfere('curta', 'senha-bem-mais-longa'), false);
});

test('PUT nos dois handlers responde 405', async () => {
  const fetchFn = mockFetch(() => jsonResponse(200, []));
  const a = await handleDiagnosticos(req('PUT', 'https://exemplo/api/diagnosticos'), { fetch: fetchFn, env: ENV });
  const b = await handleAdmin(req('PUT', 'https://exemplo/api/admin/diagnosticos'), { fetch: fetchFn, env: ENV });
  assert.equal(a.status, 405);
  assert.equal(b.status, 405);
  assert.deepEqual(await a.json(), { erro: 'metodo' });
  assert.equal(a.headers.get('Allow'), 'GET, POST');
  assert.equal(fetchFn.chamadas.length, 0);
});

test('entradas da API exportam os métodos previstos', () => {
  assert.equal(typeof getDiagnosticos, 'function');
  assert.equal(typeof postDiagnosticos, 'function');
  assert.equal(typeof getAdmin, 'function');
});

test('POST sem env do Supabase responde 500', async () => {
  const fetchFn = mockFetch(() => jsonResponse(201, [{ id: UUID, created_at: '2026-12-19T18:40:00.000Z' }]));
  const out = await ler(await handleDiagnosticos(req('POST', 'https://exemplo/api/diagnosticos', {
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payloadValido()),
  }), { fetch: fetchFn, env: {} }));
  assert.equal(out.status, 500);
  assert.deepEqual(out.corpo, { erro: 'falha' });
  assert.equal(fetchFn.chamadas.length, 0);
});
