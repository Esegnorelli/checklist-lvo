// Módulo puro do Checklist LVO: dados, pontuação, faixas, geometria e estado.
// Sem DOM nem APIs do Node: o mesmo arquivo roda no navegador e no `node --test`.

const TITULO = 'Diagnóstico Método LVO — Lucro, Vendas e Operacional';
const TELAS = ['inicio', 'pergunta', 'resultado'];

// ---------- Dados ----------

export const PILARES = [
  {
    id: 'L', nome: 'Lucro', subtitulo: 'Financeiro & Margem', rotuloNota: 'Seu Lucro', cor: '#FEA934',
    objetivo: 'Objetivo: medir se o dono tem controle real do dinheiro que sobra ou se opera no "achismo".',
  },
  {
    id: 'V', nome: 'Vendas', subtitulo: 'Comercial & Marketing', rotuloNota: 'Suas Vendas', cor: '#A6E85A',
    objetivo: 'Objetivo: medir se o restaurante atrai clientes de forma previsível e faz o cliente gastar mais.',
  },
  {
    id: 'O', nome: 'Operacional', subtitulo: 'Processos & Equipe', rotuloNota: 'Seu Operacional', cor: '#D6D0CB',
    objetivo: 'Objetivo: medir se o restaurante funciona com padrão e qualidade mesmo sem o dono estar em cima.',
  },
];

const PERGUNTAS_BRUTAS = [
  ['L1', 'Lucro Líquido Real', 'Você sabe com certeza absoluta qual é o seu lucro líquido atual (o que sobra limpo após pagar todas as contas, impostos e retiradas)?', 'Se Sim: Qual é a % ou valor?'],
  ['L2', 'CMV (Custo de Mercadoria Vendida)', 'Você sabe com certeza absoluta qual é o seu CMV atual?', 'Se Sim: Qual é a % atual?'],
  ['L3', 'Ficha Técnica e Precificação', 'Todos os pratos e bebidas do seu cardápio possuem ficha técnica atualizada com a margem de lucro real definida?', 'Se Sim: Quando foi a última vez que você atualizou os preços dos insumos?'],
  ['L4', 'DRE e Fluxo de Caixa (Separação PF/PJ)', 'Você fecha o seu DRE (Demonstrativo de Resultado) todo mês e mantém as contas pessoais 100% separadas das contas do restaurante?', 'Se Sim: Você analisa o fechamento até qual dia do mês seguinte?'],
  ['L5', 'Ponto de Equilíbrio e Despesas Fixas', 'Você sabe exatamente quanto o restaurante precisa faturar no mês apenas para pagar as contas (ponto de equilíbrio) e qual o peso da folha de pagamento + custos fixos?', 'Se Sim: Qual é o valor do seu ponto de equilíbrio?'],
  ['V1', 'Ticket Médio', 'Você sabe exatamente qual é o seu ticket médio atual (por mesa/cliente no salão e no delivery)?', 'Se Sim: Qual é o valor?'],
  ['V2', 'Novos Clientes vs. Recorrentes', 'Você sabe quantos clientes novos entram por mês e quantos são clientes recorrentes (que voltam)?', 'Se Sim: Qual a proporção ou número aproximado?'],
  ['V3', 'Engenharia de Cardápio (Curva ABC)', 'Você sabe quais são os 5 pratos mais vendidos (maior volume) e quais são os 5 que deixam mais dinheiro no caixa (maior margem)?', 'Se Sim: Quais são os seus carros-chefe?'],
  ['V4', 'Venda Sugestiva / Upsell', 'Sua equipe de atendimento é treinada e estimulada a oferecer adicionais, bebidas, entradas ou sobremesas para aumentar o pedido?', 'Se Sim: Você mede quem vende mais?'],
  ['V5', 'Previsibilidade de Aquisição (Canais e Marketing)', 'Você tem ações contínuas e previsíveis para atrair clientes (Instagram, tráfego pago, Google Meu Negócio, base de WhatsApp) e sabe de onde vem a maioria dos seus pedidos?', 'Se Sim: Qual canal mais traz clientes hoje?'],
  ['O1', 'Produtividade / Faturamento por Pessoa', 'Você sabe qual é o faturamento por pessoa (colaborador) na sua operação?', 'Se Sim: Qual é o valor médio atual?'],
  ['O2', 'Processos e POPs', 'Você tem checklists diários (abertura/fechamento), listas de produção e manuais de POP (Procedimento Operacional Padrão) bem definidos e em uso pela equipe?', 'Se Sim: A equipe segue esses checklists todos os dias sem precisar de cobrança?'],
  ['O3', 'Rituais de Engajamento e Treinamento', 'Você tem alinhamentos semanais, rituais de engajamento (ex: briefing pré-turno) e treinamentos constantes para o time?', 'Se Sim: Com que frequência acontecem?'],
  ['O4', 'Controle de Estoque e Desperdício', 'Você faz inventário (contagem de estoque) periódico e controla as perdas e desperdícios da cozinha?', 'Se Sim: Qual a frequência da contagem (semanal, quinzenal, mensal)?'],
  ['O5', 'Padrão de Tempo e Experiência (SLA)', 'Você monitora e tem metas claras para o tempo de saída dos pratos da cozinha/bar e para o índice de reclamações/avaliações dos clientes (Google, iFood, etc.)?', 'Se Sim: Qual o seu tempo médio de espera hoje?'],
];

