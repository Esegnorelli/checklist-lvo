// Camada de DOM: estado, telas, eventos, SVG, compartilhar. Toda conta e todo dado vêm de lvo.js.
import {
  PILARES, PERGUNTAS, OPCOES, FAIXAS, GEO, CAMPOS_OPERACAO,
  calcularNotas, faixaDaNota, progresso, pedeComplemento, pendencia, resumoComplementos,
  lerReais, formatarValor, errosOperacao, operacaoCompleta, resumoOperacao,
  textoCompartilhar, estadoInicial, normalizarEstado, layoutTriangulo,
  ehUuid, formatarDataHoraBRT, textoWhatsAppCurto, listaRespostas,
} from './lvo.js';
import { carregarJsPdf, gerarDiagnosticoPdf, baixarPdf } from './pdf.js';

const CHAVE = 'lvo:v1';
const ULTIMA = PERGUNTAS.length - 1;
const $ = (id) => document.getElementById(id);

function h(tag, classe, texto) {
  const el = document.createElement(tag);
  if (classe) el.className = classe;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

// Aviso de erro abaixo do campo: `<p id="{campo}-erro">` fica sempre no DOM e vazio quando não há erro.
function marcarErro(input, mensagem) {
  if (mensagem) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
  $(`${input.id}-erro`).textContent = mensagem;
}

// ---------- Estado ----------

let estado;
try {
  estado = normalizarEstado(JSON.parse(localStorage.getItem(CHAVE)));
} catch {
  estado = estadoInicial(); // armazenamento bloqueado ou JSON corrompido
}
if (estado.tela !== 'resultado') estado.tela = 'inicio'; // reabrir no Início, com "Continuar"

let modoLeitura = false;
let envioEmCurso = null;

function salvar() {
  if (modoLeitura) return;
  try {
    localStorage.setItem(CHAVE, JSON.stringify(estado));
  } catch {
    // sem armazenamento (ex.: Safari privado): o app segue só em memória
  }
}

// ---------- Telas ----------

const telas = {
  inicio: $('tela-inicio'), dados: $('tela-dados'), transicao: $('tela-transicao'), pergunta: $('tela-pergunta'), resultado: $('tela-resultado'),
};
const renders = { inicio: renderInicio, dados: renderDados, transicao: renderTransicao, pergunta: renderPergunta, resultado: renderResultado };
const focos = { inicio: 'titulo-inicio', dados: 'titulo-dados', transicao: 'titulo-transicao', pergunta: 'p-texto', resultado: 'titulo-resultado' };

function mostrar(tela, foco = true) {
  estado.tela = tela;
  for (const [nome, el] of Object.entries(telas)) el.hidden = nome !== tela;
  renders[tela]();
  salvar();
  if (foco) {
    window.scrollTo(0, 0);
    $(focos[tela]).focus({ preventScroll: true });
  }
}

function mostrarInicioComAviso(mensagem) {
  estado.tela = 'inicio';
  for (const [nome, el] of Object.entries(telas)) el.hidden = nome !== 'inicio';
  renderInicio();
  const aviso = $('aviso-link');
  aviso.hidden = false;
  aviso.textContent = mensagem;
  window.scrollTo(0, 0);
  $('titulo-inicio').focus({ preventScroll: true });
}

// ---------- Início ----------

function renderInicio() {
  $('restaurante').value = estado.restaurante;
  $('btn-continuar').hidden = Object.keys(estado.respostas).length === 0;
  $('continuar-info').textContent = `(pergunta ${estado.indice + 1}/${PERGUNTAS.length})`;
}

$('restaurante').addEventListener('input', (e) => {
  estado.restaurante = e.target.value;
  salvar();
});

$('form-inicio').addEventListener('submit', (e) => {
  e.preventDefault();
  estado = { ...estadoInicial(), restaurante: estado.restaurante, operacao: estado.operacao };
  mostrar('dados');
});

$('btn-continuar').addEventListener('click', () => mostrar(operacaoCompleta(estado.operacao) ? 'pergunta' : 'dados'));

// ---------- Dados da operação ----------

const camposOperacao = CAMPOS_OPERACAO.map((campo) => ({ ...campo, input: $(`op-${campo.id}`) }));

function renderDados() {
  for (const { id, input } of camposOperacao) {
    input.value = estado.operacao[id] ?? '';
    marcarErro(input, '');
  }
}

camposOperacao.forEach(({ id, tipo, input }, i) => {
  input.addEventListener('input', () => {
    if (input.value) estado.operacao[id] = input.value;
    else delete estado.operacao[id];
    salvar();
    marcarErro(input, '');
  });
  if (tipo === 'reais') {
    // Sem máscara ao digitar (o cursor pula no Android): formata só ao sair do campo.
    input.addEventListener('change', () => {
      const n = lerReais(input.value);
      if (n === null) return;
      const formatado = formatarValor(n);
      if (formatado.length > input.maxLength) return; // não estourar o limite que o armazenamento aceita
      input.value = formatado;
      estado.operacao[id] = formatado;
      salvar();
    });
  }
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || i === camposOperacao.length - 1) return;
    e.preventDefault(); // o Retorno do teclado passa ao próximo campo; só o último envia
    camposOperacao[i + 1].input.focus();
  });
});

