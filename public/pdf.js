// Geração do PDF do diagnóstico. Funções de desenho usam DOM/canvas; svgParaPdf é pura.
import {
  PILARES, FAIXAS, GEO, calcularNotas, faixaDaNota, resumoOperacao, listaRespostas,
  formatarDataHoraBRT, layoutTriangulo, nomeArquivoPdf,
} from './lvo.js';

const PAGINA_ALTURA = 841.89;
const MARGEM = 40;
const RODAPE = 36;
const LARGURA = 595.28 - MARGEM * 2;
const LIMITE = PAGINA_ALTURA - MARGEM - RODAPE;

const COR = {
  cabecalho: '#743724',
  cabecalhoTexto: '#FBE9DC',
  titulo: '#743724',
  texto: '#2B1208',
  secundario: '#7A4A38',
  bloco: '#FFF7F0',
  filete: '#F28C28',
  critico: '#B3261E',
  alerta: '#F2B233',
  saudavel: '#2F7D4E',
};

const f2 = (n) => n.toFixed(2);

function textoPdf(valor) {
  return String(valor ?? '').replaceAll('—', '-').replaceAll('·', '/');
}

export function svgParaPdf(layout, notas) {
  const pts = (lista) => lista.map((p) => `${f2(p.x)},${f2(p.y)}`).join(' ');
  const circulo = (p, r, attrs) => `<circle cx="${f2(p.x)}" cy="${f2(p.y)}" r="${r}" ${attrs}/>`;
  const texto = (p, classe, conteudo, attrs = '') => `<text class="txt ${classe}" x="${f2(p.x)}" y="${f2(p.y)}" dy=".35em" ${attrs}>${conteudo}</text>`;
  const estilo = `
    text { text-anchor: middle; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
    .tri-externo { fill: #FBE9DC; fill-opacity: .06; stroke: #FBE9DC; stroke-width: 2; stroke-linejoin: round; }
    .tri-guia { stroke: #FBE9DC; stroke-opacity: .35; stroke-width: 1; stroke-dasharray: 3 5; }
    .tri-interno { fill: #F28C28; fill-opacity: .35; stroke: #FEA934; stroke-width: 2; stroke-linejoin: round; }
    .halo { fill: #FFD9A8; fill-opacity: .16; }
    .halo-eq { fill-opacity: .45; stroke: #FFD9A8; stroke-width: 2; }
    .txt { paint-order: stroke; stroke: #4A1E13; stroke-width: 3px; stroke-linejoin: round; }
    .zero { fill: #E9C3AE; }
    .centro { fill: #FBE9DC; }
    .marcador { stroke: #2B1208; stroke-width: 2; }
    .anel { fill: none; stroke: #FBE9DC; stroke-width: 1.5; }
    .ponto-centro { fill: #FBE9DC; }
    .rotulo { fill: #2B1208; stroke-width: 1.5; }
    .num { font-weight: 700; }
    .letra { font-weight: 800; fill: #2B1208; }
  `;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="948" viewBox="${layout.viewBox}">
<style>${estilo}</style>
<rect width="360" height="316" fill="#5C2617"/>
<polygon class="tri-externo" points="${pts(layout.externo)}"/>
${layout.guias.map((g) => `<line class="tri-guia" x1="${f2(g.de.x)}" y1="${f2(g.de.y)}" x2="${f2(g.ate.x)}" y2="${f2(g.ate.y)}"/>`).join('')}
${circulo(layout.centro, layout.halo.r, `class="${layout.halo.destaque ? 'halo halo-eq' : 'halo'}"`)}
${layout.equilibrio ? '' : `<polygon class="tri-interno" points="${pts(layout.interno)}"/>`}
${layout.marcasZero.map((m) => texto(m, 'zero', '0', `font-size="${GEO.tamanhoMarca}"`)).join('')}
${layout.textosCentro.map((t) => texto(t, 'centro', t.texto, `font-size="${t.tamanho}" font-weight="${t.peso}"`)).join('')}
${layout.pilares.map((p) => circulo(p.ponto, GEO.raioMarcador, `class="marcador" fill="${p.cor}"`)).join('')}
${circulo(layout.centro, GEO.raioAnelCentro, 'class="anel"')}
${circulo(layout.centro, GEO.raioPontoCentro, 'class="ponto-centro"')}
${layout.pilares.map((p) => circulo(p.rotulo, GEO.raioRotulo, `class="rotulo" stroke="${p.cor}"`) + texto(p.rotulo, 'num', p.nota, `font-size="${GEO.tamanhoRotulo}" fill="${p.cor}"`)).join('')}
${layout.pilares.map((p) => circulo(p.letra, GEO.raioLetra, `fill="${p.cor}"`) + texto(p.letra, 'letra', p.id, `font-size="${GEO.tamanhoLetra}"`)).join('')}
</svg>`;
}

export async function trianguloPng(svgTexto) {
  const blob = new Blob([svgTexto], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = 'sync';
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('svg'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 948;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, 1080, 948);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

let cargaJsPdf = null;

export function carregarJsPdf() {
  if (globalThis.jspdf?.jsPDF) return Promise.resolve(globalThis.jspdf.jsPDF);
  if (cargaJsPdf) return cargaJsPdf;
  cargaJsPdf = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'vendor/jspdf.umd.min.js';
    script.onload = () => {
      if (globalThis.jspdf?.jsPDF) resolve(globalThis.jspdf.jsPDF);
      else reject(new Error('jspdf'));
    };
    script.onerror = () => reject(new Error('jspdf'));
    document.head.append(script);
  });
  return cargaJsPdf;
}

function hexRgb(hex) {
  const n = hex.replace('#', '');
  return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
}

export async function gerarDiagnosticoPdf(jsPDF, dados) {
  if (document.fonts?.ready) await document.fonts.ready;
  const notas = calcularNotas(dados.respostas);
  const layout = layoutTriangulo(notas);
  let png = null;
  try {
    png = await trianguloPng(svgParaPdf(layout, notas));
  } catch {
    png = null;
  }

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = MARGEM;
  let pagina = 1;

  const rodape = () => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...hexRgb(COR.secundario));
    doc.text('Método LVO / Giovani Prass', MARGEM, PAGINA_ALTURA - 22);
    doc.text(`página ${pagina}`, 595.28 - MARGEM, PAGINA_ALTURA - 22, { align: 'right' });
  };

  const novaPagina = () => {
    rodape();
    doc.addPage();
    pagina += 1;
    y = MARGEM;
  };

  const garantir = (altura) => {
    if (y + altura > LIMITE) novaPagina();
  };

  const alturaTexto = (texto, tamanho, largura = LARGURA) => {
    doc.setFontSize(tamanho);
    return doc.splitTextToSize(textoPdf(texto), largura).length * (tamanho + 3);
  };

  const escrever = (texto, { tamanho = 11, estilo = 'normal', cor = COR.texto, largura = LARGURA, x = MARGEM, depois = 4 } = {}) => {
    doc.setFont('helvetica', estilo);
    doc.setFontSize(tamanho);
    doc.setTextColor(...hexRgb(cor));
    const linhas = doc.splitTextToSize(textoPdf(texto), largura);
    const alturaLinha = tamanho + 3;
    for (const linha of linhas) {
      garantir(alturaLinha);
      doc.text(linha, x, y);
      y += alturaLinha;
    }
    y += depois;
  };

  // Cabeçalho
  doc.setFillColor(...hexRgb(COR.cabecalho));
  doc.rect(0, 0, 595.28, 78, 'F');
  doc.setFillColor(...hexRgb(COR.filete));
  doc.rect(0, 78, 595.28, 4, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...hexRgb(COR.cabecalhoTexto));
  doc.text('Diagnóstico Método LVO', MARGEM, 36);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text('Lucro, Vendas e Operacional', MARGEM, 56);
  y = 104;

  const nome = (dados.restaurante ?? '').trim();
  escrever(nome || 'Restaurante não informado', { tamanho: 16, estilo: 'bold', cor: COR.titulo, depois: 6 });

  const dataSalva = dados.salvoEm || dados.created_at;
  const dataFmt = dataSalva ? formatarDataHoraBRT(dataSalva) : '';
  if (dataFmt) escrever(dataFmt, { tamanho: 10, cor: COR.secundario, depois: 12 });
  else escrever(`Gerado em ${formatarDataHoraBRT(new Date().toISOString())}`, { tamanho: 10, cor: COR.secundario, depois: 12 });

  escrever('Dados da operação', { tamanho: 13, estilo: 'bold', cor: COR.titulo, depois: 6 });
  const operacao = resumoOperacao(dados.operacao || {});
  if (operacao.length === 0) escrever('Dados da operação não informados.', { cor: COR.secundario, depois: 10 });
  else {
    for (const item of operacao) escrever(`${item.rotulo}: ${item.valor}`, { depois: 2 });
    y += 8;
  }

  for (const pilar of PILARES) {
    const nota = notas[pilar.id];
    const faixa = faixaDaNota(nota);
    garantir(62);
    doc.setFillColor(...hexRgb(COR.bloco));
    doc.roundedRect(MARGEM, y, LARGURA, 56, 6, 6, 'F');
    doc.setFillColor(...hexRgb(COR[faixa.id]));
    doc.rect(MARGEM, y, 4, 56, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...hexRgb(COR.texto));
    doc.text(`${pilar.rotuloNota}: ${nota}/10`, MARGEM + 14, y + 18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...hexRgb(faixa.id === 'alerta' ? COR.texto : COR[faixa.id]));
    doc.text(faixa.rotulo, MARGEM + LARGURA - 14, y + 18, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...hexRgb(COR.secundario));
    const regua = doc.splitTextToSize(textoPdf(faixa.texto), LARGURA - 28);
    doc.text(regua[0] || '', MARGEM + 14, y + 36);
    if (regua[1]) doc.text(regua[1], MARGEM + 14, y + 48);
    y += 64;
  }

  escrever('Régua de interpretação', { tamanho: 13, estilo: 'bold', cor: COR.titulo, depois: 6 });
  for (const faixa of FAIXAS) {
    escrever(`${faixa.min}-${faixa.max} ${faixa.rotulo}: ${faixa.texto}`, { tamanho: 10, depois: 3 });
  }
  y += 6;

  const larguraImg = 280;
  const alturaImg = larguraImg * (948 / 1080);
  const alturaTriangulo = 22 + (png ? alturaImg + 8 : 20) + 24;
  garantir(alturaTriangulo);
  escrever('Triângulo LVO', { tamanho: 13, estilo: 'bold', cor: COR.titulo, depois: 6 });
  if (png) {
    const xImg = MARGEM + (LARGURA - larguraImg) / 2;
    doc.addImage(png, 'PNG', xImg, y, larguraImg, alturaImg);
    y += alturaImg + 8;
  } else {
    escrever('Triângulo indisponível neste aparelho.', { cor: COR.secundario });
  }
  escrever('0 fica na ponta (junto da letra) / 10 fica no centro (Equilíbrio Ideal)', { tamanho: 9, cor: COR.secundario, depois: 12 });

  escrever('Respostas', { tamanho: 13, estilo: 'bold', cor: COR.titulo, depois: 8 });
  for (const grupo of listaRespostas(dados.respostas, dados.complementos || {})) {
    garantir(28);
    escrever(grupo.nome, { tamanho: 11, estilo: 'bold', cor: COR.titulo, depois: 4 });
    for (const item of grupo.itens) {
      const alturaItem = alturaTexto(item.titulo, 10) + 1
        + alturaTexto(item.rotulo, 10) + (item.complemento ? 1 : 6)
        + (item.complemento ? alturaTexto(item.complemento, 10) + 6 : 0);
      if (alturaItem < LIMITE - MARGEM) garantir(alturaItem);
      escrever(item.titulo, { tamanho: 10, estilo: 'bold', depois: 1 });
      escrever(item.rotulo, { tamanho: 10, cor: COR.secundario, depois: item.complemento ? 1 : 6 });
      if (item.complemento) escrever(item.complemento, { tamanho: 10, depois: 6 });
    }
  }

  rodape();
  return { doc, nome: nomeArquivoPdf(dados.restaurante) };
}

export function baixarPdf(doc, nome) {
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let abriu = true;
  if (ios) abriu = Boolean(window.open(url, '_blank'));
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return { url, abriu, ios };
}
