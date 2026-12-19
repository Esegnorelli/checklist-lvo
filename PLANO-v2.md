# PLANO v2 — Checklist LVO: 3 ajustes de código

Base: `PLANO.md` (v1, publicada, visual aprovado: "está perfeito, no mais não muda nada"). Este documento descreve **só o que muda**. O que não aparece aqui fica exatamente como está no código atual. O 4º pedido (domínio) não envolve código e fica fora deste plano.

## 0. Regras gerais

- Não mexer em regras CSS existentes, paleta, tipografia, geometria (`GEO`, `layoutTriangulo`), régua, pontuação nem textos da fonte. A única exceção são 2 seletores do bloco de complementos, que passam a incluir também `.operacao` (§4.5). Isso não muda nada do que já é renderizado.
- Nenhum arquivo novo em `public/`. O `scripts/build.js` não muda, porque continuam os mesmos 4 arquivos.
- Toda regra testável vai para `lvo.js`, que é puro, e ganha teste. O `app.js` só liga o DOM.
- Texto do usuário continua entrando só por `textContent` ou `value`, nunca por `innerHTML`.

## 1. Fluxo de telas, navegação, retomada e progresso

```
Início ─Iniciar─▶ Dados da operação ─Continuar─▶ Transição ─Iniciar─▶ Pergunta 1…15 ─Ver resultado─▶ Resultado
   ▲                    │ Voltar                     │ Voltar             │ Voltar (na 1)
   └────────────────────┘          Dados ◀───────────┘    Transição ◀─────┘
```

| De | Ação | Para | Regra |
|---|---|---|---|
| Início | Iniciar diagnóstico | `dados` | Zera `respostas`, `complementos` e `indice`. Mantém `restaurante` e `operacao`, então os campos voltam preenchidos. |
| Início | Continuar de onde parei | `operacaoCompleta(operacao) ? 'pergunta' : 'dados'` | O botão aparece pela mesma regra de hoje (há respostas). O rótulo "(pergunta N/15)" não muda. |
| Dados | ← Voltar | `inicio` | Não valida e mantém o que foi digitado. |
| Dados | Continuar → | `transicao` | Só avança se `errosOperacao` vier vazio; senão mostra os avisos (§4). |
| Transição | ← Voltar | `dados` | — |
| Transição | Iniciar → | `pergunta`, no `estado.indice` atual | Num início novo o índice é 0. |
| Pergunta 1 | ← Voltar | `transicao` | **Muda:** hoje volta ao Início. |
| Pergunta N | Avançar → / Ver resultado | próxima / `resultado` | Com o bloqueio do complemento (§3). |
| Resultado | Refazer diagnóstico | `inicio` | Mesmo `confirm`. Mantém `restaurante` e `operacao`, que voltam preenchidos e editáveis na etapa Dados. |

- **Retomada ao recarregar:** `tela === 'resultado'` reabre no Resultado, como hoje. Qualquer outra tela (`dados`, `transicao`, `pergunta`) reabre no Início, com "Continuar" quando houver respostas. Sem respostas, "Iniciar" leva a Dados com os campos já preenchidos pelo armazenamento, então nada se perde.
- **Barra de progresso:** existe só na tela de Pergunta. `progresso()` e `aria-valuemax="15"` não mudam. Dados e Transição não têm barra e não contam como pergunta. Na pergunta 1 a barra continua mostrando "1/15".
- A cada troca de tela continua valendo o `mostrar()` atual: `scrollTo(0,0)`, foco no título da tela e `salvar()`.

## 2. Estado e localStorage (compatível com a v1)

```
estado = { v: 1, tela, restaurante, operacao, indice, respostas, complementos }
tela     ∈ 'inicio' | 'dados' | 'transicao' | 'pergunta' | 'resultado'
operacao = { fatUltimo?, fatPenultimo?, fatAntepenultimo?, pessoas?, marketing? }   // strings, máx. 16 caracteres
```

- **A mudança é só aditiva.** Por isso mantemos `v: 1` e a chave `lvo:v1`, sem migração:
  - Estado antigo, sem `operacao`, carrega com `operacao: {}`.
  - Um `app.js` antigo em cache que leia o estado novo também funciona: ele ignora `operacao`, e uma tela que ele não conhece vira `inicio`.
  - Subir para `v: 2` obrigaria a escrever migração, porque o `normalizarEstado` atual descarta tudo o que não é `v === 1`.