$('form-dados').addEventListener('submit', (e) => {
  e.preventDefault();
  const erros = errosOperacao(estado.operacao);
  for (const { id, input } of camposOperacao) marcarErro(input, erros[id] ?? '');
  const primeiro = camposOperacao.find(({ id }) => erros[id]);
  if (primeiro) return primeiro.input.focus();
  mostrar('transicao');
});

$('btn-dados-voltar').addEventListener('click', () => mostrar('inicio'));

// ---------- Transição ----------

function renderTransicao() {
  const ideal = { L: 10, V: 10, O: 10 };
  $('t-triangulo').innerHTML = svgTriangulo(layoutTriangulo(ideal), ideal, 'svg-ideal');
}

$('btn-transicao-voltar').addEventListener('click', () => mostrar('dados'));

$('btn-iniciar-perguntas').addEventListener('click', () => mostrar('pergunta'));

// ---------- Pergunta ----------

$('p-opcoes').append(...OPCOES.map((o) => {
  const label = h('label', 'opcao');
  const input = h('input');
  input.type = 'radio';
  input.name = 'resp';
  input.value = o.valor;
  const caixa = h('span', 'caixa');
  caixa.append(h('span', 'ind'), o.rotulo);
  label.append(input, caixa);
  return label;
}));

const perguntaAtual = () => PERGUNTAS[estado.indice];

function renderPergunta() {
  const q = perguntaAtual();
  const pilar = PILARES.find((p) => p.id === q.pilar);
  const prog = progresso(estado.indice, estado.respostas);

  $('p-pilar').textContent = `Pilar ${pilar.nome} · ${prog.posicaoNoPilar} de ${prog.totalNoPilar}`;
  $('p-contagem').textContent = `${prog.numero}/${prog.total}`;
  const barra = $('p-barra');
  barra.setAttribute('aria-valuenow', prog.numero);
  barra.setAttribute('aria-valuetext', `Pergunta ${prog.numero} de ${prog.total}`);
  barra.replaceChildren(...PILARES.map((p) => {
    const grupo = h('div', p.id === prog.pilar ? 'grupo atual' : 'grupo');
    const segs = h('div', 'segs');
    segs.append(...prog.segmentos.filter((s) => s.pilar === p.id).map((s) => h('span', `seg ${s.estado}`)));
    grupo.append(segs, h('span', 'grupo-nome', p.nome));
    return grupo;
  }));

  $('p-subtitulo').textContent = pilar.subtitulo;
  $('p-objetivo').textContent = pilar.objetivo;
  $('p-objetivo').hidden = prog.posicaoNoPilar !== 1;
  $('p-titulo').textContent = q.titulo;
  $('p-texto').textContent = q.texto;
  for (const r of document.querySelectorAll('input[name="resp"]')) r.checked = r.value === estado.respostas[q.id];
  $('p-seSim').textContent = q.rotuloComplemento;
  $('p-complemento').value = estado.complementos[q.id] ?? '';
  marcarErro($('p-complemento'), '');
  atualizarPergunta();
}

function atualizarPergunta() {
  $('p-extra').hidden = !pedeComplemento(estado.respostas[perguntaAtual().id]);
  $('btn-avancar').disabled = pendencia(estado) === 'resposta';
  $('btn-avancar').textContent = estado.indice === ULTIMA ? 'Ver resultado' : 'Avançar →';
}

$('p-opcoes').addEventListener('change', (e) => {
  estado.respostas[perguntaAtual().id] = e.target.value;
  if (!pedeComplemento(e.target.value)) marcarErro($('p-complemento'), '');
  salvar();
  atualizarPergunta();
});

