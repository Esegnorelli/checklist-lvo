import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  PILARES, PERGUNTAS, OPCOES, FAIXAS, GEO,
  CAMPOS_OPERACAO, pontos, calcularNotas, completo, faixaDaNota, progresso, pedeComplemento, pendencia, podeAvancar,
  lerReais, formatarValor, lerPessoas, errosOperacao, operacaoCompleta, resumoOperacao,
  resumoComplementos, textoCompartilhar, estadoInicial, normalizarEstado,
  pontoNaMediana, layoutTriangulo,
  ehUuid, slugRestaurante, nomeArquivoPdf, rotuloResposta, listaRespostas,
  formatarDataHoraBRT, textoWhatsAppCurto,
} from '../public/lvo.js';

const FONTE = readFileSync(new URL('../docs/fonte-msg_1040.txt', import.meta.url), 'utf8');
const perto = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} ≠ ${b} (tol ${tol})`);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const IDS = ['L', 'V', 'O'];
const todas = (valor) => Object.fromEntries(PERGUNTAS.map((p) => [p.id, valor]));

// ---------- Dados e fidelidade ----------

test('PERGUNTAS: 15 itens, ids únicos, 5 por pilar, ordem L1…O5', () => {
  assert.equal(PERGUNTAS.length, 15);
  assert.deepEqual(PERGUNTAS.map((p) => p.id), ['L1', 'L2', 'L3', 'L4', 'L5', 'V1', 'V2', 'V3', 'V4', 'V5', 'O1', 'O2', 'O3', 'O4', 'O5']);
  assert.equal(new Set(PERGUNTAS.map((p) => p.id)).size, 15);
  for (const id of IDS) assert.equal(PERGUNTAS.filter((p) => p.pilar === id).length, 5);
  assert.deepEqual(PILARES.map((p) => p.id), IDS);
});

test('fidelidade: perguntas, "Se Sim", objetivos e régua aparecem literalmente na fonte', () => {
  for (const p of PERGUNTAS) {
    assert.ok(FONTE.includes(`${p.titulo}: ${p.texto}`), `pergunta ${p.id}`);
    assert.ok(FONTE.includes(p.seSim), `seSim ${p.id}`);
    assert.ok(p.seSim.startsWith('Se Sim: '), `prefixo ${p.id}`);
  }
  for (const pilar of PILARES) assert.ok(FONTE.includes(pilar.objetivo), `objetivo ${pilar.id}`);
  for (const f of FAIXAS) assert.ok(FONTE.includes(`${f.min} a ${f.max} (${f.rotulo}): ${f.texto}`), `faixa ${f.id}`);
});

test('rotuloComplemento: o "Se Sim" sem o prefixo, literal na fonte', () => {
  for (const p of PERGUNTAS) {
    assert.equal(p.rotuloComplemento, p.seSim.slice('Se Sim: '.length), p.id);
    assert.ok(!p.rotuloComplemento.startsWith('Se Sim'), p.id);
    assert.ok(FONTE.includes(p.rotuloComplemento), p.id);
  }
  assert.equal(PERGUNTAS[0].rotuloComplemento, 'Qual é a % ou valor?');
});

test('OPCOES: rótulos e pontos', () => {
  assert.deepEqual(OPCOES.map((o) => [o.valor, o.rotulo, o.pontos]), [
    ['sim', 'Sim', 2],
    ['parcial', 'Mais ou menos / Estimo', 1],
    ['nao', 'Não', 0],
  ]);
});

// ---------- Pontuação ----------

test('pontos: sim=2, parcial=1, nao=0; valor desconhecido lança TypeError', () => {
  assert.equal(pontos('sim'), 2);
  assert.equal(pontos('parcial'), 1);
  assert.equal(pontos('nao'), 0);
  assert.throws(() => pontos('talvez'), TypeError);
  assert.throws(() => pontos(undefined), TypeError);
});

test('calcularNotas: extremos, misto e independência entre pilares', () => {
  assert.deepEqual(calcularNotas(todas('sim')), { L: 10, V: 10, O: 10 });
  assert.deepEqual(calcularNotas(todas('nao')), { L: 0, V: 0, O: 0 });
  assert.deepEqual(calcularNotas(todas('parcial')), { L: 5, V: 5, O: 5 });

  const misto = {};
  const por = { L: ['sim', 'sim', 'parcial', 'nao', 'sim'], V: ['nao', 'parcial', 'nao', 'sim', 'nao'], O: ['sim', 'sim', 'sim', 'sim', 'parcial'] };
  for (const id of IDS) por[id].forEach((v, i) => { misto[`${id}${i + 1}`] = v; });
  assert.deepEqual(calcularNotas(misto), { L: 7, V: 3, O: 9 });

  assert.deepEqual(calcularNotas({ ...misto, V1: 'sim', V2: 'sim' }), { L: 7, V: 6, O: 9 });
});

test('calcularNotas conta ausentes como 0; completo exige as 15 respostas válidas', () => {
  assert.deepEqual(calcularNotas({ L1: 'sim', V1: 'parcial' }), { L: 2, V: 1, O: 0 });
  assert.deepEqual(calcularNotas({}), { L: 0, V: 0, O: 0 });

  const quatorze = todas('sim');
  delete quatorze.O5;
  assert.equal(completo(quatorze), false);
  assert.equal(completo(todas('sim')), true);
  assert.equal(completo({ ...todas('sim'), L3: 'talvez' }), false);
});

// ---------- Faixas ----------

test('faixaDaNota: bordas exatas e textos da régua', () => {
  const id = (n) => faixaDaNota(n).id;
  assert.deepEqual([0, 4, 5, 7, 8, 10].map(id), ['critico', 'critico', 'alerta', 'alerta', 'saudavel', 'saudavel']);
  assert.equal(faixaDaNota(3).rotulo, 'Crítico');
  assert.equal(faixaDaNota(3).texto, 'Operando no escuro, alto risco de prejuízo invisível.');
  assert.equal(faixaDaNota(6).rotulo, 'Alerta');
  assert.equal(faixaDaNota(6).texto, 'Tem alguma noção, mas ainda deixa muito dinheiro na mesa por falta de padrão.');
  assert.equal(faixaDaNota(9).rotulo, 'Saudável');
  assert.equal(faixaDaNota(9).texto, 'Gestão previsível e pronta para escalar.');
  for (let n = 0; n <= 10; n++) assert.equal(FAIXAS.filter((f) => n >= f.min && n <= f.max).length, 1, `nota ${n} em exatamente uma faixa`);
});

test('faixaDaNota: nota fora de 0..10 ou não inteira lança RangeError', () => {
  for (const n of [-1, 11, 4.5, NaN, undefined, '5']) assert.throws(() => faixaDaNota(n), RangeError, String(n));
});

// ---------- Geometria ----------

test('vértices: L topo, V inferior direito, O inferior esquerdo; lado 236; baricentro', () => {
  const { L, V, O } = GEO.vertices;
  assert.deepEqual(L, { x: 180, y: 68 });
  perto(V.x, 298); perto(V.y, 68 + 118 * Math.sqrt(3));
  perto(O.x, 62); perto(O.y, 68 + 118 * Math.sqrt(3));
  perto(dist(L, V), 236); perto(dist(V, O), 236); perto(dist(O, L), 236);
  perto(GEO.centro.x, 180);
  perto(GEO.centro.y, 68 + 236 / Math.sqrt(3));
  perto(GEO.centro.y, (L.y + V.y + O.y) / 3);
  assert.ok(L.y < GEO.centro.y && GEO.centro.y < V.y, 'L acima do centro, centro acima da base');
  assert.ok(O.x < GEO.centro.x && GEO.centro.x < V.x);
  for (const id of IDS) perto(dist(GEO.vertices[id], GEO.centro), GEO.R);
});

test('pontoNaMediana: nota 0 = vértice, 10 = baricentro, 5 = ponto médio', () => {
  for (const id of IDS) {
    const v = GEO.vertices[id];
    assert.deepEqual(pontoNaMediana(v, GEO.centro, 0), v);
    assert.deepEqual(pontoNaMediana(v, GEO.centro, 10), GEO.centro);
    const meio = pontoNaMediana(v, GEO.centro, 5);
    perto(meio.x, (v.x + GEO.centro.x) / 2);
    perto(meio.y, (v.y + GEO.centro.y) / 2);
  }
});

test('escala invertida: distância ao baricentro cai de R a 0; ao vértice sobe', () => {
  for (const id of IDS) {
    const v = GEO.vertices[id];
    let anteriorG = Infinity;
    let anteriorV = -Infinity;
    for (let nota = 0; nota <= 10; nota++) {
      const p = pontoNaMediana(v, GEO.centro, nota);
      const dG = dist(p, GEO.centro);
      const dV = dist(p, v);
      perto(dG, (1 - nota / 10) * GEO.R);
      assert.ok(dG < anteriorG, `${id}: dist ao centro cai em ${nota}`);
      assert.ok(dV > anteriorV, `${id}: dist ao vértice sobe em ${nota}`);
      anteriorG = dG;
      anteriorV = dV;
    }
  }
});

test('colinearidade: P fica no segmento vértice–baricentro', () => {
  for (const id of IDS) {
    const v = GEO.vertices[id];
    const eixo = { x: GEO.centro.x - v.x, y: GEO.centro.y - v.y };
    for (let nota = 0; nota <= 10; nota++) {
      const p = pontoNaMediana(v, GEO.centro, nota);
      const rel = { x: p.x - v.x, y: p.y - v.y };
      perto(eixo.x * rel.y - eixo.y * rel.x, 0, 1e-9);
      const t = (rel.x * eixo.x + rel.y * eixo.y) / (eixo.x ** 2 + eixo.y ** 2);
      assert.ok(t >= -1e-12 && t <= 1 + 1e-12, `parâmetro ${t}`);
      perto(t, nota / 10);
    }
  }
});

test('layoutTriangulo 6/8/3: V mais perto do centro que L, L mais perto que O', () => {
  const { pilares } = layoutTriangulo({ L: 6, V: 8, O: 3 });
  const d = Object.fromEntries(pilares.map((p) => [p.id, dist(p.ponto, GEO.centro)]));
  assert.ok(d.V < d.L && d.L < d.O);
});

test('10/10/10: pontos no baricentro, equilíbrio e halo em destaque; outras notas não', () => {
  const l = layoutTriangulo({ L: 10, V: 10, O: 10 });
  assert.deepEqual(l.interno, [GEO.centro, GEO.centro, GEO.centro]);
  assert.equal(l.equilibrio, true);
  assert.equal(l.halo.r, 24);
  assert.equal(l.halo.destaque, true);

  for (const notas of [{ L: 10, V: 10, O: 9 }, { L: 0, V: 0, O: 0 }, { L: 6, V: 8, O: 3 }]) {
    const outro = layoutTriangulo(notas);
    assert.equal(outro.equilibrio, false);
    assert.equal(outro.halo.r, 18);
    assert.equal(outro.halo.destaque, false);
  }
});

test('0/0/0: triângulo interno idêntico ao externo', () => {
  const l = layoutTriangulo({ L: 0, V: 0, O: 0 });
  assert.deepEqual(l.interno, l.externo);
  assert.deepEqual(l.externo, [GEO.vertices.L, GEO.vertices.V, GEO.vertices.O]);
});

test('rótulo = ponto + 22·u e letra = vértice + 50·u; V e O espelhados', () => {
  assert.deepEqual(GEO.versores.L, { x: 0, y: -1 });
  const a = layoutTriangulo({ L: 4, V: 7, O: 7 });
  for (const p of a.pilares) {
    const u = GEO.versores[p.id];
    perto(dist(u, { x: 0, y: 0 }), 1);
    perto(p.rotulo.x, p.ponto.x + 22 * u.x); perto(p.rotulo.y, p.ponto.y + 22 * u.y);
    perto(p.letra.x, GEO.vertices[p.id].x + 50 * u.x); perto(p.letra.y, GEO.vertices[p.id].y + 50 * u.y);
  }
  const [L, V, O] = a.pilares;
  assert.ok(L.rotulo.y < L.ponto.y, 'rótulo do L acima do marcador');
  perto(V.ponto.x - 180, 180 - O.ponto.x); perto(V.ponto.y, O.ponto.y);
  perto(V.rotulo.x - 180, 180 - O.rotulo.x); perto(V.rotulo.y, O.rotulo.y);
  perto(V.letra.x - 180, 180 - O.letra.x); perto(V.letra.y, O.letra.y);
});

test('tabela do plano: posições do marcador e do rótulo (2 casas)', () => {
  const r2 = (n) => Math.round(n * 100) / 100;
  const casos = [
    [0, 'V', [298.0, 272.38], [317.05, 283.38]],
    [3, 'V', [262.6, 251.94], [281.65, 262.94]],
    [7, 'O', [144.6, 224.69], [125.55, 235.69]],
    [10, 'L', [180.0, 204.25], [180.0, 182.25]],
    [2, 'L', [180.0, 95.25], [180.0, 73.25]],
  ];
  for (const [nota, id, ponto, rotulo] of casos) {
    const p = layoutTriangulo({ L: nota, V: nota, O: nota }).pilares.find((q) => q.id === id);
    assert.deepEqual([r2(p.ponto.x), r2(p.ponto.y)], ponto, `ponto ${id}${nota}`);
    assert.deepEqual([r2(p.rotulo.x), r2(p.rotulo.y)], rotulo, `rótulo ${id}${nota}`);
  }
});

// Não-sobreposição nas 11³ combinações de notas, com largura de texto 0.6·fonte·caracteres.
function folgaCirculos(a, b) { return dist(a, b) - a.r - b.r; }
function folgaCirculoCaixa(c, caixa) {
  const dx = Math.max(Math.abs(c.x - caixa.x) - caixa.w / 2, 0);
  const dy = Math.max(Math.abs(c.y - caixa.y) - caixa.h / 2, 0);
  return Math.hypot(dx, dy) - c.r;
}
const caixaDeTexto = (x, y, tamanho, texto) => ({ x, y, w: 0.6 * tamanho * texto.length, h: tamanho });
const dentroDoViewBox = (x0, y0, x1, y1) => x0 >= 0 && y0 >= 0 && x1 <= GEO.larguraVB && y1 <= GEO.alturaVB;

test('não-sobreposição: folga ≥ 2 e tudo dentro do viewBox em todas as combinações de notas', () => {
  let minimo = Infinity;
  const folga = (valor, nome) => {
    minimo = Math.min(minimo, valor);
    assert.ok(valor >= 2, `${nome}: folga ${valor.toFixed(2)}`);
  };
  const aneis = { ...GEO.centro, r: GEO.raioAnelCentro };

  for (let L = 0; L <= 10; L++) for (let V = 0; V <= 10; V++) for (let O = 0; O <= 10; O++) {
    const caso = `${L}/${V}/${O}`;
    const l = layoutTriangulo({ L, V, O });
    const marcadores = l.pilares.map((p) => ({ ...p.ponto, r: GEO.raioMarcador, id: p.id }));
    const rotulos = l.pilares.map((p) => ({ ...p.rotulo, r: GEO.raioRotulo, id: p.id, nota: p.nota }));
    const selos = l.pilares.map((p) => ({ ...p.letra, r: GEO.raioLetra }));
    const zeros = l.marcasZero.map((m) => caixaDeTexto(m.x, m.y, GEO.tamanhoMarca, '0'));
    const centro = l.textosCentro.map((t) => caixaDeTexto(t.x, t.y, t.tamanho, t.texto));

    for (const a of rotulos) {
      for (const b of rotulos) if (a.id < b.id) folga(folgaCirculos(a, b), `rótulo×rótulo ${caso}`);
      for (const m of marcadores) folga(folgaCirculos(a, m), `rótulo×marcador ${caso}`);
      for (const s of selos) folga(folgaCirculos(a, s), `rótulo×selo ${caso}`);
      for (const z of zeros) folga(folgaCirculoCaixa(a, z), `rótulo×"0" ${caso}`);
      for (const c of centro) folga(folgaCirculoCaixa(a, c), `rótulo×texto central ${caso}`);
      folga(folgaCirculos(a, aneis), `rótulo×anel ${caso}`);
      assert.ok(dentroDoViewBox(a.x - a.r, a.y - a.r, a.x + a.r, a.y + a.r), `rótulo no viewBox ${caso}`);
    }
    for (const m of marcadores) {
      for (const c of centro) folga(folgaCirculoCaixa(m, c), `marcador×texto central ${caso}`);
      assert.ok(dentroDoViewBox(m.x - m.r, m.y - m.r, m.x + m.r, m.y + m.r), `marcador no viewBox ${caso}`);
    }
    for (const c of centro) folga(GEO.vertices.V.y - (c.y + c.h / 2), `texto central×base ${caso}`);
    if (l.equilibrio) folga(folgaCirculoCaixa({ ...GEO.centro, r: l.halo.r }, centro[0]), 'halo×"10"');
  }
  for (const id of IDS) {
    const v = GEO.vertices[id];
    const u = GEO.versores[id];
    const s = { x: v.x + u.x * GEO.distLetra, y: v.y + u.y * GEO.distLetra, r: GEO.raioLetra };
    assert.ok(dentroDoViewBox(s.x - s.r, s.y - s.r, s.x + s.r, s.y + s.r), `selo ${id} no viewBox`);
  }
  assert.ok(minimo >= 2);
});

// ---------- Progresso e navegação ----------

test('progresso: numeração e pilar', () => {
  const a = progresso(0, {});
  assert.deepEqual([a.numero, a.pilar, a.posicaoNoPilar, a.totalNoPilar, a.total], [1, 'L', 1, 5, 15]);
  const b = progresso(5, {});
  assert.deepEqual([b.numero, b.pilar, b.posicaoNoPilar], [6, 'V', 1]);
  const c = progresso(14, {});
  assert.deepEqual([c.numero, c.pilar, c.posicaoNoPilar, c.total], [15, 'O', 5, 15]);
  assert.equal(c.segmentos.length, 15);
});

test('progresso: segmentos refletem respostas; "atual" tem precedência', () => {
  const p = progresso(2, { L1: 'sim', L2: 'nao' });
  assert.deepEqual(p.segmentos.slice(0, 4).map((s) => s.estado), ['respondida', 'respondida', 'atual', 'pendente']);
  assert.ok(p.segmentos.slice(3).every((s) => s.estado === 'pendente'));
  assert.deepEqual(p.segmentos.slice(0, 5).map((s) => s.pilar), ['L', 'L', 'L', 'L', 'L']);
  assert.equal(progresso(1, { L1: 'sim', L2: 'parcial' }).segmentos[1].estado, 'atual');
});

test('pedeComplemento: "sim" e "parcial" pedem; "nao" e valores inválidos não', () => {
  assert.equal(pedeComplemento('sim'), true);
  assert.equal(pedeComplemento('parcial'), true);
  for (const v of ['nao', undefined, 'talvez']) assert.equal(pedeComplemento(v), false, String(v));
});

test('pendencia / podeAvancar: resposta, complemento e a pergunta do índice atual', () => {
  const confere = (estado, pend) => {
    assert.equal(pendencia(estado), pend);
    assert.equal(podeAvancar(estado), pend === null);
  };
  const em = (resposta, complemento) => ({
    indice: 0,
    respostas: resposta === undefined ? {} : { L1: resposta },
    complementos: complemento === undefined ? {} : { L1: complemento },
  });

  confere(em(), 'resposta');
  confere(em('talvez', 'x'), 'resposta');
  for (const c of [undefined, '', '   ']) confere(em('sim', c), 'complemento');
  confere(em('parcial', ''), 'complemento');
  confere(em('sim', ' 12% '), null);
  confere(em('parcial', ' 12% '), null);
  confere(em('nao'), null);
  confere(em('nao', 'texto antigo guardado'), null);

  // só a pergunta do índice atual conta (índice 3 = L4)
  const base = { indice: 3, respostas: { L1: 'sim' }, complementos: {} };
  confere(base, 'resposta');
  confere({ ...base, respostas: { L1: 'sim', L4: 'sim' } }, 'complemento');
  confere({ ...base, respostas: { L1: 'sim', L4: 'nao' } }, null);
  confere({ ...base, respostas: { L4: 'parcial' }, complementos: { L1: 'x', L4: 'sim, mensal' } }, null);
});

// ---------- Dados da operação ----------

test('lerReais: formatos aceitos e rejeitados', () => {
  const aceitos = [['52000', 52000], ['52.000', 52000], ['52.000,50', 52000.5], ['1234,5', 1234.5], ['52000.50', 52000.5], ['R$ 1.500', 1500], [' 0 ', 0]];
  for (const [texto, n] of aceitos) assert.equal(lerReais(texto), n, texto);
  for (const texto of ['', '   ', 'abc', '-5', '1,2,3', '52.00.0', '1,234']) assert.equal(lerReais(texto), null, JSON.stringify(texto));
});

test('formatarValor: pt-BR, 0 casas se inteiro e 2 se não; ida e volta com lerReais', () => {
  assert.equal(formatarValor(52000), '52.000');
  assert.equal(formatarValor(1234.5), '1.234,50');
  assert.equal(formatarValor(0), '0');
  assert.equal(formatarValor(1000000), '1.000.000');
  for (const n of [0, 999.99, 1500, 48500.5, 1000000]) assert.equal(lerReais(formatarValor(n)), n, String(n));
});

test('lerPessoas: inteiro de 1 a 4 dígitos', () => {
  assert.equal(lerPessoas('6'), 6);
  assert.equal(lerPessoas(' 12 '), 12);
  for (const texto of ['0', '2,5', '-1', 'abc', '', '12345']) assert.equal(lerPessoas(texto), null, JSON.stringify(texto));
});

const OPERACAO_OK = { fatUltimo: '52.000', fatPenultimo: '48.500,50', fatAntepenultimo: '50000', pessoas: '6', marketing: '1.500' };

test('errosOperacao / operacaoCompleta: vazio, inválido e válido', () => {
  const vazios = errosOperacao({});
  assert.deepEqual(Object.keys(vazios), CAMPOS_OPERACAO.map((c) => c.id));
  assert.ok(Object.values(vazios).every((m) => m === 'Preencha este campo para continuar.'));
  assert.equal(operacaoCompleta({}), false);

  assert.deepEqual(errosOperacao(OPERACAO_OK), {});
  assert.equal(operacaoCompleta(OPERACAO_OK), true);
  assert.equal(operacaoCompleta({ ...OPERACAO_OK, marketing: '0' }), true);

  assert.deepEqual(errosOperacao({ ...OPERACAO_OK, pessoas: '0' }), { pessoas: 'Digite um número inteiro, a partir de 1.' });
  assert.deepEqual(errosOperacao({ ...OPERACAO_OK, fatUltimo: 'abc' }), { fatUltimo: 'Digite só o valor, ex.: 45.000,00' });
  assert.deepEqual(errosOperacao({ ...OPERACAO_OK, fatPenultimo: '   ' }), { fatPenultimo: 'Preencha este campo para continuar.' });
  assert.deepEqual(errosOperacao({ ...OPERACAO_OK, pessoas: '  ' }), { pessoas: 'Preencha este campo para continuar.' });
});

test('resumoOperacao: valores formatados, na ordem, só campos válidos', () => {
  assert.deepEqual(resumoOperacao(OPERACAO_OK).map((i) => [i.id, i.rotulo, i.valor]), [
    ['fatUltimo', 'Faturamento do último mês', 'R$ 52.000'],
    ['fatPenultimo', 'Faturamento do penúltimo mês', 'R$ 48.500,50'],
    ['fatAntepenultimo', 'Faturamento do antepenúltimo mês', 'R$ 50.000'],
    ['pessoas', 'Pessoas na operação (contando os donos)', '6'],
    ['marketing', 'Investimento mensal em marketing', 'R$ 1.500'],
  ]);
  assert.equal(resumoOperacao({ ...OPERACAO_OK, marketing: '0' }).at(-1).valor, 'R$ 0');
  assert.deepEqual(resumoOperacao({ fatUltimo: 'abc', pessoas: '0', marketing: '', fatPenultimo: '1.000' }).map((i) => i.id), ['fatPenultimo']);
  assert.deepEqual(resumoOperacao({}), []);
});

// ---------- Resumo e compartilhar ----------

test('resumoComplementos: "sim" e "parcial" com texto, trim, ordem L/V/O, sem grupos vazios', () => {
  const respostas = { L2: 'sim', L1: 'parcial', O4: 'sim', O2: 'sim', V3: 'nao', V1: 'sim', L5: 'sim' };
  const complementos = { L2: '  32%  ', L1: 'cerca de 10%', O4: 'semanal', O2: '   ', V3: 'ignorado', L5: 'R$ 50 mil' };
  const resumo = resumoComplementos(respostas, complementos);
  assert.deepEqual(resumo.map((g) => [g.pilar, g.nome]), [['L', 'Lucro'], ['O', 'Operacional']]);
  assert.deepEqual(resumo[0].itens.map((i) => [i.id, i.resposta]), [['L1', 'cerca de 10%'], ['L2', '32%'], ['L5', 'R$ 50 mil']]);
  assert.deepEqual(resumo[1].itens.map((i) => i.id), ['O4']);
  assert.equal(resumo[0].itens[1].titulo, 'CMV (Custo de Mercadoria Vendida)');
  assert.equal(resumo[0].itens[1].rotuloComplemento, 'Qual é a % atual?');
  assert.ok(!('seSim' in resumo[0].itens[1]));
  assert.deepEqual(resumoComplementos({ L1: 'sim' }, {}), []);
  assert.deepEqual(resumoComplementos({ L1: 'parcial' }, { L1: '  ' }), []);
});

const respostasLVO = () => {
  const r = {};
  const por = { L: ['sim', 'sim', 'parcial', 'nao', 'sim'], V: ['nao', 'sim', 'sim', 'sim', 'sim'], O: ['nao', 'parcial', 'nao', 'sim', 'nao'] };
  for (const id of IDS) por[id].forEach((v, i) => { r[`${id}${i + 1}`] = v; });
  return r; // L=7, V=8, O=3
};

test('textoCompartilhar: notas, faixas, nome, complementos e última linha', () => {
  const url = 'https://exemplo.vercel.app/';
  const respostas = respostasLVO();
  const completoTxt = textoCompartilhar({ restaurante: '  Cantina da Nona ', respostas, complementos: { L2: '32%', O4: 'semanal' }, url });
  const linhas = completoTxt.split('\n');
  assert.equal(linhas[0], '*Diagnóstico Método LVO — Lucro, Vendas e Operacional*');
  assert.equal(linhas[1], 'Restaurante: Cantina da Nona');
  assert.ok(linhas.includes('Seu Lucro: 7/10 (Alerta)'));
  assert.ok(linhas.includes('Suas Vendas: 8/10 (Saudável)'));
  assert.ok(linhas.includes('Seu Operacional: 3/10 (Crítico)'));
  assert.ok(linhas.includes('Respostas complementares:'));
  assert.ok(linhas.includes('• CMV (Custo de Mercadoria Vendida): 32%'));
  assert.ok(linhas.includes('• Controle de Estoque e Desperdício: semanal'));
  assert.equal(linhas.at(-1), `Faça o seu: ${url}`);
  assert.equal(linhas.at(-2), '0 fica na ponta, 10 no centro (Equilíbrio Ideal).');
  assert.ok(linhas.every((l) => l === l.trimEnd()), 'sem espaço sobrando no fim das linhas');

  const simples = textoCompartilhar({ restaurante: '   ', respostas, complementos: { L4: 'só conta se for sim' }, url }).split('\n');
  assert.ok(!simples.some((l) => l.startsWith('Restaurante:')));
  assert.ok(!simples.includes('Respostas complementares:'));
  assert.equal(simples.at(-1), `Faça o seu: ${url}`);
});

test('textoCompartilhar: complemento de "Mais ou menos" entra; de "Não" não; notas intactas', () => {
  const respostas = respostasLVO();
  const url = 'https://exemplo.vercel.app/';
  const linhas = textoCompartilhar({ restaurante: '', respostas, complementos: { L3: 'há 2 meses', L4: 'x' }, url }).split('\n');
  assert.ok(linhas.includes('• Ficha Técnica e Precificação: há 2 meses'));
  assert.ok(!linhas.some((l) => l.includes('DRE e Fluxo de Caixa')));
  assert.deepEqual(calcularNotas(respostas), { L: 7, V: 8, O: 3 });
});

test('textoCompartilhar com operacao: bloco depois das notas e antes dos complementos', () => {
  const url = 'https://exemplo.vercel.app/';
  const args = { restaurante: 'Cantina da Nona', respostas: respostasLVO(), complementos: { L2: '32%', L3: 'há 2 meses', O4: 'semanal' }, url };
  const texto = textoCompartilhar({ ...args, operacao: OPERACAO_OK });
  assert.equal(texto, [
    '*Diagnóstico Método LVO — Lucro, Vendas e Operacional*',
    'Restaurante: Cantina da Nona',
    '',
    'Seu Lucro: 7/10 (Alerta)',
    'Suas Vendas: 8/10 (Saudável)',
    'Seu Operacional: 3/10 (Crítico)',
    '',
    'Dados da operação:',
    'Faturamento do último mês: R$ 52.000',
    'Faturamento do penúltimo mês: R$ 48.500,50',
    'Faturamento do antepenúltimo mês: R$ 50.000',
    'Pessoas na operação (contando os donos): 6',
    'Investimento mensal em marketing: R$ 1.500',
    '',
    'Respostas complementares:',
    'Lucro',
    '• CMV (Custo de Mercadoria Vendida): 32%',
    '• Ficha Técnica e Precificação: há 2 meses',
    'Operacional',
    '• Controle de Estoque e Desperdício: semanal',
    '',
    '0 fica na ponta, 10 no centro (Equilíbrio Ideal).',
    `Faça o seu: ${url}`,
  ].join('\n'));

  const linhas = texto.split('\n');
  assert.ok(linhas.indexOf('Dados da operação:') > linhas.indexOf('Seu Operacional: 3/10 (Crítico)'));
  assert.ok(linhas.indexOf('Dados da operação:') < linhas.indexOf('Respostas complementares:'));

  const antigo = textoCompartilhar(args);
  assert.equal(textoCompartilhar({ ...args, operacao: {} }), antigo);
  assert.ok(!antigo.includes('Dados da operação'));
});

// ---------- Estado ----------

test('estadoInicial devolve sempre um objeto novo', () => {
  const a = estadoInicial();
  assert.deepEqual(a, { v: 1, tela: 'inicio', restaurante: '', operacao: {}, indice: 0, respostas: {}, complementos: {}, diagnosticoId: null, salvoEm: null });
  a.respostas.L1 = 'sim';
  a.operacao.pessoas = '6';
  assert.deepEqual(estadoInicial().respostas, {});
  assert.deepEqual(estadoInicial().operacao, {});
  assert.equal(estadoInicial().diagnosticoId, null);
});

test('normalizarEstado: entradas inválidas viram estado inicial', () => {
  for (const bruto of [null, undefined, 'texto', 42, [], { v: 2 }, { outro: 'formato' }]) {
    assert.deepEqual(normalizarEstado(bruto), estadoInicial());
  }
});

test('normalizarEstado: descarta ids/valores inválidos, limita índice e textos', () => {
  const n = normalizarEstado({
    v: 1, tela: 'inexistente', restaurante: 'x'.repeat(200), indice: 99,
    respostas: { L1: 'sim', Z9: 'sim', L2: 'talvez', L3: 7 },
    complementos: { L1: 'y'.repeat(300), Z9: 'não', L2: 5 },
  });
  assert.equal(n.tela, 'inicio');
  assert.equal(n.restaurante.length, 60);
  assert.equal(n.indice, 14);
  assert.deepEqual(n.respostas, { L1: 'sim' });
  assert.deepEqual(Object.keys(n.complementos), ['L1']);
  assert.equal(n.complementos.L1.length, 120);

  assert.equal(normalizarEstado({ v: 1, indice: -3 }).indice, 0);
  assert.equal(normalizarEstado({ v: 1, indice: 'abc' }).indice, 0);
  assert.equal(normalizarEstado({ v: 1, indice: 2.6 }).indice, 3);
  assert.equal(normalizarEstado({ v: 1, restaurante: 123 }).restaurante, '');
});

test('normalizarEstado: resultado incompleto volta à 1ª pergunta sem resposta', () => {
  const respostas = Object.fromEntries(PERGUNTAS.slice(0, 10).map((p) => [p.id, 'sim']));
  const n = normalizarEstado({ v: 1, tela: 'resultado', indice: 14, respostas });
  assert.equal(n.tela, 'pergunta');
  assert.equal(n.indice, 10);

  const cheio = normalizarEstado({ v: 1, tela: 'resultado', indice: 14, respostas: todas('nao') });
  assert.equal(cheio.tela, 'resultado');
});

test('normalizarEstado: estado válido passa sem alteração, em qualquer tela', () => {
  const valido = {
    v: 1, tela: 'pergunta', restaurante: 'Cantina', operacao: { fatUltimo: '52.000', pessoas: '6' },
    indice: 4, respostas: { L1: 'sim', L2: 'parcial' }, complementos: { L1: '12%' },
    diagnosticoId: null, salvoEm: null,
  };
  for (const tela of ['pergunta', 'dados', 'transicao']) {
    const estado = { ...valido, tela };
    assert.deepEqual(normalizarEstado(JSON.parse(JSON.stringify(estado))), estado, tela);
  }
});

test('normalizarEstado: estado salvo pela v1 (sem operacao) continua abrindo', () => {
  const v1 = { v: 1, tela: 'pergunta', restaurante: 'Cantina', indice: 7, respostas: { L1: 'sim', L2: 'sim', L3: 'parcial' }, complementos: { L3: 'há 2 meses' } };
  assert.deepEqual(normalizarEstado(JSON.parse(JSON.stringify(v1))), { ...v1, operacao: {}, diagnosticoId: null, salvoEm: null });

  // resultado da v1: 15 respostas, "parcial" sem complemento e sem operacao
  const resultado = { v: 1, tela: 'resultado', restaurante: 'Cantina', indice: 14, respostas: respostasLVO(), complementos: {} };
  const n = normalizarEstado(JSON.parse(JSON.stringify(resultado)));
  assert.equal(n.tela, 'resultado');
  assert.deepEqual(n.operacao, {});
  assert.deepEqual(n.respostas, respostasLVO());
  assert.equal(n.diagnosticoId, null);
  assert.equal(n.salvoEm, null);
});

test('normalizarEstado: operacao só com ids conhecidos, strings não vazias, até 16 caracteres', () => {
  const n = normalizarEstado({
    v: 1,
    operacao: { fatUltimo: '9'.repeat(40), fatPenultimo: '', pessoas: 6, marketing: '1.500', desconhecido: 'x' },
  });
  assert.deepEqual(n.operacao, { fatUltimo: '9'.repeat(16), marketing: '1.500' });
  for (const operacao of ['texto', null, 7, undefined]) assert.deepEqual(normalizarEstado({ v: 1, operacao }).operacao, {}, String(operacao));
  assert.equal(normalizarEstado({ v: 1, tela: 'dados' }).tela, 'dados');
  assert.equal(normalizarEstado({ v: 1, tela: 'transicao' }).tela, 'transicao');
});

// ---------- v3: histórico, link, PDF e WhatsApp ----------

const UUID = '3f1c0a6e-2b7d-4c1a-9e55-0a1b2c3d4e5f';

test('ehUuid: aceita UUID v1–v5 com hífens, inclusive maiúsculas, e rejeita lixo', () => {
  assert.equal(ehUuid(UUID), true);
  assert.equal(ehUuid(UUID.toUpperCase()), true);
  for (const v of ['abc', '3f1c0a6e2b7d4c1a9e550a1b2c3d4e5f', '', null, 12, '3f1c0a6e-2b7d-6c1a-9e55-0a1b2c3d4e5f', '3f1c0a6e-2b7d-4c1a-7e55-0a1b2c3d4e5f']) {
    assert.equal(ehUuid(v), false, String(v));
  }
});

test('normalizarEstado: diagnosticoId válido fica em minúsculas; inválido vira null', () => {
  const n = normalizarEstado({ v: 1, diagnosticoId: UUID.toUpperCase(), salvoEm: '2026-12-19T18:40:00.000Z' });
  assert.equal(n.diagnosticoId, UUID);
  assert.equal(n.salvoEm, '2026-12-19T18:40:00.000Z');

  for (const diagnosticoId of ['abc', 7, '3f1c0a6e2b7d4c1a9e550a1b2c3d4e5f']) {
    assert.equal(normalizarEstado({ v: 1, diagnosticoId, salvoEm: '2026-12-19T18:40:00.000Z' }).diagnosticoId, null, String(diagnosticoId));
  }
});

test('normalizarEstado: salvoEm inválido vira null; sem diagnosticoId, salvoEm também some', () => {
  assert.equal(normalizarEstado({ v: 1, diagnosticoId: UUID, salvoEm: 'não é data' }).salvoEm, null);
  assert.equal(normalizarEstado({ v: 1, diagnosticoId: UUID, salvoEm: 123 }).salvoEm, null);
  const semId = normalizarEstado({ v: 1, salvoEm: '2026-12-19T18:40:00.000Z' });
  assert.equal(semId.diagnosticoId, null);
  assert.equal(semId.salvoEm, null);
});

test('slugRestaurante e nomeArquivoPdf: acentos, símbolos e vazio', () => {
  const casos = [
    ['Cantina da Nona', 'cantina-da-nona', 'diagnostico-lvo-cantina-da-nona.pdf'],
    ['  Açaí & Cia  ', 'acai-cia', 'diagnostico-lvo-acai-cia.pdf'],
    ['', 'restaurante', 'diagnostico-lvo-restaurante.pdf'],
    ['!!!', 'restaurante', 'diagnostico-lvo-restaurante.pdf'],
  ];
  for (const [entrada, slug, arquivo] of casos) {
    assert.equal(slugRestaurante(entrada), slug, entrada);
    assert.equal(nomeArquivoPdf(entrada), arquivo, entrada);
  }
  assert.equal(slugRestaurante('a'.repeat(50)).length, 40);
});

test('textoWhatsAppCurto: texto exato, sem restaurante a linha some, URL com ?r=', () => {
  const url = `https://metodolvo.com/?r=${UUID}`;
  const texto = textoWhatsAppCurto({
    restaurante: '  Cantina da Nona ',
    operacao: OPERACAO_OK,
    respostas: respostasLVO(),
    url,
  });
  assert.equal(texto, [
    '*Diagnóstico Método LVO*',
    'Restaurante: Cantina da Nona',
    '',
    'Lucro: 7/10 (Alerta)',
    'Vendas: 8/10 (Saudável)',
    'Operacional: 3/10 (Crítico)',
    '',
    'Faturamento do último mês: R$ 52.000',
    'Pessoas: 6',
    'Marketing: R$ 1.500',
    '',
    `Ver o diagnóstico: ${url}`,
  ].join('\n'));

  const semNome = textoWhatsAppCurto({ restaurante: '   ', operacao: OPERACAO_OK, respostas: respostasLVO(), url });
  assert.ok(!semNome.split('\n').some((l) => l.startsWith('Restaurante:')));
  assert.equal(semNome.split('\n').at(-1), `Ver o diagnóstico: ${url}`);

  const semOp = textoWhatsAppCurto({ restaurante: 'Cantina', operacao: {}, respostas: respostasLVO(), url });
  assert.ok(!semOp.includes('Faturamento do último mês'));
  assert.ok(!semOp.includes('Pessoas:'));
});