- `estadoInicial()` passa a devolver `{ v:1, tela:'inicio', restaurante:'', operacao:{}, indice:0, respostas:{}, complementos:{} }`.
- `normalizarEstado`:
  - `TELAS` passa a ter as 5 telas.
  - `operacao` mantém só os ids de `CAMPOS_OPERACAO` com valor string não vazio, cortado com `slice(0, 16)`.
  - O resto fica igual.
  - **Não** exige `operacaoCompleta` nem complementos para `tela:'resultado'`. Assim, um resultado salvo na v1 continua abrindo, e o bloco "Dados da operação" só aparece se houver dados.
- **Estado v1 no meio do questionário:** Continuar → Dados (vazios e obrigatórios) → Transição → pergunta salva. Os complementos que faltarem em perguntas anteriores só serão exigidos se a pessoa voltar a elas.

## 3. Ajuste 1 — complemento obrigatório em "Sim" e "Mais ou menos / Estimo"

### 3.1 `public/lvo.js`

- **`PERGUNTAS`:** novo campo `rotuloComplemento = seSim.replace(/^Se Sim: /, '')`, por exemplo "Qual é a % ou valor?". O campo `seSim` continua no dado, para manter o teste de fidelidade à fonte.
- **`export const pedeComplemento = (valor) => valor === 'sim' || valor === 'parcial'`.**
- **`export function pendencia(estado)`** devolve `null | 'resposta' | 'complemento'`, olhando a pergunta de `estado.indice`:
  - sem resposta válida → `'resposta'`;
  - `pedeComplemento(resposta)` e `textoDe(estado.complementos, id)` vazio (já faz `trim`) → `'complemento'`;
  - qualquer outro caso → `null`.
- **`podeAvancar(estado)` passa a ser `pendencia(estado) === null`.** É um contrato novo: agora exige o complemento.
- **`resumoComplementos`:**
  - o filtro `respostas[p.id] === 'sim'` vira `pedeComplemento(respostas[p.id])`;
  - o item vira `{ id, titulo, rotuloComplemento, resposta }` (sai `seSim`).
- **`textoCompartilhar`:** as linhas continuam no formato `• {titulo}: {resposta}` e agora incluem "Mais ou menos", porque vêm do `resumoComplementos`.
- `pontos`, `calcularNotas`, `completo` e `FAIXAS` não mudam. A pontuação continua Sim +2, Mais ou menos +1, Não 0.

### 3.2 `public/index.html` (`#p-extra`)

```html
<div id="p-extra" class="extra" hidden>
  <label id="p-seSim" class="campo-rotulo escuro" for="p-complemento"></label>
  <input id="p-complemento" class="campo" type="text" maxlength="120" placeholder="Digite sua resposta"
         enterkeyhint="next" autocomplete="off" required aria-describedby="p-complemento-erro">
  <p id="p-complemento-erro" class="erro"></p>
</div>
```

- O `#form-pergunta` já tem `novalidate`, então `required` só dá a semântica, sem o balão nativo do navegador.
- O id `p-seSim` fica como está; muda só o conteúdo.

### 3.3 `public/app.js`

- **Helper novo `marcarErro(input, mensagem)`**, usado nos ajustes 1 e 2:
  - Mensagem não vazia: põe `aria-invalid="true"` no campo e escreve o texto em `#${input.id}-erro`.
  - Mensagem vazia: remove `aria-invalid` e limpa o texto.
  - O `<p class="erro">` fica sempre no DOM e vazio quando não há erro. Assim o `aria-describedby` fixo não lê nada fora de hora.
- **`renderPergunta`:** `$('p-seSim').textContent = q.rotuloComplemento` e `marcarErro($('p-complemento'), '')`.
- **`atualizarPergunta`:**
  - `$('p-extra').hidden = !pedeComplemento(resposta)`;
  - `$('btn-avancar').disabled = pendencia(estado) === 'resposta'`, ou seja, desabilitado só sem opção marcada, como hoje.
- **`change` em `#p-opcoes`:** se a nova resposta não pede complemento ("Não"), limpa o erro. O texto continua guardado, como hoje.
- **`input` em `#p-complemento`:** faz o mesmo de hoje e limpa o erro.
- **`submit` de `#form-pergunta`** (cobre o clique em Avançar e o Enter no campo):
  ```
  const falta = pendencia(estado);
  if (falta === 'complemento') { marcarErro(campo, 'Preencha este campo para avançar.'); campo.focus(); return; }
  if (falta) return;
  ```
- **Por que Avançar não fica `disabled` com o campo vazio:** um botão desabilitado não explica o motivo nem recebe foco. Em vez disso, a ação é bloqueada e o aviso aparece abaixo do campo, que recebe o foco.
- **Voltar** nunca valida.
- **`renderResultado`:** o `<small>` de cada item do resumo passa a usar `item.rotuloComplemento`.

### 3.4 `public/styles.css` (só regras novas)