$('p-complemento').addEventListener('input', (e) => {
  const id = perguntaAtual().id;
  if (e.target.value) estado.complementos[id] = e.target.value;
  else delete estado.complementos[id];
  salvar();
  marcarErro(e.target, '');
});

$('btn-voltar').addEventListener('click', () => {
  if (estado.indice === 0) return mostrar('transicao');
  estado.indice -= 1;
  mostrar('pergunta');
});

// Cobre o clique em Avançar e o Enter no campo.
$('form-pergunta').addEventListener('submit', (e) => {
  e.preventDefault();
  const falta = pendencia(estado);
  if (falta === 'complemento') {
    const campo = $('p-complemento');
    marcarErro(campo, 'Preencha este campo para avançar.');
    campo.focus();
    return;
  }
  if (falta) return;
  if (estado.indice === ULTIMA) return mostrar('resultado');
  estado.indice += 1;
  mostrar('pergunta');
});

// ---------- Resultado ----------

const f2 = (n) => n.toFixed(2);

// Só números e textos fixos entram na string, então innerHTML é seguro.
function svgTriangulo(l, notas, idBase = 'svg') {
  const pts = (lista) => lista.map((p) => `${f2(p.x)},${f2(p.y)}`).join(' ');
  const circulo = (p, r, attrs) => `<circle cx="${f2(p.x)}" cy="${f2(p.y)}" r="${r}" ${attrs}/>`;
  const texto = (p, classe, conteudo, attrs = '') => `<text class="${classe}" x="${f2(p.x)}" y="${f2(p.y)}" dy=".35em" ${attrs}>${conteudo}</text>`;
  const desc = `${PILARES.map((p) => `${p.nome} ${notas[p.id]} de 10`).join(', ')}. Zero fica na ponta, dez no centro (Equilíbrio Ideal).`;

  return `<svg viewBox="${l.viewBox}" role="img" aria-labelledby="${idBase}-titulo ${idBase}-desc">
<title id="${idBase}-titulo">Triângulo LVO</title><desc id="${idBase}-desc">${desc}</desc>
<polygon class="tri-externo" points="${pts(l.externo)}"/>
${l.guias.map((g) => `<line class="tri-guia" x1="${f2(g.de.x)}" y1="${f2(g.de.y)}" x2="${f2(g.ate.x)}" y2="${f2(g.ate.y)}"/>`).join('')}
${circulo(l.centro, l.halo.r, `class="${l.halo.destaque ? 'halo halo-eq' : 'halo'}"`)}
${l.equilibrio ? '' : `<polygon class="tri-interno" points="${pts(l.interno)}"/>`}
${l.marcasZero.map((m) => texto(m, 'txt zero', '0', `font-size="${GEO.tamanhoMarca}"`)).join('')}
${l.textosCentro.map((t) => texto(t, 'txt centro', t.texto, `font-size="${t.tamanho}" font-weight="${t.peso}"`)).join('')}
${l.pilares.map((p) => circulo(p.ponto, GEO.raioMarcador, `class="marcador" fill="${p.cor}"`)).join('')}
${circulo(l.centro, GEO.raioAnelCentro, 'class="anel"')}
${circulo(l.centro, GEO.raioPontoCentro, 'class="ponto-centro"')}
${l.pilares.map((p) => circulo(p.rotulo, GEO.raioRotulo, `class="rotulo" stroke="${p.cor}"`) + texto(p.rotulo, 'num', p.nota, `font-size="${GEO.tamanhoRotulo}" fill="${p.cor}"`)).join('')}
${l.pilares.map((p) => circulo(p.letra, GEO.raioLetra, `fill="${p.cor}"`) + texto(p.letra, 'letra', p.id, `font-size="${GEO.tamanhoLetra}"`)).join('')}
</svg>`;
}

function cartaoNota(pilar, nota) {
  const faixa = faixaDaNota(nota);
  const selo = h('span', 'selo-letra', pilar.id);
  selo.style.background = pilar.cor;
  const topo = h('div', 'nota-topo');
  topo.append(selo, h('h2', 'nota-titulo', `${pilar.rotuloNota}: ${nota}/10`));
  const card = h('article', 'nota-card');
  card.append(topo, h('span', `faixa ${faixa.id}`, faixa.rotulo), h('p', 'nota-texto', faixa.texto));
  return card;
}

