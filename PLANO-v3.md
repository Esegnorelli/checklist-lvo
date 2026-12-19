# PLANO v3 — Histórico, PDF, link do resultado e admin

> **Para quem for implementar:** seguir tarefa a tarefa. Cada tarefa termina com um entregável testável. Passos usam checkbox (`- [ ]`). Não pular a ordem: testes da lógica pura primeiro, depois API, depois front, depois PDF/admin, depois deploy.

**Objetivo:** gravar cada diagnóstico concluído no Supabase, permitir reabrir o resultado por `https://metodolvo.com/?r=<uuid>`, gerar PDF no cliente, compartilhar um texto curto com o link e listar o histórico em `/historico` protegido por senha.

**Arquitetura:** o site continua estático em `public/` (HTML/CSS/JS puro, ES modules). As rotas `/api/*` passam a ser Vercel Functions em Node ESM, na pasta `api/` da raiz. A validação e os handlers puros ficam em `api/_lib/` e importam as regras de `public/lvo.js`. O banco é o projeto Supabase `checklist-lvo` (`vybtxijjjyztwpehbrff`), tabela `public.diagnosticos`, acessível só com a service role no servidor.

**Stack:** Node 24, `"type": "module"`, `node --test`, PostgREST via `fetch`, `crypto` nativo, jsPDF 4.2.1 vendorizado em `public/vendor/`. Sem framework e sem CDN.

## Restrições globais

- Preservar o visual aprovado: paleta terracota/creme, tipografia, geometria do triângulo (`GEO`, `layoutTriangulo`), régua, pontuação e textos da fonte. Só **acrescentar** regras CSS.
- Texto do usuário entra no DOM só por `textContent` ou `value`. No admin, o mesmo: `textContent`, nunca `innerHTML`.
- Nenhuma chave, service role ou `ADMIN_PASSWORD` no front, no repositório ou em `public/`.
- Toda resposta JSON da API leva `Cache-Control: no-store`.
- `GET /api/diagnosticos` sem `id` válido nunca lista registros.
- O modo leitura (`?r=`) não grava nem apaga `localStorage['lvo:v1']`.
- `npm test` e `npm run build` precisam passar antes de qualquer deploy.
- Commits só quando o responsável pedir. Este plano descreve o *quê*; a execução não commita por conta própria.

---

## 0. O que já existe (lido em 19/12/2026)

| Caminho | Papel hoje |
|---|---|
| `public/index.html` | 5 telas (`inicio`, `dados`, `transicao`, `pergunta`, `resultado`). Botões do resultado: "Compartilhar resultado" e "Refazer diagnóstico". Sem data, sem PDF, sem badge de salvamento. |
| `public/app.js` | Liga o DOM. Estado em `localStorage` chave `lvo:v1`. Compartilhar usa `textoCompartilhar` com `url = location.origin + location.pathname` (sem query). Refazer zera respostas e mantém `restaurante` e `operacao`. |
| `public/lvo.js` | Módulo puro: perguntas, `calcularNotas`, `faixaDaNota`, `lerReais`, `lerPessoas`, `errosOperacao`, `operacaoCompleta`, `resumoOperacao`, `textoCompartilhar`, `estadoInicial`, `normalizarEstado`, `layoutTriangulo`. `restaurante` é cortado em 60; complementos em 120; campos de operação em 16. |
| `public/styles.css` | Mobile-first, variáveis da paleta. SVG estilizado por classes (`.tri-externo`, `.txt`, fontes herdadas de `body`). |
| `test/lvo.test.js` | 39 testes, todos passando. |
| `scripts/build.js` | Confere existência de `index.html`, `styles.css`, `app.js`, `lvo.js`, referências no HTML e `node --check` nos JS. |
| `vercel.json` | `{"framework": null, "outputDirectory": "public"}`. |
| `package.json` | `"type": "module"`, scripts `test`, `build`, `start` (`python3 -m http.server`, só estático). Sem dependências. |

Banco já criado, fora deste repositório:

- Tabela `public.diagnosticos`: `id uuid pk default gen_random_uuid()`, `created_at timestamptz default now()`, `restaurante text`, `operacao jsonb not null`, `respostas jsonb not null`, `complementos jsonb not null`, `notas jsonb not null`, `faixas jsonb not null`, `versao text default 'v3'`.
- RLS ligado, sem políticas, sem grants para `anon`/`authenticated`. Só a service role lê e escreve, e só no servidor.

Variáveis de ambiente (Production e Preview, nunca `NEXT_PUBLIC_`):

- `SUPABASE_URL` — URL do projeto, por exemplo `https://vybtxijjjyztwpehbrff.supabase.co`. Sem barra no fim; o código remove se vier.
- `SUPABASE_SERVICE_ROLE_KEY`
- `ADMIN_PASSWORD`

---

## 1. Arquitetura de arquivos

```
checklist-lvo/
├── PLANO-v3.md                      ← este arquivo (único arquivo novo desta etapa de planejamento)
├── package.json                     ← inalterado nos scripts; jsPDF NÃO entra como dependência de runtime do Node
├── vercel.json                      ← outputDirectory public + functions + rewrite /historico + header noindex do admin
├── .gitignore                       ← acrescentar .env e .env.local
├── api/
│   ├── diagnosticos.js              ← rota /api/diagnosticos (POST e GET). Só liga env + fetch ao handler
│   ├── admin/
│   │   └── diagnosticos.js          ← rota /api/admin/diagnosticos (GET)
│   └── _lib/                        ← prefixo _ : a Vercel não transforma em rota
│       ├── http.js                  ← json(), lerCorpo(), métodos, Cache-Control
│       ├── uuid.js                  ← ehUuid()
│       ├── senha.js                 ← senhaConfere() timing-safe
│       ├── postgrest.js             ← headers da service role, insert, select por id, listar
│       ├── validar.js               ← validarPayload(), registroParaGravar()
│       ├── diagnosticos.js          ← handlePost, handleGetPorId
│       └── admin.js                 ← handleAdminListar
├── public/
│   ├── index.html                   ← badge, data, PDF, botão de texto "WhatsApp", aviso de link inválido
│   ├── styles.css                   ← só regras novas
│   ├── app.js                       ← salvar, modo leitura, PDF, share
│   ├── lvo.js                       ← diagnosticoId, slug, texto curto, helpers de rótulo
│   ├── pdf.js                       ← geração do PDF (DOM/canvas/jsPDF); funções puras exportadas para teste
│   ├── admin.html                   ← /historico via rewrite
│   ├── admin.js
│   └── vendor/
│       └── jspdf.umd.min.js         ← jsPDF 4.2.1, copiado de node_modules na implementação; commitado
├── scripts/
│   └── build.js                     ← conferir os arquivos novos
└── test/
    ├── lvo.test.js                  ← testes novos de estado, slug, texto curto; os 39 atuais continuam
    ├── api.test.js                  ← validação, recálculo, handlers com fetch mockado
    └── pdf.test.js                  ← slug e nome do arquivo (importa as funções puras de pdf.js ou de lvo.js)
```

Duas funções Vercel no total (`api/diagnosticos.js` e `api/admin/diagnosticos.js`). A doc atual recomenda não criar uma função por método; cada arquivo exporta os métodos que atende.

Servidor local com API: `vercel dev`. O `npm start` atual (Python) continua útil só para o estático e **não** serve `/api`. O plano de teste local usa `vercel dev` depois de `vercel env pull`.

---

## 2. Decisões de plataforma (conferidas na doc da Vercel)

### 2.1 `outputDirectory: "public"` e a pasta `api/`

