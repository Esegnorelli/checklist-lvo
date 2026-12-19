import test from 'node:test';
import assert from 'node:assert/strict';
import { slugRestaurante, nomeArquivoPdf, calcularNotas, layoutTriangulo } from '../public/lvo.js';
import { svgParaPdf } from '../public/pdf.js';

test('nome do PDF usa o slug do restaurante', () => {
  assert.equal(nomeArquivoPdf('Cantina da Nona'), 'diagnostico-lvo-cantina-da-nona.pdf');
  assert.equal(slugRestaurante('Cantina da Nona'), 'cantina-da-nona');
  assert.equal(nomeArquivoPdf(''), 'diagnostico-lvo-restaurante.pdf');
});

test('svgParaPdf é autocontido, em alta resolução e com fundo do cartão', () => {
  const notas = { L: 7, V: 8, O: 3 };
  const svg = svgParaPdf(layoutTriangulo(notas), notas);
  assert.match(svg, /xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(svg, /width="1080"/);
  assert.match(svg, /height="948"/);
  assert.match(svg, /#5C2617/);
  assert.match(svg, /<style>/);
  assert.equal(svg.includes('var('), false);
  assert.deepEqual(calcularNotas({}), { L: 0, V: 0, O: 0 });
});