```css
.erro { margin-top: 6px; font-size: .875rem; font-weight: 600; color: #B3261E; } /* 6.17:1 sobre #FFF7F0 */
.erro:empty { display: none; }
.campo[aria-invalid="true"] { border-color: #B3261E; }
```

## 4. Ajuste 2 — Dados da operação (etapa entre Início e Transição)

### 4.1 Decisões

- **Os 5 campos são obrigatórios.** Motivos:
  - A etapa existe só para eles; com campos opcionais ela vira uma tela que se pula.
  - Fica coerente com o complemento, que também passou a ser obrigatório.
  - Reaproveita o mesmo aviso (`marcarErro`).
- **Valores aceitos:**
  - Marketing aceita 0, que aparece como "R$ 0".
  - Pessoas tem de ser inteiro ≥ 1.
- **Sem máscara durante a digitação.** Máscara ao vivo faz o cursor pular no Android. O campo aceita o formato brasileiro ou o ponto decimal e, ao sair do campo (evento `change`), reformata: `52000` vira `52.000` e `1234,5` vira `1.234,50`.
- **"R$" é um prefixo visual fixo** dentro do campo.
- **Campos `type="text"` com `inputmode`**, e não `type="number"`. O `type="number"` rejeita vírgula, mostra spinner e muda de valor com a roda do mouse.
  - No iOS em pt-BR, o `inputmode="decimal"` só tem vírgula; por isso "45000" e "45000,50" precisam ser aceitos.

### 4.2 `public/lvo.js`

```js
export const CAMPOS_OPERACAO = [
  { id: 'fatUltimo',        tipo: 'reais',   rotulo: 'Faturamento do último mês' },
  { id: 'fatPenultimo',     tipo: 'reais',   rotulo: 'Faturamento do penúltimo mês' },
  { id: 'fatAntepenultimo', tipo: 'reais',   rotulo: 'Faturamento do antepenúltimo mês' },
  { id: 'pessoas',          tipo: 'pessoas', rotulo: 'Pessoas na operação (contando os donos)' },
  { id: 'marketing',        tipo: 'reais',   rotulo: 'Investimento mensal em marketing' },
];
```

O `rotulo` é o texto usado no Resultado e no WhatsApp. As perguntas do formulário ficam no HTML (§4.3).

| Export | Contrato |
|---|---|
| `lerReais(texto)` | Devolve `number \| null`. Primeiro remove `R$` e espaços (`/R\$\|\s/g`). Aceita só 3 formatos: `^\d{1,3}(\.\d{3})+(,\d{1,2})?$` (milhar com ponto), `^\d+(,\d{1,2})?$` e `^\d+\.\d{1,2}$` (ponto decimal). Qualquer outra entrada dá `null`: vazio, letras, negativo, `1,2,3`, `52.00.0`. |
| `formatarValor(n)` | Usa `Intl.NumberFormat('pt-BR')`, com 0 casas se `n` for inteiro e 2 casas se não for: `52000 → '52.000'`, `1234.5 → '1.234,50'`, `0 → '0'`. Garante `lerReais(formatarValor(n)) === n`. |
| `lerPessoas(texto)` | Devolve um inteiro ≥ 1 ou `null`. Aceita `^\d{1,4}$` depois do `trim()`. |
| `errosOperacao(operacao)` | Devolve `{ [id]: mensagem }` só com os ids que têm erro, na ordem de `CAMPOS_OPERACAO`. Mensagens: vazio ou só espaços → "Preencha este campo para continuar."; reais inválido → "Digite só o valor, ex.: 45.000,00"; pessoas inválido → "Digite um número inteiro, a partir de 1." |
| `operacaoCompleta(operacao)` | `Object.keys(errosOperacao(operacao)).length === 0`. |
| `resumoOperacao(operacao)` | Devolve `[{ id, rotulo, valor }]` só com os campos válidos, na ordem. O valor é `'R$ ' + formatarValor(n)` para reais e `String(n)` para pessoas. Com `{}`, devolve `[]`. |
| `textoCompartilhar({ restaurante, operacao = {}, respostas, complementos, url })` | Logo depois das 3 linhas de nota, se `resumoOperacao` não vier vazio, acrescenta uma linha vazia, `Dados da operação:` e uma linha `{rotulo}: {valor}` por campo. O resto não muda. |

Texto do WhatsApp com tudo preenchido:

```
*Diagnóstico Método LVO — Lucro, Vendas e Operacional*
Restaurante: Cantina da Nona

Seu Lucro: 7/10 (Alerta)
Suas Vendas: 8/10 (Saudável)
Seu Operacional: 3/10 (Crítico)

Dados da operação:
Faturamento do último mês: R$ 52.000
Faturamento do penúltimo mês: R$ 48.500,50
Faturamento do antepenúltimo mês: R$ 50.000
Pessoas na operação (contando os donos): 6
Investimento mensal em marketing: R$ 1.500

Respostas complementares:
Lucro
• CMV (Custo de Mercadoria Vendida): 32%
• Ficha Técnica e Precificação: há 2 meses        ← resposta "Mais ou menos"
Operacional
• Controle de Estoque e Desperdício: semanal

0 fica na ponta, 10 no centro (Equilíbrio Ideal).
Faça o seu: https://<dominio>/
```

### 4.3 `public/index.html` — nova seção logo depois de `#tela-inicio`

```html
<!-- Dados da operação -->
<section id="tela-dados" class="tela" aria-labelledby="titulo-dados" hidden>
  <form id="form-dados" class="pergunta-form" novalidate>
    <div class="cartao">
      <p class="kicker">Antes do diagnóstico</p>
      <h2 id="titulo-dados" class="pergunta" tabindex="-1">Dados da operação</h2>
      <fieldset class="grupo-campos">
        <legend class="campo-rotulo escuro">Faturamento dos últimos 3 meses</legend>
        <div class="campo-bloco">
          <label class="sub-rotulo" for="op-fatUltimo">Último mês</label>
          <div class="moeda"><span aria-hidden="true">R$</span><input id="op-fatUltimo" class="campo" type="text" inputmode="decimal" maxlength="16" placeholder="Ex.: 45.000" autocomplete="off" enterkeyhint="next" required aria-describedby="op-fatUltimo-erro"></div>
          <p id="op-fatUltimo-erro" class="erro"></p>
        </div>
        <!-- "Penúltimo mês" (op-fatPenultimo) e "Antepenúltimo mês" (op-fatAntepenultimo): idênticos ao bloco acima -->
      </fieldset>
      <div class="campo-bloco">
        <label class="campo-rotulo escuro" for="op-pessoas">Quantas pessoas trabalham hoje na operação (contando os donos para a operação funcionar)?</label>
        <input id="op-pessoas" class="campo" type="text" inputmode="numeric" maxlength="4" placeholder="Ex.: 6" autocomplete="off" enterkeyhint="next" required aria-describedby="op-pessoas-erro">
        <p id="op-pessoas-erro" class="erro"></p>
      </div>
      <div class="campo-bloco">
        <label class="campo-rotulo escuro" for="op-marketing">Qual o investimento mensal em marketing?</label>
        <div class="moeda"><span aria-hidden="true">R$</span><input id="op-marketing" class="campo" type="text" inputmode="decimal" maxlength="16" placeholder="Ex.: 1.500" autocomplete="off" enterkeyhint="go" required aria-describedby="op-marketing-erro"></div>
        <p id="op-marketing-erro" class="erro"></p>
      </div>
    </div>
    <div class="barra-nav">
      <button type="button" id="btn-dados-voltar" class="btn secundario">← Voltar</button>
      <button type="submit" class="btn primario">Continuar →</button>
    </div>
  </form>
</section>
```

No Resultado, entre `#r-regua` e `#r-complementos`, entra `<div id="r-operacao" class="operacao" hidden></div>`.

### 4.4 `public/app.js`

- **Imports novos:** `CAMPOS_OPERACAO`, `pedeComplemento`, `pendencia`, `lerReais`, `formatarValor`, `errosOperacao`, `operacaoCompleta`, `resumoOperacao`.
- **Reabertura:** a linha `if (estado.tela === 'pergunta') estado.tela = 'inicio'` vira `if (estado.tela !== 'resultado') estado.tela = 'inicio'`.
- **Mapas de telas:**
  - `telas` ganha `dados: $('tela-dados')` e `transicao: $('tela-transicao')`.
  - `renders` ganha `dados: renderDados` e `transicao: renderTransicao`.
  - `focos` ganha `dados: 'titulo-dados'` e `transicao: 'titulo-transicao'`.
- **`submit` de `#form-inicio`:** `estado = { ...estadoInicial(), restaurante: estado.restaurante, operacao: estado.operacao }; mostrar('dados')`.
- **`#btn-continuar`:** `mostrar(operacaoCompleta(estado.operacao) ? 'pergunta' : 'dados')`.
- **`#btn-refazer`:** igual ao de hoje, mas mantendo também `operacao: estado.operacao`.
- **`renderDados()`:** para cada campo de `CAMPOS_OPERACAO`, faz `$('op-'+id).value = estado.operacao[id] ?? ''` e `marcarErro(input, '')`.
- **Eventos dos campos de Dados:**
  - `input`: `estado.operacao[id] = value`, ou `delete` se o valor for `''`; depois `salvar()` e `marcarErro(input, '')`.
  - `change`, só nos campos de reais: se `lerReais(value)` não for `null`, troca `value` e `estado.operacao[id]` por `formatarValor(n)` e chama `salvar()`.
  - `keydown` Enter num campo que não é o último: `preventDefault()` e foco no próximo campo. Assim o "Retorno" do iOS não envia o formulário pela metade. No último campo (marketing, `enterkeyhint="go"`), o Enter envia o formulário.