export const PERGUNTAS = PERGUNTAS_BRUTAS.map(([id, titulo, texto, seSim]) => ({ id, pilar: id[0], titulo, texto, seSim }));

export const OPCOES = [
  { valor: 'sim', rotulo: 'Sim', pontos: 2 },
  { valor: 'parcial', rotulo: 'Mais ou menos / Estimo', pontos: 1 },
  { valor: 'nao', rotulo: 'Não', pontos: 0 },
];

export const FAIXAS = [
  { id: 'critico', rotulo: 'Crítico', min: 0, max: 4, texto: 'Operando no escuro, alto risco de prejuízo invisível.' },
  { id: 'alerta', rotulo: 'Alerta', min: 5, max: 7, texto: 'Tem alguma noção, mas ainda deixa muito dinheiro na mesa por falta de padrão.' },
  { id: 'saudavel', rotulo: 'Saudável', min: 8, max: 10, texto: 'Gestão previsível e pronta para escalar.' },
];

// ---------- Pontuação e faixas ----------

const valida = (valor) => OPCOES.some((o) => o.valor === valor);

export function pontos(valor) {
  const opcao = OPCOES.find((o) => o.valor === valor);
  if (!opcao) throw new TypeError(`Resposta desconhecida: ${String(valor)}`);
  return opcao.pontos;
}

export function calcularNotas(respostas) {
  const notas = { L: 0, V: 0, O: 0 };
  for (const p of PERGUNTAS) {
    if (valida(respostas[p.id])) notas[p.pilar] += pontos(respostas[p.id]);
  }
  return notas;
}

export const completo = (respostas) => PERGUNTAS.every((p) => valida(respostas[p.id]));

export function faixaDaNota(nota) {
  if (!Number.isInteger(nota) || nota < 0 || nota > 10) throw new RangeError(`Nota fora de 0 a 10: ${nota}`);
  return FAIXAS.find((f) => nota >= f.min && nota <= f.max);
}

// ---------- Progresso e navegação ----------

export function progresso(indice, respostas) {
  const atual = PERGUNTAS[indice];
  const doPilar = PERGUNTAS.filter((p) => p.pilar === atual.pilar);
  return {
    numero: indice + 1,
    total: PERGUNTAS.length,
    pilar: atual.pilar,
    posicaoNoPilar: doPilar.indexOf(atual) + 1,
    totalNoPilar: doPilar.length,
    segmentos: PERGUNTAS.map((p, i) => ({
      id: p.id,
      pilar: p.pilar,
      estado: i === indice ? 'atual' : valida(respostas[p.id]) ? 'respondida' : 'pendente',
    })),
  };
}