test('rotuloResposta: sim, parcial e nao', () => {
  assert.equal(rotuloResposta('sim'), 'Sim');
  assert.equal(rotuloResposta('parcial'), 'Mais ou menos');
  assert.equal(rotuloResposta('nao'), 'Não');
  assert.equal(rotuloResposta('talvez'), '');
});

test('listaRespostas: 15 itens, complemento só em sim/parcial com texto', () => {
  const respostas = respostasLVO();
  const grupos = listaRespostas(respostas, { L1: '12%', L3: 'há 2 meses', L4: 'não deve aparecer', O2: '  ', V2: '3 novos' });
  assert.deepEqual(grupos.map((g) => g.pilar), ['L', 'V', 'O']);
  const itens = grupos.flatMap((g) => g.itens);
  assert.equal(itens.length, 15);
  assert.deepEqual(itens.map((i) => i.id), PERGUNTAS.map((p) => p.id));
  const porId = Object.fromEntries(itens.map((i) => [i.id, i]));
  assert.equal(porId.L1.rotulo, 'Sim');
  assert.equal(porId.L1.complemento, '12%');
  assert.equal(porId.L3.rotulo, 'Mais ou menos');
  assert.equal(porId.L3.complemento, 'há 2 meses');
  assert.equal(porId.L4.rotulo, 'Não');
  assert.equal(porId.L4.complemento, '');
  assert.equal(porId.O2.complemento, '');
  assert.equal(porId.V2.complemento, '3 novos');
  assert.equal(porId.L1.titulo, 'Lucro Líquido Real');
});

test('formatarDataHoraBRT: 18:40 UTC vira 15:40 em São Paulo', () => {
  const texto = formatarDataHoraBRT('2026-12-19T18:40:00.000Z');
  assert.ok(texto.includes('19/12/2026'), texto);
  assert.ok(texto.includes('15:40'), texto);
  assert.equal(formatarDataHoraBRT('não é data'), '');
  assert.equal(formatarDataHoraBRT(''), '');
});