A doc de [outputDirectory](https://vercel.com/docs/project-configuration/vercel-json#outputdirectory) diz que esse campo só escolhe de onde saem os arquivos **estáticos**. A doc de [functions](https://vercel.com/docs/project-configuration/vercel-json#functions) diz que, sem framework, basta existir a pasta `api/` na **raiz do projeto**. As duas coisas convivem: o estático sai de `public/`; as funções saem de `api/` na raiz. `framework: null` (preset Other) permanece.

Não colocar handlers dentro de `public/`. Arquivo em `public/` é servido como estático e a service role vazaria se o código fosse para lá.

Risco a validar no primeiro preview (não é o comportamento documentado, mas o smoke test cobre): `POST /api/diagnosticos` precisa responder JSON da função, e não 404 do estático. Se o preview devolver 404, conferir no dashboard se o Output Directory continua `public` e se o build log listou as duas funções.

### 2.2 Import de `public/lvo.js` dentro da função

A doc de [runtimes](https://vercel.com/docs/functions/runtimes) diz que, no build, a Vercel rastreia os arquivos que cada função usa e os inclui no bundle. Import estático com caminho relativo literal (`import { calcularNotas } from '../../public/lvo.js'`) é rastreável. `includeFiles` existe para o caso em que o caminho é montado em tempo de execução — não é o nosso caso.

Mesmo assim o plano **não depende só do rastreio**:

1. Caminho do import sempre literal, com extensão `.js`. Sem `import()` dinâmico e sem caminho concatenado.
2. No `vercel.json`, `includeFiles: "public/lvo.js"` nas duas funções, como rede de segurança. `includeFiles` copia o arquivo para o sistema de arquivos da função; o import estático continua sendo o que o bundler resolve. Não usar `excludeFiles` com `public/**`: isso tiraria o `lvo.js` de que a função depende.
3. `lvo.js` não usa DOM, `window` nem `localStorage`. Pode ser importado no Node. Já é importado pelo `node --test`.
4. Critério de aceite no preview: a função sobe e um POST válido retorna 201. Se o log mostrar `Cannot find module '.../public/lvo.js'`, aplicar a alternativa da §11.1 (cópia no build para `api/_lib/lvo-regras.js`) e apontar os imports dos handlers para essa cópia. A cópia é gerada, entra no `.gitignore` se for artefato, e o `scripts/build.js` passa a gerá-la e a conferir que o conteúdo é idêntico a `public/lvo.js`. Não duplicar a regra à mão.

### 2.3 Arquivos com `_`

A doc de [bundling](https://vercel.com/docs/functions/configuring-functions/advanced-configuration) diz que a Vercel não cria função para arquivo em `api/` cujo nome começa com `_`. O detector histórico também ignora caminho que contém `/_`, o que cobre a pasta `api/_lib/`. Depois do deploy, `GET /api/_lib/http` e `GET /api/_lib/validar` devem dar 404. Se algum desses caminhos executar código, mover a pasta para `lib/` na raiz (alternativa que a própria doc recomenda: utilitários fora de `api/`) e ajustar os imports.

### 2.4 ESM

Com `"type": "module"` no `package.json` da raiz, os `.js` de `api/` são tratados como ES modules. Handlers no formato Web: `export async function POST(request)` e `export async function GET(request)`, recebendo `Request` e devolvendo `Response`. Runtime Node.js padrão. Não exportar `runtime = 'edge'`.

### 2.5 Rewrite de `/historico`

Sem `cleanUrls`, o arquivo `public/admin.html` é servido em `/admin.html`. O rewrite `{ "source": "/historico", "destination": "/admin.html" }` faz `/historico` entregar esse HTML sem mudar a URL. Acrescentar também `/historico/` → `/admin.html`. Não ligar `cleanUrls`: isso redirecionaria `/admin.html` e mudaria o comportamento do estático, que o pedido manda manter.

Header `X-Robots-Tag: noindex, nofollow` em `/historico`, `/historico/` e `/admin.html`, além da meta `noindex` no HTML.

---

## 3. Contratos das APIs

Todas as respostas JSON:

```
Content-Type: application/json; charset=utf-8
Cache-Control: no-store
```

Corpo de erro, sempre `{ "erro": "<codigo>" }`, sem detalhe interno, sem stack, sem mensagem do PostgREST.

| Código HTTP | `erro` | Quando |
|---|---|---|
| 400 | `invalido` | JSON malformado, payload fora das regras, UUID com formato inválido, GET sem `id` |
| 401 | `nao_autorizado` | Admin sem `Authorization: Bearer` válido, ou `ADMIN_PASSWORD` ausente no ambiente (falha fechada) |
| 404 | `nao_encontrado` | UUID bem formado sem registro |
| 405 | `metodo` | Método diferente do previsto na rota |
| 413 | `grande` | Corpo acima de 16 384 bytes, ou `Content-Length` acima desse teto |
| 500 | `falha` | Supabase indisponível, env `SUPABASE_*` ausente, ou resposta inesperada do PostgREST. Logar só status e caminho, nunca a chave nem o corpo completo se ele puder conter dado pessoal além do necessário para depurar. Na prática, logar o status do upstream. |

Limite de 16 384 bytes: o payload máximo legítimo cabe folgado (60 + 5×16 + 15 respostas + 15×120 complementos). O teto da plataforma é 4,5 MB; o nosso teto é o da aplicação e devolve o 413 pedido.

### 3.1 `POST /api/diagnosticos`

Corpo JSON, exatamente estas chaves (chaves extras são ignoradas; `notas` e `faixas` enviados pelo cliente são ignorados e recalculados):

```json
{
  "restaurante": "Cantina da Nona",
  "operacao": {
    "fatUltimo": "52.000",
    "fatPenultimo": "48.500,50",
    "fatAntepenultimo": "50.000",
    "pessoas": "6",
    "marketing": "1.500"
  },
  "respostas": { "L1": "sim", "L2": "sim", "...": "nao" },
  "complementos": { "L2": "32%" }
}
```

Regras de `validarPayload(bruto)`:

1. `bruto` precisa ser objeto simples. Senão, inválido.
2. `restaurante`: ausente ou `null` vira `""`. Se não for string, inválido. Depois de `trim`, no máximo 60 caracteres. Vazio é aceito (o campo do site é opcional).
3. `operacao`: objeto simples com as 5 chaves de `CAMPOS_OPERACAO`, cada uma string de 1 a 16 caracteres. `operacaoCompleta(operacao)` precisa ser `true` (mesmas regras de `lerReais` / `lerPessoas` / `errosOperacao`). Qualquer outra chave torna o payload inválido. Valor que não é string é inválido.
4. `respostas`: objeto com exatamente os 15 ids de `PERGUNTAS`. Cada valor ∈ `{sim, parcial, nao}`. Id faltando, id extra ou valor estranho → inválido.
5. `complementos`: objeto. Para cada pergunta:
   - se a resposta é `sim` ou `parcial`, o complemento é obrigatório: string cujo `trim` tem de 1 a 120 caracteres;
   - se a resposta é `nao`, o complemento pode faltar; se vier, precisa ser string de até 120 caracteres (é gravado como veio, cortado em 120, mas o resumo continua ignorando complemento de "Não", igual ao site).
   - id que não é pergunta → inválido.
6. O que é gravado, depois de válido:
   - `restaurante`: `trim`, ou `null` se vazio (a coluna aceita null);
   - `operacao`: as 5 strings originais, sem reformatar;
   - `respostas`: as 15;
   - `complementos`: só ids conhecidos, strings cortadas em 120; incluir a chave quando o texto após trim não é vazio;
   - `notas`: `calcularNotas(respostas)` → `{ L, V, O }` inteiros 0–10;
   - `faixas`: `{ L: faixaDaNota(notas.L).id, V: ..., O: ... }` com ids `critico` | `alerta` | `saudavel`;
   - `versao`: `"v3"`.

Insert PostgREST:

```
POST {SUPABASE_URL}/rest/v1/diagnosticos
apikey: {SUPABASE_SERVICE_ROLE_KEY}
Authorization: Bearer {SUPABASE_SERVICE_ROLE_KEY}
Content-Type: application/json
Prefer: return=representation
Accept: application/json
```

A resposta do PostgREST é um array. Pegar o primeiro elemento. Se o status não for 201, ou o array vier vazio, responder 500 `{ "erro": "falha" }`.

Resposta 201:

```json
{
  "id": "3f1c0a6e-2b7d-4c1a-9e55-0a1b2c3d4e5f",
  "created_at": "2026-12-19T18:40:00.000Z",
  "url": "https://metodolvo.com/?r=3f1c0a6e-2b7d-4c1a-9e55-0a1b2c3d4e5f"
}
```

A `url` usa sempre o domínio de produção `https://metodolvo.com`, mesmo no preview. Assim o link compartilhado aponta para o site público. O preview continua servindo a API; só a URL devolvida é a de produção.

### 3.2 `GET /api/diagnosticos?id=<uuid>`

- Sem `id`, ou `id` que não casa com o UUID (versão 1–5, variante RFC, hex, com hífens): 400. Comparação case-insensitive; normalizar para minúsculas antes de consultar.
- Com UUID válido: uma única consulta

```
GET {SUPABASE_URL}/rest/v1/diagnosticos?id=eq.{uuid}&select=id,created_at,restaurante,operacao,respostas,complementos,notas,faixas,versao
```

O `id` só entra na query depois de passar em `ehUuid`. Nunca interpolar texto livre.

- Array vazio: 404.
- Um item: 200 com esse objeto. Não devolver lista, não aceitar outros filtros, não repassar query string extra ao PostgREST.

Resposta 200 (exemplo):

```json
{
  "id": "3f1c0a6e-2b7d-4c1a-9e55-0a1b2c3d4e5f",
  "created_at": "2026-12-19T18:40:00.000Z",
  "restaurante": "Cantina da Nona",
  "operacao": { "fatUltimo": "52.000", "fatPenultimo": "48.500,50", "fatAntepenultimo": "50.000", "pessoas": "6", "marketing": "1.500" },
  "respostas": { "L1": "sim" },
  "complementos": { "L2": "32%" },
  "notas": { "L": 7, "V": 8, "O": 3 },
  "faixas": { "L": "alerta", "V": "saudavel", "O": "critico" },
  "versao": "v3"
}
```

O front, ao abrir o link, **recalcula** notas e faixas a partir de `respostas` com `calcularNotas` e `faixaDaNota`. Se o registro gravado divergir, a tela mostra o recálculo. Isso mantém a tela alinhada à regra do `lvo.js`. O PDF faz o mesmo.

### 3.3 `GET /api/admin/diagnosticos`

- Método diferente de GET: 405.
- Ler `Authorization`. Formato exigido: `Bearer ` + senha, com um espaço. Senha vazia, header ausente ou esquema diferente: 401.
- Comparar com `ADMIN_PASSWORD` por `senhaConfere` (§4.3). Senha errada: 401. Não distinguir "sem header" de "senha errada" na resposta.
- Consulta:

```
GET {SUPABASE_URL}/rest/v1/diagnosticos?select=id,created_at,restaurante,operacao,notas,faixas&order=created_at.desc&limit=500
```

- 200: `{ "itens": [ ... ] }`, mais recentes primeiro. No máximo 500. Sem respostas e sem complementos: a lista do admin não precisa deles, e o link `/?r=<id>` abre o resultado completo.

### 3.4 O que o front chama

| Momento | Chamada |
|---|---|
| Chegou no resultado e ainda não tem `diagnosticoId` | `POST /api/diagnosticos` com `{ restaurante, operacao, respostas, complementos }` do estado |
| Abriu `/?r=<uuid>` | `GET /api/diagnosticos?id=<uuid>` |
| Admin enviou a senha | `GET /api/admin/diagnosticos` com `Authorization: Bearer <senha>` |

O front nunca chama `*.supabase.co`.

---

## 4. Implementação da API, arquivo a arquivo

### 4.1 `api/_lib/http.js`

```js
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
```

`lerCorpo` mede bytes UTF-8, não `string.length`, para o teto valer com acentos.

### 4.2 `api/_lib/uuid.js`

```js
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function ehUuid(valor) {
  return typeof valor === 'string' && UUID.test(valor);
}

export function uuidNormalizado(valor) {
  return ehUuid(valor) ? valor.toLowerCase() : null;
}
```

### 4.3 `api/_lib/senha.js`

`crypto.timingSafeEqual` exige buffers do mesmo tamanho. Por isso os dois lados passam por SHA-256 antes da comparação, como o pedido especifica.

```js
import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (texto) => createHash('sha256').update(String(texto), 'utf8').digest();

export function senhaConfere(recebida, esperada) {
  if (typeof esperada !== 'string' || esperada.length === 0) return false;
  if (typeof recebida !== 'string') return false;
  return timingSafeEqual(digest(recebida), digest(esperada));
}

export function bearerDe(request) {
  const header = request.headers.get('authorization') || '';
  const m = /^Bearer ([^\s].*)$/.exec(header);
  return m ? m[1] : null;
}
```

A senha do header não é trimada além do esquema: espaço no fim conta como parte da senha. O admin cola a senha no campo; não acrescentar espaço.

### 4.4 `api/_lib/postgrest.js`

```js
export function configSupabase(env = process.env) {
  const url = String(env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = String(env.SUPABASE_SERVICE_ROLE_KEY || '');
  if (!url || !key) return null;
  return { url, key };
}

export function headersServico(key, extras = {}) {
  return {
    apikey: key,
    Authorization: `Bearer ${key}`,
    Accept: 'application/json',
    ...extras,
  };
}
```

Funções que recebem `fetch` injetado (os testes passam um mock; a rota passa `globalThis.fetch`):

- `inserirDiagnostico(fetchFn, cfg, registro)` → `{ ok, status, linha }`
- `buscarDiagnostico(fetchFn, cfg, id)` → `{ ok, linha | null }` — `linha` null quando o array vem vazio
- `listarDiagnosticos(fetchFn, cfg)` → `{ ok, itens }`

Cada uma monta a URL com `cfg.url`, usa `headersServico`, e trata falha de rede como `{ ok: false }`. Não lançar para o handler: o handler traduz `ok: false` em 500.

### 4.5 `api/_lib/validar.js`

Importar de `../../public/lvo.js`: `PERGUNTAS`, `CAMPOS_OPERACAO`, `operacaoCompleta`, `calcularNotas`, `faixaDaNota`, `pedeComplemento`.

```js
export function validarPayload(bruto) {
  // devolve { ok: true, dados } ou { ok: false }
}

export function registroParaGravar(dados) {
  const notas = calcularNotas(dados.respostas);
  return {
    restaurante: dados.restaurante || null,
    operacao: dados.operacao,
    respostas: dados.respostas,
    complementos: dados.complementos,
    notas,
    faixas: {
      L: faixaDaNota(notas.L).id,
      V: faixaDaNota(notas.V).id,
      O: faixaDaNota(notas.O).id,
    },
    versao: 'v3',
  };
}
```

Não aceitar `notas` nem `faixas` do cliente, mesmo que venham corretas. O teste de recálculo envia notas erradas de propósito e confere que o registro gravado (o corpo do insert mockado) traz as notas certas.

Helper de teste, também exportado se facilitar o fixture: um payload mínimo válido com as 15 respostas `nao` e operação completa. Complemento não é exigido quando todas são `nao`.

### 4.6 `api/_lib/diagnosticos.js`

```js
export async function handleDiagnosticos(request, deps) {
  // deps = { fetch, env }
  if (request.method === 'POST') return handlePost(request, deps);
  if (request.method === 'GET') return handleGetPorId(request, deps);
  return metodoNaoPermitido(['GET', 'POST']);
}
```

`handlePost`:

1. `lerCorpo` → 413 se grande.
2. `lerJson` → 400 se inválido.
3. `validarPayload` → 400 se inválido.
4. `configSupabase` → 500 se faltar env.
5. `inserirDiagnostico` → 500 se falhar.
6. 201 com `{ id, created_at, url }`.

`handleGetPorId`:

1. `id` da query (`new URL(request.url).searchParams.get('id')`).
2. `uuidNormalizado` → 400 se null.
3. Busca → 500 se falhar, 404 se não achar, 200 com o registro.

### 4.7 `api/_lib/admin.js`

```js
export async function handleAdmin(request, deps) {
  if (request.method !== 'GET') return metodoNaoPermitido(['GET']);
  const senha = bearerDe(request);
  if (!senhaConfere(senha, deps.env.ADMIN_PASSWORD)) return json(401, { erro: 'nao_autorizado' });
  // listar, 500 ou 200 { itens }
}
```

### 4.8 Entradas `api/diagnosticos.js` e `api/admin/diagnosticos.js`

```js
import { handleDiagnosticos } from './_lib/diagnosticos.js';

export function GET(request) {
  return handleDiagnosticos(request, { fetch: globalThis.fetch, env: process.env });
}

export function POST(request) {
  return handleDiagnosticos(request, { fetch: globalThis.fetch, env: process.env });
}
```

O arquivo do admin exporta só `GET`. Qualquer outro método cai no handler e vira 405. Se a Vercel responder 405 sozinha quando o método não é exportado, isso também atende o contrato; o teste unitário cobre o handler de qualquer forma.

Não ler `process.env` dentro de `api/_lib`, exceto pelo objeto `deps.env` que a entrada passa. Assim o teste injeta env sem mexer no ambiente do processo.

---

## 5. Front-end

### 5.1 Estado e `localStorage`

Chave continua `lvo:v1`. A mudança é aditiva; `v` continua `1`. Estado antigo sem `diagnosticoId` continua abrindo.

```js
// estadoInicial passa a incluir:
diagnosticoId: null,   // uuid em minúsculas, ou null
salvoEm: null,         // created_at ISO devolvido pelo POST, ou null
```

`normalizarEstado`:

- `diagnosticoId`: se `ehUuid`, guardar em minúsculas; senão `null`. A função `ehUuid` pode viver em `lvo.js` (pura) e a API importar de lá, ou o front repetir o regex. Preferir exportar `ehUuid` de `public/lvo.js` e a API importar desse arquivo, para o teste de normalização e o teste da API usarem a mesma regra.
- `salvoEm`: string que `Date.parse` aceite, senão `null`. Se `diagnosticoId` for null, `salvoEm` também vira null.

Atualizar o teste existente de `estadoInicial` (deepEqual) e o de "estado válido passa sem alteração" para incluírem os dois campos. Estado v1 sem esses campos normaliza para `diagnosticoId: null` e `salvoEm: null`.

`refazer` e `Iniciar diagnóstico` já reconstroem a partir de `estadoInicial()`, então o id zera. Conferir que o submit de `#form-inicio` e o clique de `#btn-refazer` continuam usando `estadoInicial()` e, com isso, descartam `diagnosticoId`.

### 5.2 Salvar uma vez, sem corrida

No `app.js`:

```js
let envioEmCurso = null; // Promise em voo, ou null

async function garantirSalvo() {
  if (modoLeitura) return;
  if (estado.diagnosticoId) {
    mostrarBadge('salvo');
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
```

Chamar `garantirSalvo()` no fim de `renderResultado`, só quando `!modoLeitura`.

Recarregar a página no resultado: `normalizarEstado` devolve o `diagnosticoId` já gravado, `garantirSalvo` vê o id e não faz POST de novo.

Corrida de duplo envio: o segundo chamado reutiliza `envioEmCurso`. `renderResultado` pode ser chamado de novo por `mostrar`; a trava cobre isso.

Falha de rede, 500 ou 400: badge "Não salvo (sem conexão)". O resultado continua visível. Não há retry automático em loop. Um novo `renderResultado` (por exemplo, recarregar) tenta de novo só se `diagnosticoId` ainda for null. Isso é aceitável: se o primeiro POST gravou e a resposta se perdeu, um segundo POST cria outro registro. Para reduzir esse caso sem mudar o schema: se o POST retornou 201, gravar o id **antes** de qualquer outra coisa. O caso residual (resposta perdida na rede depois do insert) fica documentado como risco aceito; não há coluna de idempotência na tabela.

Badge, `#r-status`, `role="status"`:

| Estado | Texto |
|---|---|
| salvando | `Salvando...` |
| salvo | `Salvo no histórico` |
| offline | `Não salvo (sem conexão)` |

Visual discreto: 0.8125rem, cor `--creme-200`, sem cartão novo. Não quebrar o layout do resultado. No modo leitura o badge não aparece; aparece a data.

### 5.3 Data e hora em BRT

Função pura em `lvo.js`:

```js
export function formatarDataHoraBRT(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(d);
}
```

No resultado, `#r-data` mostra essa string quando há `salvoEm` (fluxo próprio, depois do POST) ou `created_at` (modo leitura). Sem data, o elemento fica `hidden`.

### 5.4 Modo leitura `/?r=<uuid>`

Ordem no carregamento do `app.js`, **antes** de `mostrar(estado.tela)`:

1. Ler `new URLSearchParams(location.search).get('r')`.
2. Se não há `r`, seguir o fluxo atual.
3. Se há `r` e `!ehUuid(r)`: não tocar no `localStorage`. Mostrar a tela de início e o aviso `#aviso-link` com o texto `Este link de diagnóstico não é válido.` O aviso já existe no HTML, `hidden` por padrão. Focar o título do início.
4. Se o UUID é válido: `fetch('/api/diagnosticos?id=' + uuid)`.
   - 200: entrar em modo leitura. Montar um estado de exibição a partir do registro (`restaurante`, `operacao`, `respostas`, `complementos`, `created_at`), sem chamar `salvar()`. `estado` da sessão de leitura fica só em memória. O `estado` do `localStorage` foi lido na abertura e permanece intacto; a variável usada para renderizar é outra, `visao`. O jeito mais seguro: em modo leitura, `salvar()` vira no-op, e ao sair para `/` (sem query) a página recarrega e relê o `localStorage`.
   - 404 ou 400: aviso `Não encontramos este diagnóstico.` e volta ao início, sem alterar o `localStorage`.
   - falha de rede: aviso `Não foi possível abrir este diagnóstico agora.` e volta ao início, sem alterar o `localStorage`.
5. Modo leitura mostra o resultado completo: triângulo, restaurante, data/hora, dados da operação, notas, régua, **as 15 respostas** (não só os complementos — o resultado próprio de hoje lista complementos; o pedido de reabrir pede "respostas"). Para o resultado próprio, manter a tela atual e acrescentar só badge, data, PDF e o botão de WhatsApp. Para o modo leitura, além disso, listar as 15 respostas agrupadas por pilar, com o rótulo Sim / Mais ou menos / Não e o complemento quando houver. Assim o link reaberto cumpre "mostra o Resultado completo (... respostas ...)".
6. Em modo leitura, esconder "Refazer diagnóstico" e mostrar "Fazer o meu diagnóstico", que navega para `/` (sem query). Essa navegação recarrega e restaura o `localStorage` do visitante.
7. PDF e WhatsApp funcionam no modo leitura, usando os dados da visão e o `id` da URL.

Não escrever `?r=` na barra quando o salvamento do fluxo próprio termina. O link com `?r=` aparece no WhatsApp e no admin. Quem quiser reabrir o próprio resultado depois de fechar usa esse link; o `localStorage` continua reabrindo o resultado local como hoje.

### 5.5 As 15 respostas na tela

No resultado próprio, o pedido não exige mudar a lista visível além do que já existe. No modo leitura, a lista das 15 é necessária para "Resultado completo". Implementar `listaRespostas(respostas, complementos)` em `lvo.js`:

```js
export function rotuloResposta(valor) {
  if (valor === 'sim') return 'Sim';
  if (valor === 'parcial') return 'Mais ou menos';
  if (valor === 'nao') return 'Não';
  return '';
}

export function listaRespostas(respostas, complementos) {
  // [{ pilar, nome, itens: [{ id, titulo, rotulo, complemento }] }]
  // complemento só quando pedeComplemento e o texto não é vazio
}
```

O PDF usa a mesma função, inclusive no resultado próprio (o PDF lista as 15 sempre).

### 5.6 WhatsApp

O botão `#btn-compartilhar` passa a ter o texto visível `WhatsApp`. O fluxo (Web Share, clipboard, textarea) permanece.

Texto:

- Se há id salvo (estado próprio com `diagnosticoId`, ou modo leitura): texto **curto** e link `https://metodolvo.com/?r=<id>`.
- Se não há id (ainda salvando, ou falhou): manter o texto atual de `textoCompartilhar`, com a URL atual `location.origin + location.pathname` (sem query), como hoje.

Texto curto, função nova `textoWhatsAppCurto({ restaurante, operacao, respostas, url })`:

```
*Diagnóstico Método LVO*
Restaurante: Cantina da Nona

Lucro: 7/10 (Alerta)
Vendas: 8/10 (Saudável)
Operacional: 3/10 (Crítico)

Faturamento do último mês: R$ 52.000
Pessoas: 6
Marketing: R$ 1.500

Ver o diagnóstico: https://metodolvo.com/?r=<id>
```

Regras:

- Linha do restaurante só se o nome, após trim, não for vazio.
- As 3 notas saem de `calcularNotas` + `faixaDaNota`.
- Da operação, no texto curto entram só faturamento do último mês, pessoas e marketing, com os mesmos rótulos curtos acima e os valores de `resumoOperacao`. Se a operação estiver incompleta (resultado antigo), omitir o bloco.
- A última linha é `Ver o diagnóstico: <url>`.
- Sem bloco de complementos: o link abre o resultado completo.

Teste em `test/lvo.test.js` com o fixture `respostasLVO()` e `OPERACAO_OK`, conferindo o texto exato e que a URL com `?r=` aparece.

### 5.7 HTML do resultado (acréscimos)

Dentro de `#tela-resultado`, logo abaixo de `#r-restaurante`:

```html
<p id="r-data" class="r-data" hidden></p>
<p id="r-status" class="r-status" role="status" hidden></p>
```

Em `.acoes`, antes de `#btn-compartilhar`:

```html
<button type="button" id="btn-pdf" class="btn secundario">Baixar PDF</button>
```

Trocar o texto do botão de compartilhar para `WhatsApp`. Manter o id `btn-compartilhar` para não espalhar mudança.

No início, antes do `h1`:

```html
<p id="aviso-link" class="aviso-link" role="alert" hidden></p>
```

Lista das 15 respostas: `<div id="r-respostas" class="respostas" hidden></div>` entre `#r-complementos` e `.acoes`. No resultado próprio permanece `hidden`. No modo leitura é preenchida.

Botão extra, `hidden` fora do modo leitura:

```html
<button type="button" id="btn-fazer-o-meu" class="btn secundario" hidden>Fazer o meu diagnóstico</button>
```

### 5.8 CSS novo (sem alterar regras existentes)

```css
.r-data, .r-status { font-size: .8125rem; color: var(--creme-200); }
.aviso-link { padding: 12px 16px; color: var(--tinta); background: var(--creme-50); border-radius: 14px; font-weight: 600; }
.respostas section + section { margin-top: 12px; }
.respostas h3 { margin-bottom: 4px; font-size: .875rem; letter-spacing: .06em; text-transform: uppercase; }
.respostas dt strong { display: block; }
.respostas dd { margin: 4px 0 12px; padding-left: 12px; border-left: 3px solid var(--ambar); overflow-wrap: anywhere; }
```

Admin: reutilizar `styles.css` e acrescentar um bloco `.admin-*` no mesmo arquivo, ou um `admin.css` linkado só por `admin.html`. Preferir `admin.css` para não carregar estilo de admin no diagnóstico. Paleta: as mesmas variáveis, copiadas ou via `@import` de `styles.css`. Tabela com rolagem horizontal no celular. Campo de senha `type="password"`, `autocomplete="current-password"`.

---

## 6. PDF

### 6.1 Vendor

Na implementação:

```bash
npm install --no-save jspdf@4.2.1
mkdir -p public/vendor
cp node_modules/jspdf/dist/jspdf.umd.min.js public/vendor/jspdf.umd.min.js
```

Não commitar `node_modules`. Commitar o arquivo em `public/vendor/`. O UMD define `window.jspdf.jsPDF`. Carregar sob demanda, só no clique, com um `<script>` criado pelo `app.js` (`script.src = 'vendor/jspdf.umd.min.js'`), e guardar a Promise do carregamento para o segundo clique não baixar de novo. Sem CDN.

`package.json` não precisa ganhar dependência permanente: o arquivo vendorizado é a fonte da verdade em produção. Se `npm install --no-save` for inconveniente no ambiente de implementação, baixar o tarball de `jspdf@4.2.1` e extrair só esse dist.

### 6.2 Nome do arquivo

Função pura, em `public/lvo.js` (testável sem DOM):

```js
export function slugRestaurante(nome) {
  const base = String(nome ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return base || 'restaurante';
}

export function nomeArquivoPdf(nome) {
  return `diagnostico-lvo-${slugRestaurante(nome)}.pdf`;
}
```

Exemplos que o teste fixa:

| Entrada | Slug | Arquivo |
|---|---|---|
| `Cantina da Nona` | `cantina-da-nona` | `diagnostico-lvo-cantina-da-nona.pdf` |
| `  Açaí & Cia  ` | `acai-cia` | `diagnostico-lvo-acai-cia.pdf` |
| `` | `restaurante` | `diagnostico-lvo-restaurante.pdf` |
| `!!!` | `restaurante` | `diagnostico-lvo-restaurante.pdf` |

### 6.3 Triângulo: SVG → PNG no canvas

O SVG da tela usa classes de `styles.css`. Um SVG serializado e desenhado via `Image` **não** aplica CSS externo. Também não herda a fonte do `body`.

`public/pdf.js` exporta `svgParaPdf(layout, notas)`, que monta um SVG **autocontido**:

- `xmlns="http://www.w3.org/2000/svg"`
- `width` e `height` em pixels de alta resolução: viewBox 360×316 multiplicado por 3 → 1080×948
- `<style>` interno com as regras equivalentes às classes atuais, com cores em hex (não `var()`), `font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`, `text-anchor: middle`, e sem animação de halo (o PDF é estático; no 10/10/10 usar o halo em destaque, parado)
- textos com `font-size` e `font-weight` já presentes no SVG atual
- fundo do PNG: retângulo `#5C2617` cobrindo o viewBox, para o triângulo creme continuar legível como no cartão

Rasterização:

```js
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
```

Se `toDataURL` ou o desenho falhar (Safari antigo, SVG rejeitado), o PDF segue sem a imagem e escreve a linha `Triângulo indisponível neste aparelho.` As notas e o restante não dependem do canvas.

Antes de desenhar, `await document.fonts.ready` quando `document.fonts` existir, para a fonte do sistema estar disponível no canvas. Não embutir webfont: o site não usa webfont.

### 6.4 Layout A4

`jsPDF` com `{ unit: 'pt', format: 'a4' }`. Página 595.28 × 841.89 pt. Margem 40 pt. Área útil 515 pt de largura.

Paleta no PDF:

| Uso | Cor |
|---|---|
| Faixa do cabeçalho | `#743724` |
| Texto do cabeçalho | `#FBE9DC` |
| Título de seção | `#743724` |
| Texto | `#2B1208` |
| Texto secundário | `#7A4A38` |
| Fundo de bloco | `#FFF7F0` |
| Filete | `#F28C28` |
| Crítico / Alerta / Saudável | `#B3261E` / `#F2B233` / `#2F7D4E` |

Ordem do conteúdo:

1. Cabeçalho: `Diagnóstico Método LVO` e o subtítulo `Lucro, Vendas e Operacional`.
2. Restaurante, ou `Restaurante não informado`.
3. Data/hora: `formatarDataHoraBRT`. Se não houver data (salvamento falhou), usar o instante da geração do PDF e rotular `Gerado em`.
4. `Dados da operação` — os 5 campos de `resumoOperacao`.
5. As 3 notas, cada uma com `rotuloNota`, `nota/10`, rótulo da faixa e o texto da régua.
6. Régua de interpretação: as 3 faixas com `min–max`, rótulo e texto, iguais a `FAIXAS`.
7. Imagem do triângulo, largura até 280 pt, centralizada, com a legenda `0 fica na ponta (junto da letra) · 10 fica no centro (Equilíbrio Ideal)`.
8. `Respostas`: as 15 perguntas, na ordem L1…O5. Cada item: título, rótulo da resposta (`Sim` / `Mais ou menos` / `Não`) e, quando houver, o complemento.

Quebra de página:

- Constante `rodape = 36`. Antes de desenhar um bloco, se `y + alturaDoBloco > 841.89 - 40 - rodape`, chamar `doc.addPage()` e repor `y = 40`.
- Texto longo: `doc.splitTextToSize(texto, largura)` e desenhar linha a linha. Se a próxima linha não couber, nova página e continuar. Nenhuma linha pode ser cortada no meio pela borda.
- Não usar `window.print()`.

Rodapé em cada página: `Método LVO · Giovani Prass` e `página N`.

Acentos: as fontes padrão do jsPDF (Helvetica) cobrem o português em WinAnsi se o texto for passado como string Unicode e a fonte for a padrão recente do jsPDF 4. Conferir no PDF gerado: `Não`, `ç`, `ã`, `é`. Se algum acento sair errado, embutir uma fonte TTF livre (por exemplo Liberation Sans) em `public/vendor/` e registrar com `doc.addFileToVFS` + `doc.addFont`. O plano prefere a fonte padrão e só embute TTF se a conferência visual falhar. Os caracteres `—` e `·` do site, se a fonte padrão não os tiver, são trocados no PDF por `-` e `/`.

### 6.5 Download no celular e no desktop

```js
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
  // iOS Safari ignora o atributo download em vários casos: abrir o blob.
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios) window.open(url, '_blank');
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
```

O clique em `#btn-pdf` desabilita o botão, mostra `Gerando PDF...` no próprio botão, gera e restaura o rótulo. Erro: toast `Não foi possível gerar o PDF.`

No iPhone, `window.open` precisa acontecer ainda no gesto do usuário. Por isso a geração (canvas + jsPDF) deve ser rápida; se o Safari bloquear a janela por causa do `await`, o fallback é: depois de gerar, mostrar um link `Abrir PDF` com `href` do blob e `target="_blank"`, visível até o próximo clique. O plano trata esse link como parte do fluxo, não como detalhe: em iOS, além da tentativa de `a.click()` e `window.open`, o link fica disponível se a janela não abrir.

---

## 7. Página `/historico`

### 7.1 `public/admin.html`

- `lang="pt-BR"`, viewport igual ao do site, `theme-color` `#743724`.
- `<meta name="robots" content="noindex, nofollow">`.
- `<title>Histórico — Diagnóstico Método LVO</title>`.
- Link para `styles.css` e `admin.css`.
- Formulário: label `Senha`, input `#senha`, botão `Entrar`.
- `#erro` com `role="alert"`.
- Filtro `#filtro` (label `Filtrar por restaurante`), escondido até a lista carregar.
- `#lista` vazio; a lista é montada por JS.
- `#vazio` com `Nenhum diagnóstico encontrado.`
- Script `type="module"` `admin.js`.

### 7.2 `public/admin.js`

- Senha só em `sessionStorage`, chave `lvo:admin`. Nunca em `localStorage`, nunca na URL.
- Ao abrir: se há senha na sessão, consultar direto. Se a consulta voltar 401, apagar a sessão e pedir a senha de novo.
- Submit: `sessionStorage.setItem`, depois `GET /api/admin/diagnosticos` com `Authorization: Bearer ${senha}`.
- 401: mensagem `Senha incorreta.` e limpar o campo.
- 200: guardar `itens` em memória e renderizar.
- Filtro: `input` no campo, sem nova consulta. Comparar `restaurante` com `toLocaleLowerCase('pt-BR')`, `includes` do texto digitado. Nome vazio conta como string vazia e só aparece se o filtro estiver vazio.
- Cada linha, criada com `document.createElement` e `textContent`:
  - data/hora: `formatarDataHoraBRT(created_at)`
  - restaurante, ou `—` se null
  - faturamento do último mês: `resumoOperacao(operacao)` item `fatUltimo`, ou `—`
  - notas `L`, `V`, `O` a partir de `notas`
  - link `<a href="/?r=${id}">Abrir</a>`. O `id` só vira `href` se `ehUuid(id)`.
- Sair: botão que limpa `sessionStorage` e a lista.

Não usar `innerHTML` com dado do banco. O único HTML fixo é o da página.

### 7.3 `public/admin.css`

Fundo e tipografia iguais aos do site. Cartão creme para o formulário. Tabela com cabeçalho terracota e linhas creme. Alvos de toque com pelo menos 44 px. Em 360 px a tabela rola na horizontal dentro de um contêiner, sem estourar a página.

---

## 8. `vercel.json` final

```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": null,
  "outputDirectory": "public",
  "functions": {
    "api/diagnosticos.js": { "includeFiles": "public/lvo.js" },
    "api/admin/diagnosticos.js": { "includeFiles": "public/lvo.js" }
  },
  "rewrites": [
    { "source": "/historico", "destination": "/admin.html" },
    { "source": "/historico/", "destination": "/admin.html" }
  ],
  "headers": [
    {
      "source": "/historico",
      "headers": [{ "key": "X-Robots-Tag", "value": "noindex, nofollow" }]
    },
    {
      "source": "/historico/",
      "headers": [{ "key": "X-Robots-Tag", "value": "noindex, nofollow" }]
    },
    {
      "source": "/admin.html",
      "headers": [{ "key": "X-Robots-Tag", "value": "noindex, nofollow" }]
    }
  ]
}
```

O estático do diagnóstico não ganha header novo. `outputDirectory` continua `public`.

---

## 9. `scripts/build.js`

Passar a conferir:

Arquivos em `public/`: `index.html`, `styles.css`, `app.js`, `lvo.js`, `pdf.js`, `admin.html`, `admin.js`, `admin.css`, `vendor/jspdf.umd.min.js`.

Arquivos fora de `public/`: `api/diagnosticos.js`, `api/admin/diagnosticos.js`, e cada arquivo de `api/_lib/` listado na §1.

Referências:

- `index.html` continua citando `styles.css` e `app.js`.
- `admin.html` cita `styles.css`, `admin.css` e `admin.js`.
- `admin.html` contém `noindex`.
- `index.html` contém `btn-pdf`, `r-status`, `r-data`.

`node --check` em todo `.js` de `public/` (exceto o vendor minificado, que também pode ser checado) e em todo `.js` de `api/`.

Conferir que `public/vendor/jspdf.umd.min.js` contém a string `4.2.1` no cabeçalho, para não publicar um arquivo truncado.

Conferir que `vercel.json` contém `outputDirectory` `public`, o rewrite `/historico` e `includeFiles` `public/lvo.js`.

A mensagem final passa a dizer quantos arquivos foram conferidos.

`.gitignore` ganha:

```
.env
.env.local
```

---

## 10. Testes

Comando: `npm test`. O `node --test` descobre `test/**/*.js`.

### 10.1 `test/lvo.test.js` — acrescentar, e ajustar os deepEqual de estado

1. `estadoInicial` inclui `diagnosticoId: null` e `salvoEm: null`.
2. `normalizarEstado` preserva UUID válido em minúsculas e descarta `diagnosticoId` inválido (`"abc"`, número, UUID sem hífen).
3. `salvoEm` inválido vira `null`. Sem `diagnosticoId`, `salvoEm` vira `null` mesmo que venha preenchido.
4. Estado v1 antigo (fixture já existente) ganha os dois campos nulos e continua abrindo.
5. `slugRestaurante` e `nomeArquivoPdf`: a tabela da §6.2.
6. `textoWhatsAppCurto`: texto exato do fixture; sem restaurante a linha some; URL `https://metodolvo.com/?r=<uuid>` na última linha.
7. `textoCompartilhar` atual **não muda** (os testes existentes continuam verdes). O texto curto é função nova.
8. `rotuloResposta`: `sim→Sim`, `parcial→Mais ou menos`, `nao→Não`.
9. `listaRespostas`: 15 itens, complemento só em sim/parcial com texto.
10. `formatarDataHoraBRT('2026-12-19T18:40:00.000Z')` contém `19/12/2026` e `15:40` (18:40 UTC = 15:40 em São Paulo, sem horário de verão).
11. `ehUuid` aceita maiúsculas e rejeita lixo.

### 10.2 `test/api.test.js`

Helper `payloadValido()` com 15 `nao`, operação completa, restaurante `Cantina`.

**Validação**

- Payload válido: `validarPayload` ok.
- Nome com 61 caracteres: inválido. Nome com 60: ok. Nome ausente: ok, vira `""`.
- Operação sem um campo: inválido. `pessoas: "0"`: inválido. `marketing: "0"`: válido. `fatUltimo: "abc"`: inválido. `fatUltimo: "52.000"`: válido.
- 14 respostas: inválido. Resposta `talvez`: inválido. Id extra: inválido.
- `sim` sem complemento, com `""` ou com `"   "`: inválido. `parcial` sem complemento: inválido. `nao` sem complemento: válido.
- Complemento com 121 caracteres: inválido. Com 120: válido.
- `notas` enviadas pelo cliente não entram em `dados`.

**Recálculo**

- Fixture L=7, V=8, O=3: `registroParaGravar` produz essas notas e faixas `alerta`, `saudavel`, `critico`, mesmo que o payload de entrada traga `notas: { L: 0, V: 0, O: 0 }`.

**Handlers com fetch mockado**

Mock: função que registra as chamadas e devolve `Response` combinadas.

- POST válido: o mock recebe URL terminando em `/rest/v1/diagnosticos`, header `Prefer: return=representation`, `apikey` igual à env de teste, e o corpo **sem** notas do cliente e **com** notas recalculadas. O handler responde 201, corpo com `id`, `created_at` e `url` `https://metodolvo.com/?r=<id>`. Header `Cache-Control: no-store`.
- POST inválido: 400, e o mock **não** é chamado.
- POST com corpo de 20 000 bytes: 413, mock não chamado.
- GET sem id: 400, mock não chamado.
- GET com id `nao-uuid`: 400, mock não chamado.
- GET com UUID e mock devolvendo `[]`: 404.
- GET com UUID e mock devolvendo um registro: 200, e a URL do mock contém `id=eq.<uuid>` e não contém `select=*`.
- GET na rota de diagnósticos **não** chama o endpoint de listagem (`order=created_at`).
- Admin sem header: 401, mock não chamado.
- Admin com `Bearer errada`: 401, mock não chamado.
- Admin com a senha certa: 200, `{ itens }`, e o mock foi chamado com `order=created_at.desc` e `limit=500`.
- `senhaConfere('abc', 'abc')` é true; `senhaConfere('abc', 'abd')` é false; `senhaConfere('abc', '')` é false. Senhas de tamanhos diferentes não lançam (o hash iguala o tamanho).
- Método PUT em qualquer um dos dois handlers: 405.

Env de teste: `{ SUPABASE_URL: 'https://exemplo.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'chave-de-teste', ADMIN_PASSWORD: 'senha-de-teste' }`. Nenhuma chave real nos testes.

### 10.3 O que os testes Node não cobrem

Canvas, jsPDF, iOS e o rewrite `/historico` ficam no checklist manual e no smoke de produção (§12).

---

## 11. Riscos e mitigação

### 11.1 Bundle da função sem `public/lvo.js`

Sintoma no preview: 500 e log `ERR_MODULE_NOT_FOUND`.

Mitigação já no primeiro deploy: import literal + `includeFiles`.

Alternativa se falhar: `scripts/build.js` copia `public/lvo.js` para `api/_lib/lvo-regras.js` e os módulos de `api/_lib` importam `./lvo-regras.js`. O arquivo copiado entra no `.gitignore` e é gerado no `build`. Como a Vercel roda `npm run build` quando o script existe, a cópia estará presente no deploy. Conferir no log do build que `build ok` apareceu **antes** do empacotamento das funções. Se a Vercel empacotar as funções sem rodar o build script, a cópia não serve e o caminho certo passa a ser `includeFiles` mais import de `../../public/lvo.js`. Por isso a cópia é plano B, não o plano A.

### 11.2 `api/_lib` virar rota

Sintoma: `/api/_lib/validar` não dá 404. Mover para `/lib` na raiz e atualizar imports. Utilitários fora de `api/` são o arranjo que a doc atual recomenda.

### 11.3 `outputDirectory` e função 404

Sintoma: `/api/diagnosticos` devolve o HTML do site ou 404. Conferir build logs. Não mover `api/` para dentro de `public/`.

### 11.4 jsPDF e acentos

Conferir um PDF com `Não`, `ç`, `ã`. Se falhar, embutir Liberation Sans (§6.4).

### 11.5 SVG no canvas

CSS externo não entra no desenho. O SVG do PDF leva estilo e fonte embutidos. Fundo `#5C2617`. Escala 3×. Falha do canvas não impede o resto do PDF.

### 11.6 Download no iOS

`download` pode ser ignorado. Tentar `<a download>`, depois `window.open` do blob, e deixar o link `Abrir PDF` se a janela for bloqueada. Testar em iPhone real ou no simulador; o Chrome desktop não reproduz esse caso.

### 11.7 Duplo insert

A trava em memória cobre duplo clique e re-render. Recarregar depois de um 201 já gravado no `localStorage` não reinsere. Resposta perdida depois do insert pode gerar um segundo registro se a pessoa recarregar. Aceito: não há chave de idempotência no schema. Não criar essa coluna neste plano.

### 11.8 Modo leitura e `localStorage`

Qualquer `salvar()` no modo leitura apagaria o diagnóstico em andamento do visitante. `salvar()` vira no-op enquanto `modoLeitura` for verdadeiro. O teste manual: gravar um estado local, abrir `/?r=<uuid>`, voltar para `/` e confirmar que o estado local continua.

### 11.9 Admin e XSS

Nome de restaurante e complementos são texto livre. A lista do admin só usa `textContent`. O link usa `id` validado por `ehUuid`.

### 11.10 Segredos

`vercel env pull` grava `.env.local`, que o `.gitignore` passa a ignorar. Não colar a service role em issue, print ou no front. No dashboard, as três variáveis ficam em Production e Preview.

### 11.11 Resultado offline

Se a API cair, o resultado na tela não depende dela. Badge de falha, WhatsApp com o texto e o link atuais, PDF ainda gerável com os dados locais (data = instante da geração, rotulada `Gerado em`).

---

## 12. Validação em produção

Pré-requisito de deploy: variáveis no projeto Vercel `checklist-lvo`.

```bash
npm test
npm run build
vercel env ls
vercel deploy --yes          # preview
# smoke no preview, depois:
vercel deploy --prod --yes
```

Smoke no preview e de novo em `https://metodolvo.com`:

```bash
# estático intacto
curl -sI https://metodolvo.com/ | head
curl -sI https://metodolvo.com/lvo.js | grep -i content-type
curl -sI https://metodolvo.com/vendor/jspdf.umd.min.js | grep -i content-type

# rewrite e noindex
curl -sI https://metodolvo.com/historico | grep -iE 'HTTP/|x-robots|content-type'
curl -s https://metodolvo.com/historico | grep -c noindex

# API
curl -sI -X POST https://metodolvo.com/api/diagnosticos | grep -i cache-control
curl -s -o /dev/null -w '%{http_code}\n' https://metodolvo.com/api/diagnosticos
# esperado 400 (GET sem id), nunca uma lista

curl -s -o /dev/null -w '%{http_code}\n' \
  'https://metodolvo.com/api/diagnosticos?id=nao-e-uuid'
# 400

curl -s -o /dev/null -w '%{http_code}\n' \
  'https://metodolvo.com/api/diagnosticos?id=00000000-0000-4000-8000-000000000000'
# 404

curl -s -o /dev/null -w '%{http_code}\n' https://metodolvo.com/api/admin/diagnosticos
# 401

curl -s -o /dev/null -w '%{http_code}\n' \
  -H "Authorization: Bearer senha-errada" \
  https://metodolvo.com/api/admin/diagnosticos
# 401
```

Fluxo manual, 390 px e desktop:

1. Completar um diagnóstico. Badge passa por `Salvando...` e chega em `Salvo no histórico`. Recarregar: continua salvo, e a lista do admin (com a senha) ganha **uma** linha nova, não duas.
2. WhatsApp: o texto curto contém as 3 notas e `https://metodolvo.com/?r=`.
3. Abrir esse link em outra aba, com um diagnóstico local diferente já salvo. O resultado do link aparece completo, com data/hora. Voltar a `/`: o diagnóstico local continua.
4. `/?r=abc`: aviso amigável e tela inicial. O `localStorage` não muda.
5. Baixar PDF no desktop e no iPhone. Abrir o arquivo: cabeçalho, restaurante, data BRT, operação, 3 notas, régua, triângulo legível, 15 respostas, sem texto cortado na margem, quebra de página limpa.
6. `/historico`: senha errada mostra erro; senha certa lista; filtro por nome funciona; `Abrir` leva ao resultado. Recarregar a aba mantém a sessão; fechar a aba e abrir de novo pede a senha.
7. Desligar a rede e chegar ao resultado: o resultado aparece e o badge diz `Não salvo (sem conexão)`.
8. `Refazer diagnóstico` e concluir de novo: novo id, nova linha no histórico.
9. Visual do início, da pergunta e do resultado próprio: igual ao aprovado, com os acréscimos discretos (badge, data, botão PDF, rótulo WhatsApp).

Conferir também que `GET https://metodolvo.com/api/_lib/validar` dá 404 e que o HTML publicado não contém `SUPABASE_SERVICE_ROLE_KEY` nem `ADMIN_PASSWORD`.

---

## 13. Ordem de implementação

### Tarefa 1 — Regras puras e testes de estado, slug e texto curto

**Arquivos:** `public/lvo.js`, `test/lvo.test.js`

- [ ] Escrever os testes da §10.1 e rodá-los. Esperado: falham porque as funções ainda não existem.
- [ ] Implementar `ehUuid`, `slugRestaurante`, `nomeArquivoPdf`, `rotuloResposta`, `listaRespostas`, `formatarDataHoraBRT`, `textoWhatsAppCurto`, e os campos `diagnosticoId` / `salvoEm` em `estadoInicial` e `normalizarEstado`.
- [ ] Atualizar os deepEqual antigos de estado.
- [ ] `npm test` verde, inclusive os 39 testes atuais.

### Tarefa 2 — Validação, recálculo e handlers

**Arquivos:** `api/_lib/*`, `api/diagnosticos.js`, `api/admin/diagnosticos.js`, `test/api.test.js`

- [ ] Escrever `test/api.test.js` conforme a §10.2. Esperado: falha por módulo ausente.
- [ ] Implementar `api/_lib` e as duas entradas, com `fetch` e `env` injetados.
- [ ] `npm test` verde.
- [ ] Confirmar que nenhum arquivo de `api/` menciona a chave real e que o front não importa nada de `api/`.

### Tarefa 3 — `vercel.json`, env de exemplo e build

**Arquivos:** `vercel.json`, `scripts/build.js`, `.gitignore`

- [ ] Aplicar o JSON da §8.
- [ ] Atualizar `scripts/build.js` (§9). Nesta altura `pdf.js`, admin e vendor ainda podem não existir: fazer esta tarefa **depois** das tarefas 4–6, ou deixar o build falhar até esses arquivos existirem. Ordem prática: tarefas 4, 5 e 6 primeiro; o build fecha por último, antes do deploy.
- [ ] `.gitignore` com `.env` e `.env.local`.

### Tarefa 4 — Front: salvar, link, WhatsApp

**Arquivos:** `public/index.html`, `public/app.js`, `public/styles.css`

- [ ] Badge, data, modo leitura, trava de POST, `salvar()` no-op em modo leitura, texto curto quando há id.
- [ ] `vercel dev` com `.env.local`: concluir, recarregar, abrir `?r=`, abrir id inválido, refazer.
- [ ] Conferir no Application do navegador que o modo leitura não alterou `lvo:v1`.

### Tarefa 5 — PDF

**Arquivos:** `public/vendor/jspdf.umd.min.js`, `public/pdf.js`, `public/app.js`, `public/index.html`

- [ ] Vendorizar jsPDF 4.2.1.
- [ ] SVG autocontido, canvas 3×, layout A4, quebra de página, nome do arquivo, fallback iOS.
- [ ] Gerar PDF do fixture 7/8/3 e do 10/10/10 e do 0/0/0. Ler o PDF: triângulo com cores, textos com acento, 15 respostas, sem corte.

### Tarefa 6 — Admin

**Arquivos:** `public/admin.html`, `public/admin.js`, `public/admin.css`

- [ ] Senha, sessionStorage, lista, filtro, `textContent`, link `/?r=`.
- [ ] `vercel dev`: `/historico` abre o admin; sem senha a API responde 401.

### Tarefa 7 — Build, preview, produção

- [ ] `npm test` e `npm run build` verdes.
- [ ] Preview, smoke da §12, checklist manual.
- [ ] Produção e o mesmo smoke em `https://metodolvo.com`.
- [ ] Se o preview falhar por módulo não encontrado, aplicar a §11.1 e repetir o preview antes da produção.

---

## 14. Fora deste plano

- Login de usuário, edição ou exclusão de diagnóstico.
- Política de RLS para `anon`. O acesso continua só pela service role no servidor.
- Paginação além do teto de 500 no admin. Se o volume passar disso, outro plano.
- Idempotência no banco.
- Mudança de paleta, de perguntas ou de pontuação.