- **`submit` de `#form-dados`:** calcula `const erros = errosOperacao(estado.operacao)` e chama `marcarErro` em todos os campos (com mensagem nos que têm erro, vazia nos outros). Se houver erro, põe o foco no primeiro campo com erro e para. Se não houver, `mostrar('transicao')`.
- **`#btn-dados-voltar`:** `mostrar('inicio')`.
- **`renderResultado`:** monta `#r-operacao` com `h2.sec-titulo` "Dados da operação" e um `<dl>` em que cada `dt` é um `<strong>` com o `rotulo` e cada `dd` traz o `valor` (via `textContent`). Fica `hidden` quando `resumoOperacao` devolve `[]`, que é o caso de um resultado antigo.
- **`#btn-compartilhar`:** passa também `operacao: estado.operacao` para `textoCompartilhar`.

### 4.5 `public/styles.css`

Regras novas:

```css
.grupo-campos { min-width: 0; margin: 0; padding: 0; border: 0; }
.campo-bloco + .campo-bloco, .grupo-campos + .campo-bloco { margin-top: 16px; }
.sub-rotulo { display: block; margin-bottom: 4px; font-size: .9375rem; font-weight: 600; color: var(--tinta-2); }
.moeda { position: relative; }
.moeda > span { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); font-weight: 600; color: var(--tinta-2); pointer-events: none; }
.moeda > .campo { padding-left: 48px; }
```

Seletores estendidos, que deixam o bloco com o mesmo visual do bloco de complementos aprovado: `.complementos dt strong` vira `.complementos dt strong, .operacao dt strong`, e `.complementos dd` vira `.complementos dd, .operacao dd`.

## 5. Ajuste 3 — Transição (entre Dados e a pergunta 1/15)

### 5.1 `public/index.html` — nova seção logo depois de `#tela-dados`

```html
<!-- Transição -->
<section id="tela-transicao" class="tela" aria-labelledby="titulo-transicao" hidden>
  <h1 id="titulo-transicao" tabindex="-1">Vamos iniciar o diagnóstico através do Método LVO</h1>
  <figure class="cartao-triangulo">
    <div id="t-triangulo"></div>
    <figcaption>0 fica na ponta (junto da letra) · 10 fica no centro (Equilíbrio Ideal)</figcaption>
  </figure>
  <p class="lead">Vamos buscar o equilíbrio entre Lucro, Vendas e Operacional. Este é o equilíbrio ideal: os três pilares no centro. No final, você compara o seu resultado real com ele.</p>
  <div class="barra-nav">
    <button type="button" id="btn-transicao-voltar" class="btn secundario">← Voltar</button>
    <button type="button" id="btn-iniciar-perguntas" class="btn primario">Iniciar →</button>
  </div>
</section>
```

- O botão diz "Iniciar →" (e não "Iniciar perguntas →") para caber em uma linha nos 158 px de cada botão em 360 px. O título acima já diz o que vai começar.

### 5.2 `public/app.js`

- **`svgTriangulo(l, notas, idBase = 'svg')`:** os ids do `<title>` e do `<desc>` passam a ser `${idBase}-titulo` e `${idBase}-desc`, e o `aria-labelledby` acompanha. Sem isso haveria ids duplicados, porque o SVG do Resultado continua no DOM. A chamada do Resultado não muda, porque usa o valor padrão.
- **`renderTransicao()`:**
  ```js
  const ideal = { L: 10, V: 10, O: 10 };
  $('t-triangulo').innerHTML = svgTriangulo(layoutTriangulo(ideal), ideal, 'svg-ideal');
  ```
  Desenha o mesmo SVG do Resultado no caso 10/10/10: os 3 pontos no centro, halo r 24 pulsando (parado com `prefers-reduced-motion`), os 3 rótulos "10" e o texto "10 / Equilíbrio / Ideal".
- **Botões:** `#btn-transicao-voltar` chama `mostrar('dados')` e `#btn-iniciar-perguntas` chama `mostrar('pergunta')`.
- **`#btn-voltar` da pergunta:** com `indice === 0`, passa a chamar `mostrar('transicao')`.

### 5.3 CSS

Nenhuma regra nova. A tela reaproveita `.tela`, `h1`, `.cartao-triangulo` (inclusive o `max-width: 440px` a partir de 640 px), `.lead`, `.barra-nav` (sticky) e `.btn`.