export const podeAvancar = (estado) => valida(estado.respostas[PERGUNTAS[estado.indice].id]);

// ---------- Complementos e compartilhar ----------

const textoDe = (complementos, id) => (typeof complementos[id] === 'string' ? complementos[id].trim() : '');

export function resumoComplementos(respostas, complementos) {
  return PILARES.map((pilar) => ({
    pilar: pilar.id,
    nome: pilar.nome,
    itens: PERGUNTAS.filter((p) => p.pilar === pilar.id && respostas[p.id] === 'sim' && textoDe(complementos, p.id)).map((p) => ({
      id: p.id,
      titulo: p.titulo,
      seSim: p.seSim,
      resposta: textoDe(complementos, p.id),
    })),
  })).filter((grupo) => grupo.itens.length > 0);
}

export function textoCompartilhar({ restaurante, respostas, complementos, url }) {
  const notas = calcularNotas(respostas);
  const nome = (restaurante ?? '').trim();
  const linhas = [`*${TITULO}*`];
  if (nome) linhas.push(`Restaurante: ${nome}`);
  linhas.push('');
  for (const p of PILARES) linhas.push(`${p.rotuloNota}: ${notas[p.id]}/10 (${faixaDaNota(notas[p.id]).rotulo})`);
  const resumo = resumoComplementos(respostas, complementos);
  if (resumo.length > 0) {
    linhas.push('', 'Respostas complementares:');
    for (const grupo of resumo) {
      linhas.push(grupo.nome);
      for (const item of grupo.itens) linhas.push(`• ${item.titulo}: ${item.resposta}`);
    }
  }
  linhas.push('', '0 fica na ponta, 10 no centro (Equilíbrio Ideal).', `Faça o seu: ${url}`);
  return linhas.join('\n');
}

// ---------- Estado ----------

export const estadoInicial = () => ({ v: 1, tela: 'inicio', restaurante: '', indice: 0, respostas: {}, complementos: {} });

const objeto = (x) => (x && typeof x === 'object' ? x : {});

export function normalizarEstado(bruto) {
  if (!bruto || typeof bruto !== 'object' || bruto.v !== 1) return estadoInicial();
  const rb = objeto(bruto.respostas);
  const cb = objeto(bruto.complementos);
  const respostas = {};
  const complementos = {};
  for (const { id } of PERGUNTAS) {
    if (valida(rb[id])) respostas[id] = rb[id];
    if (typeof cb[id] === 'string') complementos[id] = cb[id].slice(0, 120);
  }
  let tela = TELAS.includes(bruto.tela) ? bruto.tela : 'inicio';
  let indice = Number.isFinite(bruto.indice) ? Math.min(PERGUNTAS.length - 1, Math.max(0, Math.round(bruto.indice))) : 0;
  if (tela === 'resultado' && !completo(respostas)) {
    tela = 'pergunta';
    indice = PERGUNTAS.findIndex((p) => !respostas[p.id]);
  }
  const restaurante = typeof bruto.restaurante === 'string' ? bruto.restaurante.slice(0, 60) : '';
  return { v: 1, tela, restaurante, indice, respostas, complementos };
}

// ---------- Geometria do triângulo (escala invertida: 0 no vértice, 10 no baricentro) ----------

const congelar = (obj) => {
  for (const valor of Object.values(obj)) if (valor && typeof valor === 'object') congelar(valor);
  return Object.freeze(obj);
};

