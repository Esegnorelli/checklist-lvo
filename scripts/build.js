// Sem build real: valida que os arquivos publicados existem, que o index.html os referencia
// e que a sintaxe dos módulos JS é válida (node --check).
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const pasta = (nome) => fileURLToPath(new URL(`../public/${nome}`, import.meta.url));
const arquivos = ['index.html', 'styles.css', 'app.js', 'lvo.js'];
const erros = [];

for (const nome of arquivos) {
  if (!existsSync(pasta(nome))) erros.push(`public/${nome} não existe`);
}

if (erros.length === 0) {
  const html = readFileSync(pasta('index.html'), 'utf8');
  for (const nome of ['styles.css', 'app.js']) {
    if (!html.includes(nome)) erros.push(`public/index.html não referencia ${nome}`);
  }
  for (const nome of arquivos.filter((n) => n.endsWith('.js'))) {
    const r = spawnSync(process.execPath, ['--check', pasta(nome)], { encoding: 'utf8' });
    if (r.status !== 0) erros.push(`sintaxe inválida em public/${nome}:\n${r.stderr}`);
  }
}

if (erros.length > 0) {
  console.error(erros.join('\n'));
  process.exit(1);
}
console.log(`build ok: ${arquivos.length} arquivos em public/ conferidos (existência, referências e node --check).`);