Estimativa de altura em 360×740: h1 com ~83 px, cartão com ~362, texto com ~120, barra com 76 e espaços com ~64, total de ~705 px. A barra é sticky, então os botões ficam sempre visíveis.

## 6. Resumo de arquivos e funções

| Arquivo | O que muda |
|---|---|
| `public/lvo.js` | **Novos:** `rotuloComplemento` em `PERGUNTAS`, `pedeComplemento`, `pendencia`, `CAMPOS_OPERACAO`, `lerReais`, `formatarValor`, `lerPessoas`, `errosOperacao`, `operacaoCompleta`, `resumoOperacao`. **Alterados:** `TELAS` (5 telas), `podeAvancar`, `resumoComplementos` (inclui parcial; `seSim` → `rotuloComplemento`), `textoCompartilhar` (parâmetro `operacao`), `estadoInicial` (ganha `operacao`), `normalizarEstado` (aceita `operacao` e as novas telas). |
| `public/app.js` | **Novos:** `marcarErro`, `renderDados`, `renderTransicao` e os listeners de `#form-dados`, `#btn-dados-voltar`, `#btn-transicao-voltar` e `#btn-iniciar-perguntas`. **Alterados:** imports, linha de reabertura, mapas `telas`/`renders`/`focos`, submit de `#form-inicio`, `#btn-continuar`, `renderPergunta`, `atualizarPergunta`, listeners de `#p-opcoes` e `#p-complemento`, `#btn-voltar`, submit de `#form-pergunta`, `svgTriangulo` (parâmetro `idBase`), `renderResultado`, `#btn-compartilhar` e `#btn-refazer`. |
| `public/index.html` | Mudanças no `#p-extra` (placeholder, `required`, `aria-describedby`, `<p>` de erro), novas `#tela-dados` e `#tela-transicao`, novo `#r-operacao`. |
| `public/styles.css` | 9 regras novas (§3.4 e §4.5) e 2 seletores estendidos. Nada removido nem alterado. |
| `test/lvo.test.js` | Ver §7. |
| `scripts/build.js`, `package.json`, `vercel.json` | Sem mudança. |

## 7. Testes (`test/lvo.test.js`)

Adicionar ao import: `CAMPOS_OPERACAO`, `pedeComplemento`, `pendencia`, `lerReais`, `formatarValor`, `lerPessoas`, `errosOperacao`, `operacaoCompleta`, `resumoOperacao`.

### 7.1 Testes existentes a atualizar

Eles fixam contratos que mudaram de propósito:

1. **`estadoInicial`:** o `deepEqual` passa a incluir `operacao: {}`.
2. **`podeAvancar`:** reescrito conforme o teste 3 abaixo. Hoje ele espera `true` para "Sim" sem complemento.
3. **`resumoComplementos`:**
   - `L1:'parcial'` com texto **passa a entrar** no resumo.
   - `V3:'nao'` com texto e `O2:'sim'` com `'   '` continuam fora.
   - A asserção de `seSim` vira `rotuloComplemento === 'Qual é a % atual?'`.
4. **`normalizarEstado: estado válido passa sem alteração`:** o fixture ganha `operacao: { fatUltimo: '52.000', pessoas: '6' }` e o teste é repetido com `tela: 'dados'` e com `tela: 'transicao'`.
5. Os testes de pontuação (`pontos`, `calcularNotas`, `completo`) e de geometria **ficam sem alteração**. Eles garantem Sim +2, Mais ou menos +1, Não 0 e o triângulo.

### 7.2 Testes novos

1. **`rotuloComplemento`:**
   - Nas 15 perguntas, é igual a `seSim.slice('Se Sim: '.length)`, não começa com "Se Sim" e aparece literalmente na fonte.
   - `PERGUNTAS[0].rotuloComplemento === 'Qual é a % ou valor?'`.
2. **`pedeComplemento`:** `sim` e `parcial` dão `true`; `nao`, `undefined` e `'talvez'` dão `false`.
3. **`pendencia` / `podeAvancar`** (com `indice: 0` e a pergunta L1):

   | Situação | `pendencia` | `podeAvancar` |
   |---|---|---|
   | Sem resposta | `'resposta'` | `false` |
   | `sim` com complemento ausente, `''` ou `'   '` | `'complemento'` | `false` |
   | `parcial` com `''` | `'complemento'` | `false` |
   | `sim` ou `parcial` com `' 12% '` | `null` | `true` |
   | `nao` sem complemento | `null` | `true` |
   | `nao` com texto antigo guardado | `null` | `true` |

   Também confere que a pendência é da pergunta do `indice` atual: com `indice: 3`, só `L4` importa.
