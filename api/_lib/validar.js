import {
  PERGUNTAS, CAMPOS_OPERACAO, operacaoCompleta, calcularNotas, faixaDaNota, pedeComplemento,
} from '../../public/lvo.js';

const IDS = new Set(PERGUNTAS.map((p) => p.id));
const CAMPOS = CAMPOS_OPERACAO.map((c) => c.id);
const RESPOSTAS = new Set(['sim', 'parcial', 'nao']);

const objetoSimples = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

export function validarPayload(bruto) {
  if (!objetoSimples(bruto)) return { ok: false };

  let restaurante = '';
  if (bruto.restaurante !== undefined && bruto.restaurante !== null) {
    if (typeof bruto.restaurante !== 'string') return { ok: false };
    restaurante = bruto.restaurante.trim();
    if (restaurante.length > 60) return { ok: false };
  }

  if (!objetoSimples(bruto.operacao)) return { ok: false };
  const chavesOp = Object.keys(bruto.operacao);
  if (chavesOp.length !== CAMPOS.length || CAMPOS.some((id) => !chavesOp.includes(id))) return { ok: false };
  const operacao = {};
  for (const id of CAMPOS) {
    const valor = bruto.operacao[id];
    if (typeof valor !== 'string' || valor.length < 1 || valor.length > 16) return { ok: false };
    operacao[id] = valor;
  }
  if (!operacaoCompleta(operacao)) return { ok: false };

  if (!objetoSimples(bruto.respostas)) return { ok: false };
  const chavesResp = Object.keys(bruto.respostas);
  if (chavesResp.length !== PERGUNTAS.length || PERGUNTAS.some((p) => !chavesResp.includes(p.id))) return { ok: false };
  const respostas = {};
  for (const { id } of PERGUNTAS) {
    const valor = bruto.respostas[id];
    if (!RESPOSTAS.has(valor)) return { ok: false };
    respostas[id] = valor;
  }

  const complementosBrutos = bruto.complementos === undefined ? {} : bruto.complementos;
  if (!objetoSimples(complementosBrutos)) return { ok: false };
  for (const id of Object.keys(complementosBrutos)) {
    if (!IDS.has(id)) return { ok: false };
  }
  const complementos = {};
  for (const { id } of PERGUNTAS) {
    const valor = complementosBrutos[id];
    if (pedeComplemento(respostas[id])) {
      if (typeof valor !== 'string') return { ok: false };
      const texto = valor.trim();
      if (texto.length < 1 || texto.length > 120 || valor.length > 120) return { ok: false };
      complementos[id] = valor;
    } else if (valor !== undefined) {
      if (typeof valor !== 'string' || valor.length > 120) return { ok: false };
      complementos[id] = valor;
    }
  }

  return { ok: true, dados: { restaurante, operacao, respostas, complementos } };
}

export function registroParaGravar(dados) {
  const notas = calcularNotas(dados.respostas);
  const complementos = {};
  for (const { id } of PERGUNTAS) {
    const valor = dados.complementos[id];
    if (typeof valor !== 'string') continue;
    const cortado = valor.slice(0, 120);
    if (cortado.trim() !== '') complementos[id] = cortado;
  }
  return {
    restaurante: dados.restaurante || null,
    operacao: dados.operacao,
    respostas: dados.respostas,
    complementos,
    notas,
    faixas: {
      L: faixaDaNota(notas.L).id,
      V: faixaDaNota(notas.V).id,
      O: faixaDaNota(notas.O).id,
    },
    versao: 'v3',
  };
}