function mostrarBadge(tipo) {
  const el = $('r-status');
  if (modoLeitura) {
    el.hidden = true;
    el.textContent = '';
    return;
  }
  const textos = { salvando: 'Salvando...', salvo: 'Salvo no histórico', offline: 'Não salvo (sem conexão)' };
  el.hidden = false;
  el.textContent = textos[tipo] || '';
}

function atualizarData() {
  const el = $('r-data');
  const texto = estado.salvoEm ? formatarDataHoraBRT(estado.salvoEm) : '';
  el.textContent = texto;
  el.hidden = !texto;
}

async function garantirSalvo() {
  if (modoLeitura) return;
  if (estado.diagnosticoId) {
    mostrarBadge('salvo');
    atualizarData();
    return;
  }
  if (envioEmCurso) return envioEmCurso;
  mostrarBadge('salvando');
  envioEmCurso = (async () => {
    try {
      const res = await fetch('/api/diagnosticos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          restaurante: estado.restaurante,
          operacao: estado.operacao,
          respostas: estado.respostas,
          complementos: estado.complementos,
        }),
      });
      if (!res.ok) throw new Error('falha');
      const dados = await res.json();
      if (!ehUuid(dados.id)) throw new Error('falha');
      estado.diagnosticoId = dados.id.toLowerCase();
      estado.salvoEm = typeof dados.created_at === 'string' ? dados.created_at : null;
      salvar();
      mostrarBadge('salvo');
      atualizarData();
    } catch {
      mostrarBadge('offline');
    } finally {
      envioEmCurso = null;
    }
  })();
  return envioEmCurso;
}

function renderRespostasLeitura() {
  const caixa = $('r-respostas');
  if (!modoLeitura) {
    caixa.hidden = true;
    caixa.replaceChildren();
    return;
  }
  const grupos = listaRespostas(estado.respostas, estado.complementos);
  caixa.hidden = false;
  caixa.replaceChildren(h('h2', 'sec-titulo', 'Respostas'), ...grupos.map((grupo) => {
    const dl = h('dl');
    for (const item of grupo.itens) {
      const dt = h('dt');
      dt.append(h('strong', undefined, item.titulo));
      const partes = [item.rotulo];
      if (item.complemento) partes.push(item.complemento);
      dl.append(dt, h('dd', undefined, partes.join(' — ')));
    }
    const bloco = h('section');
    bloco.append(h('h3', undefined, grupo.nome), dl);
    return bloco;
  }));
}

function renderResultado() {
  const notas = calcularNotas(estado.respostas);
  const layout = layoutTriangulo(notas);
  const nome = estado.restaurante.trim();

  $('r-restaurante').textContent = nome;
  $('r-restaurante').hidden = !nome;
  atualizarData();
  $('r-triangulo').innerHTML = svgTriangulo(layout, notas);
  $('r-equilibrio').hidden = !layout.equilibrio;
  $('r-notas').replaceChildren(...PILARES.map((p) => cartaoNota(p, notas[p.id])));

  const presentes = new Set(PILARES.map((p) => faixaDaNota(notas[p.id]).id));
  $('r-regua').replaceChildren(h('h2', 'sec-titulo', 'Régua'), ...FAIXAS.map((fx) => {
    const item = h('div', presentes.has(fx.id) ? 'regua-item presente' : 'regua-item');
    item.append(h('span', `faixa ${fx.id}`, `${fx.min}–${fx.max} ${fx.rotulo}`), h('p', 'regua-texto', fx.texto));
    return item;
  }));

  const dados = resumoOperacao(estado.operacao);
  const dlOperacao = h('dl');
  for (const { rotulo, valor } of dados) {
    const dt = h('dt');
    dt.append(h('strong', undefined, rotulo));
    dlOperacao.append(dt, h('dd', undefined, valor));
  }
  $('r-operacao').hidden = dados.length === 0;
  $('r-operacao').replaceChildren(h('h2', 'sec-titulo', 'Dados da operação'), dlOperacao);

  const resumo = resumoComplementos(estado.respostas, estado.complementos);
  // No link salvo, a lista completa de Respostas já traz os complementos.
  $('r-complementos').hidden = modoLeitura || resumo.length === 0;
  $('r-complementos').replaceChildren(h('h2', 'sec-titulo', 'Suas respostas complementares'), ...resumo.map((grupo) => {
    const dl = h('dl');
    for (const item of grupo.itens) {
      const dt = h('dt');
      dt.append(h('strong', undefined, item.titulo), h('small', undefined, item.rotuloComplemento));
      dl.append(dt, h('dd', undefined, item.resposta));
    }
    const bloco = h('section');
    bloco.append(h('h3', undefined, grupo.nome), dl);
    return bloco;
  }));

  renderRespostasLeitura();
  $('btn-refazer').hidden = modoLeitura;
  $('btn-fazer-o-meu').hidden = !modoLeitura;
  $('r-copia').hidden = true;
  $('abrir-pdf').hidden = true;
  if (modoLeitura) mostrarBadge('');
  else garantirSalvo();
}