4. **Resumo e compartilhamento com "Mais ou menos":**
   - Com `respostasLVO()` (L3 = parcial) e complementos `{ L3: 'há 2 meses', L4: 'x' }` (L4 = não), o texto contém `• Ficha Técnica e Precificação: há 2 meses` e não contém nenhuma linha de L4.
   - `calcularNotas(respostasLVO())` continua `{ L:7, V:8, O:3 }`.
5. **`lerReais`:**
   - `'52000'→52000`, `'52.000'→52000`, `'52.000,50'→52000.5`, `'1234,5'→1234.5`, `'52000.50'→52000.5`, `'R$ 1.500'→1500`, `' 0 '→0`.
   - `''`, `'   '`, `'abc'`, `'-5'`, `'1,2,3'`, `'52.00.0'` e `'1,234'` dão `null`.
6. **`formatarValor`:**
   - `52000→'52.000'`, `1234.5→'1.234,50'`, `0→'0'`, `1000000→'1.000.000'`.
   - Ida e volta: `lerReais(formatarValor(n)) === n` para `[0, 999.99, 1500, 48500.5, 1000000]`.
7. **`lerPessoas`:** `'6'→6` e `' 12 '→12`; `'0'`, `'2,5'`, `'-1'`, `'abc'`, `''` e `'12345'` dão `null`.
8. **`errosOperacao` / `operacaoCompleta`:**
   - Com `{}`, há 5 erros, todos "Preencha este campo para continuar.", na ordem de `CAMPOS_OPERACAO`.
   - Com um conjunto válido, devolve `{}` e `operacaoCompleta` dá `true`.
   - `marketing: '0'` é válido.
   - `pessoas: '0'` dá "Digite um número inteiro, a partir de 1.".
   - `fatUltimo: 'abc'` dá "Digite só o valor, ex.: 45.000,00".
   - Um campo só com espaços conta como vazio.
9. **`resumoOperacao`:**
   - Com dados válidos, devolve os 5 itens na ordem, com valores exatos (`'R$ 52.000'`, `'R$ 48.500,50'`, `'6'`, `'R$ 0'`…).
   - Omite campos vazios ou inválidos.
   - Com `{}`, devolve `[]`.
10. **`textoCompartilhar` com `operacao`:**
    - As linhas batem exatamente com o exemplo do §4.2.
    - Índice de `Dados da operação:` > índice de `Seu Operacional: …` e < índice de `Respostas complementares:`.
    - Sem `operacao`, ou com `{}` (chamada antiga), o bloco não aparece e a saída é idêntica à de hoje.
11. **`normalizarEstado` com estado da v1:**
    - Um objeto exatamente no formato publicado, `{ v:1, tela:'pergunta', restaurante:'Cantina', indice:7, respostas:{…}, complementos:{ L3:'há 2 meses' } }` sem `operacao`, passado por `JSON.parse(JSON.stringify())`, carrega sem lançar erro e fica igual ao original mais `operacao: {}`.
    - Um v1 com `tela:'resultado'` e 15 respostas continua em `'resultado'`, mesmo sem `operacao` e com parcial sem complemento.
12. **`normalizarEstado` com `operacao`:**
    - Descarta ids desconhecidos, valores que não são string e strings vazias.
    - Corta em 16 caracteres.
    - `operacao: 'texto'` ou `null` vira `{}`.
    - `tela: 'dados'` e `tela: 'transicao'` são preservadas.

O comando de teste é `npm test` e tudo deve passar.

## 8. Checklist visual

Viewports: **390×844**, **360×740** e **1280×800**.

Antes de implementar, capture Início, Pergunta (com "Não" marcado) e Resultado (fixture A) nas 3 larguras, para comparar depois.

**Fixture A**, estado v1 que simula um usuário antigo: gravar em `localStorage['lvo:v1']` e recarregar.

```json
{"v":1,"tela":"resultado","restaurante":"Cantina da Nona","indice":14,"respostas":{"L1":"sim","L2":"sim","L3":"parcial","L4":"nao","L5":"sim","V1":"nao","V2":"sim","V3":"sim","V4":"sim","V5":"sim","O1":"nao","O2":"parcial","O3":"nao","O4":"sim","O5":"nao"},"complementos":{"L2":"32%","L3":"há 2 meses","O4":"semanal"}}
```

**Fixture B**, igual à A mas com `"operacao":{"fatUltimo":"52.000","fatPenultimo":"48.500,50","fatAntepenultimo":"50.000","pessoas":"6","marketing":"1.500"}`.