const LADO = 236;
const ALTURA = (LADO * Math.sqrt(3)) / 2;
const VERTICES = {
  L: { x: 180, y: 68 },
  V: { x: 180 + LADO / 2, y: 68 + ALTURA },
  O: { x: 180 - LADO / 2, y: 68 + ALTURA },
};
const CENTRO = {
  x: (VERTICES.L.x + VERTICES.V.x + VERTICES.O.x) / 3,
  y: (VERTICES.L.y + VERTICES.V.y + VERTICES.O.y) / 3,
};

export const GEO = congelar({
  viewBox: '0 0 360 316',
  larguraVB: 360,
  alturaVB: 316,
  lado: LADO,
  altura: ALTURA,
  vertices: VERTICES,
  centro: CENTRO,
  R: LADO / Math.sqrt(3), // baricentro → vértice
  r: LADO / (2 * Math.sqrt(3)), // baricentro → base
  versores: { L: { x: 0, y: -1 }, V: { x: Math.sqrt(3) / 2, y: 0.5 }, O: { x: -Math.sqrt(3) / 2, y: 0.5 } },
  raioMarcador: 7,
  raioRotulo: 11,
  distRotulo: 22,
  raioLetra: 13,
  distLetra: 50,
  raioHalo: 18,
  raioHaloEquilibrio: 24,
  raioAnelCentro: 8,
  raioPontoCentro: 3.5,
  // deslocamento da marca "0" em relação ao vértice (fora do triângulo)
  marcaZero: { L: { x: 18, y: 3 }, V: { x: -10, y: 10 * Math.sqrt(3) }, O: { x: 10, y: 10 * Math.sqrt(3) } },
  tamanhoMarca: 10,
  tamanhoRotulo: 11,
  tamanhoLetra: 15,
  // textos do centro: deslocamento vertical (do baricentro) do centro do texto
  textosCentro: [
    { texto: '10', dy: 33, tamanho: 10, peso: 700 },
    { texto: 'Equilíbrio', dy: 45, tamanho: 11, peso: 600 },
    { texto: 'Ideal', dy: 56, tamanho: 11, peso: 600 },
  ],
});

// P = Vértice + (nota/10)·(Centro − Vértice), escrito de modo que nota 0 e 10 sejam exatos.
export function pontoNaMediana(vertice, centro, nota) {
  const t = nota / 10;
  return { x: vertice.x * (1 - t) + centro.x * t, y: vertice.y * (1 - t) + centro.y * t };
}

const deslocar = (p, u, dist) => ({ x: p.x + u.x * dist, y: p.y + u.y * dist });

export function layoutTriangulo(notas) {
  const equilibrio = PILARES.every((p) => notas[p.id] === 10);
  const pilares = PILARES.map(({ id, cor }) => ({
    id,
    nota: notas[id],
    cor,
    ponto: pontoNaMediana(GEO.vertices[id], GEO.centro, notas[id]),
    letra: deslocar(GEO.vertices[id], GEO.versores[id], GEO.distLetra),
  }));
  for (const p of pilares) p.rotulo = deslocar(p.ponto, GEO.versores[p.id], GEO.distRotulo);
  return {
    viewBox: GEO.viewBox,
    externo: PILARES.map((p) => GEO.vertices[p.id]),
    interno: pilares.map((p) => p.ponto),
    centro: GEO.centro,
    equilibrio,
    halo: equilibrio ? { r: GEO.raioHaloEquilibrio, destaque: true } : { r: GEO.raioHalo, destaque: false },
    guias: PILARES.map((p) => ({ de: GEO.vertices[p.id], ate: GEO.centro })),
    pilares,
    marcasZero: PILARES.map((p) => ({ x: GEO.vertices[p.id].x + GEO.marcaZero[p.id].x, y: GEO.vertices[p.id].y + GEO.marcaZero[p.id].y })),
    textosCentro: GEO.textosCentro.map(({ texto, dy, tamanho, peso }) => ({ texto, x: GEO.centro.x, y: GEO.centro.y + dy, tamanho, peso })),
  };
}