// ---------- Compartilhar, PDF e refazer ----------

let temporizadorToast;
function aviso(mensagem) {
  const toast = $('toast');
  toast.textContent = mensagem;
  toast.classList.add('visivel');
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(() => {
    toast.classList.remove('visivel');
    toast.textContent = '';
  }, 3000);
}

$('btn-compartilhar').addEventListener('click', async () => {
  const id = estado.diagnosticoId;
  const texto = id
    ? textoWhatsAppCurto({
      restaurante: estado.restaurante,
      operacao: estado.operacao,
      respostas: estado.respostas,
      url: `https://metodolvo.com/?r=${id}`,
    })
    : textoCompartilhar({
      restaurante: estado.restaurante,
      operacao: estado.operacao,
      respostas: estado.respostas,
      complementos: estado.complementos,
      url: location.origin + location.pathname,
    });
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Diagnóstico Método LVO', text: texto });
      return;
    } catch (erro) {
      if (erro.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(texto);
    aviso('Resultado copiado! Cole no WhatsApp.');
  } catch {
    const area = $('r-copia-texto');
    $('r-copia').hidden = false;
    area.value = texto;
    area.focus();
    area.select();
  }
});

$('btn-pdf').addEventListener('click', async () => {
  const botao = $('btn-pdf');
  const rotulo = botao.textContent;
  botao.disabled = true;
  botao.textContent = 'Gerando PDF...';
  try {
    const jsPDF = await carregarJsPdf();
    const { doc, nome } = await gerarDiagnosticoPdf(jsPDF, {
      restaurante: estado.restaurante,
      operacao: estado.operacao,
      respostas: estado.respostas,
      complementos: estado.complementos,
      salvoEm: estado.salvoEm,
    });
    const resultado = baixarPdf(doc, nome);
    if (resultado.ios && !resultado.abriu) {
      const link = $('abrir-pdf');
      link.href = resultado.url;
      link.download = nome;
      link.hidden = false;
    }
  } catch {
    aviso('Não foi possível gerar o PDF.');
  } finally {
    botao.disabled = false;
    botao.textContent = rotulo;
  }
});

$('btn-refazer').addEventListener('click', () => {
  if (!confirm('Apagar as respostas e começar de novo?')) return;
  estado = { ...estadoInicial(), restaurante: estado.restaurante, operacao: estado.operacao };
  mostrar('inicio');
});

$('btn-fazer-o-meu').addEventListener('click', () => {
  location.assign('/');
});

function estadoDoRegistro(registro, id) {
  return {
    ...estadoInicial(),
    tela: 'resultado',
    restaurante: typeof registro.restaurante === 'string' ? registro.restaurante : '',
    operacao: registro.operacao && typeof registro.operacao === 'object' ? registro.operacao : {},
    respostas: registro.respostas && typeof registro.respostas === 'object' ? registro.respostas : {},
    complementos: registro.complementos && typeof registro.complementos === 'object' ? registro.complementos : {},
    diagnosticoId: id,
    salvoEm: typeof registro.created_at === 'string' ? registro.created_at : null,
  };
}

async function iniciar() {
  const r = new URLSearchParams(location.search).get('r');
  if (r === null) {
    mostrar(estado.tela, false);
    return;
  }
  if (!ehUuid(r)) {
    mostrarInicioComAviso('Este link de diagnóstico não é válido.');
    return;
  }
  const id = r.toLowerCase();
  try {
    const res = await fetch(`/api/diagnosticos?id=${id}`);
    if (res.status === 404 || res.status === 400) {
      mostrarInicioComAviso('Não encontramos este diagnóstico.');
      return;
    }
    if (!res.ok) throw new Error('falha');
    const registro = await res.json();
    modoLeitura = true;
    estado = estadoDoRegistro(registro, id);
    mostrar('resultado', true);
  } catch {
    mostrarInicioComAviso('Não foi possível abrir este diagnóstico agora.');
  }
}

iniciar();