**Regressão do visual aprovado**
- [ ] Início, Pergunta com "Não" e Resultado da fixture A ficam idênticos às capturas de antes. A única diferença esperada é o item L3 (parcial) no resumo de complementos.
- [ ] `document.querySelectorAll('[id]')` não tem ids repetidos (verificar com a Transição já visitada e o Resultado aberto).

**Ajuste 1 — complemento**
- [ ] "Sim" e "Mais ou menos / Estimo" mostram o campo; "Não" esconde. O rótulo aparece sem "Se Sim: " (por exemplo, "Qual é a % ou valor?") e o placeholder é "Digite sua resposta".
- [ ] Avançar fica desabilitado sem opção marcada, como hoje. Com Sim ou Mais ou menos e o campo vazio ou só com espaços, Avançar e Enter não avançam, aparece "Preencha este campo para avançar." em vermelho abaixo do campo, a borda fica vermelha e o foco vai ao campo.
- [ ] Ao digitar, o aviso some. Ao trocar para "Não", o aviso e o campo somem e a pessoa avança normalmente.
- [ ] Trocar de Sim para Mais ou menos mantém o texto digitado.
- [ ] Na V5, a pergunta mais longa, em 360×740 com o aviso visível: o aviso não fica escondido atrás da barra sticky, nem com o teclado aberto (Android Chrome e iOS Safari).
- [ ] No Resultado e no WhatsApp entram os complementos de Sim e de Mais ou menos, e as notas não mudam.

**Ajuste 2 — Dados da operação**
- [ ] Início → Iniciar abre Dados, sem barra de progresso. "R$" aparece dentro dos 3 campos de faturamento e no de marketing. Os textos das perguntas estão exatos.
- [ ] Teclado no celular: os campos de valor abrem o teclado decimal e o de pessoas abre o numérico. Não há zoom ao focar (fonte de 16 px).
- [ ] Enter ou "próximo" passa de campo em campo; no último, envia.
- [ ] Continuar com campos vazios mostra o aviso em cada um e põe o foco no primeiro.
- [ ] Os avisos de valor inválido aparecem com "abc" (valor) e com "0" (pessoas).
- [ ] Marketing "0" é aceito.
- [ ] Ao sair do campo, "52000" vira "52.000" e "1234,5" vira "1.234,50". Com 16 caracteres, o texto não estoura em 360 px.
- [ ] Voltar leva ao Início sem perder o que foi digitado. Recarregar a página mantém os campos preenchidos.
- [ ] Na fixture B, o Resultado mostra o bloco "Dados da operação" entre a Régua e os complementos, com o mesmo estilo dos complementos. Na fixture A o bloco não aparece.
- [ ] O texto do WhatsApp traz o bloco "Dados da operação:" depois das notas.
- [ ] Refazer: depois de confirmar e iniciar de novo, os dados da operação voltam preenchidos e editáveis.

**Ajuste 3 — Transição**
- [ ] Dados → Continuar abre a Transição, que mostra o título "Vamos iniciar o diagnóstico através do Método LVO", o triângulo 10/10/10 com o halo pulsando (parado com reduced-motion), os 3 rótulos "10" sem sobreposição, "10 / Equilíbrio / Ideal" legível e a legenda.
- [ ] Em 360×740 e 390×844 a tela não tem rolagem horizontal e a barra com "← Voltar" e "Iniciar →" fica visível, com cada botão em uma linha. No desktop, o cartão tem no máximo 440 px, fica centralizado e a coluna tem no máximo 600 px.
- [ ] "Iniciar →" abre a pergunta 1 com a barra em "1/15" e todos os segmentos pendentes, exceto o atual.
- [ ] Voltar na pergunta 1 leva à Transição, Voltar na Transição leva a Dados, e Voltar em Dados leva ao Início.

**Retomada**
- [ ] Recarregar em Dados, na Transição ou numa Pergunta reabre no Início. "Continuar (pergunta N/15)" aparece se houver respostas e leva direto à pergunta N quando os dados estão completos.
- [ ] Estado v1 no meio do questionário (fixture A com `"tela":"pergunta","indice":7`): Continuar leva a Dados vazios, depois Transição, depois a pergunta 8/15.
- [ ] Fixture A com `tela:'resultado'` abre o Resultado sem erro no console.
- [ ] Com o `localStorage` bloqueado, o fluxo completo funciona só em memória.

## 9. Ordem de implementação e verificação

1. `lvo.js` com os testes do §7, até `npm test` ficar verde.
2. `index.html` e `styles.css`.
3. `app.js`.
4. `npm run build` deve terminar com "build ok".
5. Servir com `npm start` e passar pelo checklist do §8 nas 3 larguras.
6. Deploy como no §12 do `PLANO.md`: preview, conferência, produção e smoke test.
