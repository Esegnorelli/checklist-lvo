// Sem build real: valida que os arquivos publicados existem, que o HTML os referencia
// e que a sintaxe dos módulos JS é válida (node --check).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const raiz = (nome) => fileURLToPath(new URL(`../${nome}`, import.meta.url));
const publico = [
  'index.html', 'styles.css', 'app.js', 'lvo.js', 'pdf.js',
  'admin.html', 'admin.js', 'admin.css', 'vendor/jspdf.umd.min.js',
];
const apiLib = ['http.js', 'uuid.js', 'senha.js', 'postgrest.js', 'validar.js', 'diagnosticos.js', 'admin.js'];
const erros = [];
let conferidos = 0;

for (const nome of publico) {
  if (!existsSync(raiz(`public/${nome}`))) erros.push(`public/${nome} não existe`);
  else conferidos += 1;
}
for (const nome of ['api/diagnosticos.js', 'api/admin/diagnosticos.js', ...apiLib.map((n) => `api/_lib/${n}`)]) {
  if (!existsSync(raiz(nome))) erros.push(`${nome} não existe`);
  else conferidos += 1;
}

if (existsSync(raiz('public/index.html'))) {
  const html = readFileSync(raiz('public/index.html'), 'utf8');
  for (const nome of ['styles.css', 'app.js']) {
    if (!html.includes(nome)) erros.push(`public/index.html não referencia ${nome}`);
  }
  for (const trecho of ['btn-pdf', 'r-status', 'r-data']) {
    if (!html.includes(trecho)) erros.push(`public/index.html não contém ${trecho}`);
  }
}

if (existsSync(raiz('public/admin.html'))) {
  const html = readFileSync(raiz('public/admin.html'), 'utf8');
  for (const nome of ['styles.css', 'admin.css', 'admin.js']) {
    if (!html.includes(nome)) erros.push(`public/admin.html não referencia ${nome}`);
  }
  if (!html.includes('noindex')) erros.push('public/admin.html não contém noindex');
}

const jsPublico = existsSync(raiz('public'))
  ? readdirSync(raiz('public')).filter((n) => n.endsWith('.js')).map((n) => `public/${n}`)
  : [];
const jsApi = [
  'api/diagnosticos.js',
  'api/admin/diagnosticos.js',
  ...apiLib.map((n) => `api/_lib/${n}`),
];
for (const nome of [...jsPublico, ...jsApi]) {
  if (!existsSync(raiz(nome))) continue;
  const r = spawnSync(process.execPath, ['--check', raiz(nome)], { encoding: 'utf8' });
  if (r.status !== 0) erros.push(`sintaxe inválida em ${nome}:\n${r.stderr}`);
  else conferidos += 1;
}

if (existsSync(raiz('public/vendor/jspdf.umd.min.js'))) {
  const vendor = readFileSync(raiz('public/vendor/jspdf.umd.min.js'), 'utf8');
  if (!vendor.includes('4.2.1')) erros.push('public/vendor/jspdf.umd.min.js não contém a versão 4.2.1');
  const r = spawnSync(process.execPath, ['--check', raiz('public/vendor/jspdf.umd.min.js')], { encoding: 'utf8' });
  if (r.status !== 0) erros.push(`sintaxe inválida em public/vendor/jspdf.umd.min.js:\n${r.stderr}`);
}

if (existsSync(raiz('vercel.json'))) {
  const vercel = readFileSync(raiz('vercel.json'), 'utf8');
  if (!vercel.includes('"outputDirectory": "public"')) erros.push('vercel.json sem outputDirectory public');
  if (!vercel.includes('/historico')) erros.push('vercel.json sem rewrite /historico');
  if (!vercel.includes('public/lvo.js')) erros.push('vercel.json sem includeFiles public/lvo.js');
} else {
  erros.push('vercel.json não existe');
}

if (erros.length > 0) {
  console.error(erros.join('\n'));
  process.exit(1);
}
console.log(`build ok: ${conferidos} arquivos conferidos (existência, referências e node --check).`);
