# PLANO — Checklist do Método LVO (Lucro, Vendas e Operacional)

Cliente: Giovani Prass. Autor do plano: arquiteto. Este documento não traz código de aplicação, só a especificação para implementar.

Fontes lidas:
- `/workspace/giovani-1912/msg_1040.txt`: as 15 perguntas, os pontos e a régua.
- Áudio 1: quer um "sitezinho" para responder as perguntas do LVO, "tons meio alaranjados", com resultado em "um triângulo bonitinho". Quanto mais perto da extremidade, pior; o centro é o equilíbrio perfeito.
- Áudio 2: nota ruim fica perto da letra, nota 10 fica perto do centro. "O equilíbrio de todo mundo no centro […] é o ideal."
- Rascunho (`.jfif`): fundo terracota em degradê (amostras `#743724` → `#AA664E` → `#C67351`), triângulo apontando para cima, **L no topo, V no canto inferior direito, O no canto inferior esquerdo**. Os pontos dos pilares têm cores próprias: laranja `#FEA934` perto do L, verde-lima `#8FFE33` perto do V e cinza `#C3C3C3` perto do O. No centro, os pontos aparecem agrupados (equilíbrio).

---

## 1. Escopo

**Dentro do escopo**
- Site estático de 3 telas: Início → Pergunta (×15) → Resultado.
- Pontuação por pilar de 0 a 10, régua de faixas, triângulo SVG com escala invertida.
- Campo complementar opcional, que só aparece quando a resposta é "Sim".
- Botão de compartilhar (Web Share API, com cópia do texto para o WhatsApp como alternativa) e botão de refazer.
- Estado salvo em `localStorage`.
- Testes `node:test` do módulo de lógica pura.
- Deploy estático na Vercel.

**Fora do escopo (Poteto Mode)**
- Backend, banco de dados, analytics, login.
- Link que reabre o resultado de outra pessoa (estado na URL).
- Imagem OG, PWA/offline, internacionalização.
- Animação dos marcadores. A única animação é o pulso do halo no caso 10/10/10.

---

## 2. Decisão técnica: HTML/CSS/JS puro com ES Modules, sem build

**Escolha:** 4 arquivos estáticos em `public/` (`index.html`, `styles.css`, `app.js`, `lvo.js`), carregados com `<script type="module">`. Zero dependências.

Por quê:
1. **O mesmo arquivo roda no navegador e no Node.** `lvo.js` é um ES Module puro, sem DOM. O navegador importa `./lvo.js` e o `node --test` importa `../public/lvo.js`. Com `"type": "module"` no `package.json` da raiz, o Node trata `.js` como ESM. Os testes não precisam de bundler, transpiler nem jsdom.
2. **O Vite não traz ganho aqui.** HMR, bundling e tree-shaking não fazem diferença com 4 arquivos e cerca de 400 linhas de JS. Ele traria `node_modules`, config, uma pasta `dist/` e um passo de build na Vercel, ou seja, mais coisas que podem quebrar.
3. **Deploy trivial.** A Vercel serve `public/` como está. Sem build, o que se testa localmente é exatamente o que vai ao ar.
4. **Compatibilidade.** ES Modules funcionam em todos os navegadores móveis atuais (iOS Safari 11+, Chrome Android 61+). Não é preciso transpilar.

Servidor local: módulos não carregam via `file://`, então use `npm start`, que roda `python3 -m http.server 4173 -d public`. O Python já existe no Linux e no macOS e não precisa de dependência npm. `vercel dev` também funciona.

---

## 3. Estrutura de arquivos

```
checklist-lvo/
├── PLANO.md                 ← este arquivo
├── package.json             ← "type": "module" + scripts test/start; sem dependências
├── vercel.json              ← mínimo: framework null + outputDirectory "public"
├── .gitignore               ← .vercel/  node_modules/
├── docs/
│   └── fonte-msg_1040.txt   ← cópia byte a byte de /workspace/giovani-1912/msg_1040.txt (usada no teste de fidelidade; não é publicada)
├── public/                  ← ÚNICA pasta publicada
│   ├── index.html           ← esqueleto das 3 telas (<section hidden>), metas, favicon SVG inline (data URI)
│   ├── styles.css           ← mobile-first, variáveis CSS, 2 breakpoints
│   ├── app.js               ← DOM: estado, render das telas, eventos, SVG, compartilhar, localStorage
│   └── lvo.js               ← módulo PURO: dados, pontuação, faixas, progresso, geometria, texto de compartilhar, normalização do estado
└── test/
    └── lvo.test.js          ← node:test + node:assert/strict
```

Tamanho estimado: `lvo.js` com ~220 linhas (metade é dado), `app.js` com ~250, `styles.css` com ~300 e `index.html` com ~120.

### package.json (conteúdo exato)
```json
{
  "name": "checklist-lvo",
  "private": true,
  "type": "module",
  "scripts": {
    "test": "node --test",
    "start": "python3 -m http.server 4173 -d public"
  }
}
```
O `node --test` sem argumentos descobre `test/**/*.js`. Node disponível na máquina: v24.

### vercel.json (conteúdo exato)
```json
{
  "$schema": "https://openapi.vercel.sh/vercel.json",
  "framework": null,
  "outputDirectory": "public"
}
```
`framework: null` corresponde ao preset "Other". Como o `package.json` não tem script `build`, não há o que buildar, e a Vercel serve `public/`. As pastas `test/` e `docs/` não são publicadas.

---

## 4. Conteúdo (texto EXATO da fonte)

Regra: todos os textos abaixo devem ser copiados literalmente, com acentos, parênteses, barras e pontuação. Validei por script que cada string `"{titulo}: {texto}"` e cada `"Se Sim: …"` aparecem byte a byte em `msg_1040.txt`. O teste de fidelidade (§11) repete essa checagem contra `docs/fonte-msg_1040.txt`.

### 4.1 Pilares

| id | nome | subtítulo | rótulo da nota | objetivo (exato) |
|---|---|---|---|---|
| L | Lucro | Financeiro & Margem | Seu Lucro | Objetivo: medir se o dono tem controle real do dinheiro que sobra ou se opera no "achismo". |
| V | Vendas | Comercial & Marketing | Suas Vendas | Objetivo: medir se o restaurante atrai clientes de forma previsível e faz o cliente gastar mais. |
| O | Operacional | Processos & Equipe | Seu Operacional | Objetivo: medir se o restaurante funciona com padrão e qualidade mesmo sem o dono estar em cima. |

### 4.2 Perguntas

Cada pergunta tem 3 campos de texto: `titulo`, que é o trecho antes do primeiro `": "`; `texto`, que é o trecho depois dele; e `seSim`, que inclui o prefixo `Se Sim:`. A tela mostra o título como kicker e o texto como pergunta principal. O rótulo do campo condicional é exatamente o `seSim`.

| id | titulo | texto | seSim |
|---|---|---|---|
| L1 | Lucro Líquido Real | Você sabe com certeza absoluta qual é o seu lucro líquido atual (o que sobra limpo após pagar todas as contas, impostos e retiradas)? | Se Sim: Qual é a % ou valor? |
| L2 | CMV (Custo de Mercadoria Vendida) | Você sabe com certeza absoluta qual é o seu CMV atual? | Se Sim: Qual é a % atual? |
| L3 | Ficha Técnica e Precificação | Todos os pratos e bebidas do seu cardápio possuem ficha técnica atualizada com a margem de lucro real definida? | Se Sim: Quando foi a última vez que você atualizou os preços dos insumos? |
| L4 | DRE e Fluxo de Caixa (Separação PF/PJ) | Você fecha o seu DRE (Demonstrativo de Resultado) todo mês e mantém as contas pessoais 100% separadas das contas do restaurante? | Se Sim: Você analisa o fechamento até qual dia do mês seguinte? |
| L5 | Ponto de Equilíbrio e Despesas Fixas | Você sabe exatamente quanto o restaurante precisa faturar no mês apenas para pagar as contas (ponto de equilíbrio) e qual o peso da folha de pagamento + custos fixos? | Se Sim: Qual é o valor do seu ponto de equilíbrio? |
| V1 | Ticket Médio | Você sabe exatamente qual é o seu ticket médio atual (por mesa/cliente no salão e no delivery)? | Se Sim: Qual é o valor? |
| V2 | Novos Clientes vs. Recorrentes | Você sabe quantos clientes novos entram por mês e quantos são clientes recorrentes (que voltam)? | Se Sim: Qual a proporção ou número aproximado? |
| V3 | Engenharia de Cardápio (Curva ABC) | Você sabe quais são os 5 pratos mais vendidos (maior volume) e quais são os 5 que deixam mais dinheiro no caixa (maior margem)? | Se Sim: Quais são os seus carros-chefe? |
| V4 | Venda Sugestiva / Upsell | Sua equipe de atendimento é treinada e estimulada a oferecer adicionais, bebidas, entradas ou sobremesas para aumentar o pedido? | Se Sim: Você mede quem vende mais? |
| V5 | Previsibilidade de Aquisição (Canais e Marketing) | Você tem ações contínuas e previsíveis para atrair clientes (Instagram, tráfego pago, Google Meu Negócio, base de WhatsApp) e sabe de onde vem a maioria dos seus pedidos? | Se Sim: Qual canal mais traz clientes hoje? |
| O1 | Produtividade / Faturamento por Pessoa | Você sabe qual é o faturamento por pessoa (colaborador) na sua operação? | Se Sim: Qual é o valor médio atual? |
| O2 | Processos e POPs | Você tem checklists diários (abertura/fechamento), listas de produção e manuais de POP (Procedimento Operacional Padrão) bem definidos e em uso pela equipe? | Se Sim: A equipe segue esses checklists todos os dias sem precisar de cobrança? |
| O3 | Rituais de Engajamento e Treinamento | Você tem alinhamentos semanais, rituais de engajamento (ex: briefing pré-turno) e treinamentos constantes para o time? | Se Sim: Com que frequência acontecem? |
| O4 | Controle de Estoque e Desperdício | Você faz inventário (contagem de estoque) periódico e controla as perdas e desperdícios da cozinha? | Se Sim: Qual a frequência da contagem (semanal, quinzenal, mensal)? |
| O5 | Padrão de Tempo e Experiência (SLA) | Você monitora e tem metas claras para o tempo de saída dos pratos da cozinha/bar e para o índice de reclamações/avaliações dos clientes (Google, iFood, etc.)? | Se Sim: Qual o seu tempo médio de espera hoje? |

### 4.3 Opções de resposta (iguais nas 15 perguntas)

| valor | rótulo exibido | pontos |
|---|---|---|
| `sim` | Sim | 2 |
| `parcial` | Mais ou menos / Estimo | 1 |
| `nao` | Não | 0 |

Os pontos não aparecem nos botões, para não induzir a resposta. A tela inicial explica a regra em uma linha.

### 4.4 Régua (por pilar; texto exato)

| id | rótulo | faixa | texto |
|---|---|---|---|
| critico | Crítico | 0 a 4 | Operando no escuro, alto risco de prejuízo invisível. |
| alerta | Alerta | 5 a 7 | Tem alguma noção, mas ainda deixa muito dinheiro na mesa por falta de padrão. |
| saudavel | Saudável | 8 a 10 | Gestão previsível e pronta para escalar. |

---

## 5. Módulo puro `public/lvo.js` (contrato)

Regras do módulo: sem DOM, sem `window`, sem `localStorage` e sem APIs exclusivas do Node. Todas as exportações são nomeadas.

| Export | Assinatura / forma | Contrato |
|---|---|---|
| `PILARES` | `[{ id, nome, subtitulo, rotuloNota, objetivo, cor }]` | Ordem L, V, O. `cor` segue §8.1. |
| `PERGUNTAS` | `[{ id, pilar, titulo, texto, seSim }]` × 15 | Ordem L1…L5, V1…V5, O1…O5. |
| `OPCOES` | `[{ valor, rotulo, pontos }]` | Ordem sim, parcial, nao. |
| `FAIXAS` | `[{ id, rotulo, min, max, texto }]` | Ver §4.4. |
| `pontos(valor)` | `'sim'\|'parcial'\|'nao' → 2\|1\|0` | Lança `TypeError` para valor desconhecido. |
| `calcularNotas(respostas)` | `{ [idPergunta]: valor } → { L, V, O }` | Soma por pilar (0–10). Pergunta sem resposta conta 0. |
| `completo(respostas)` | `→ boolean` | `true` só se as 15 estiverem respondidas com valor válido. |
| `faixaDaNota(nota)` | `0..10 → item de FAIXAS` | Lança `RangeError` se a nota não for inteiro de 0 a 10. |
| `progresso(indice, respostas)` | `→ { numero, total, pilar, posicaoNoPilar, totalNoPilar, segmentos }` | `numero = indice+1`, `total = 15`, `totalNoPilar = 5`. `segmentos` tem 15 itens `{ id, pilar, estado }`, com `estado ∈ 'atual' \| 'respondida' \| 'pendente'` (`atual` tem precedência). |
| `podeAvancar(estado)` | `→ boolean` | `true` se a pergunta do índice atual tiver resposta. |
| `resumoComplementos(respostas, complementos)` | `→ [{ pilar, nome, itens: [{ id, titulo, seSim, resposta }] }]` | Só inclui itens com resposta `sim` e texto não vazio após `trim()`. Agrupa na ordem L, V, O e mantém a ordem das perguntas. Omite grupos vazios. |
| `textoCompartilhar({ restaurante, respostas, complementos, url })` | `→ string` | Formato do §10.1. |
| `estadoInicial()` | `→ { v:1, tela:'inicio', restaurante:'', indice:0, respostas:{}, complementos:{} }` | Retorna sempre um objeto novo. |
| `normalizarEstado(bruto)` | `unknown → estado válido` | Regras do §6. |
| `GEO` | objeto congelado de constantes | Ver §7.1. |
| `pontoNaMediana(vertice, centro, nota)` | `→ { x, y }` | `t = nota/10`; `P = V + t·(G − V)`. |
| `layoutTriangulo(notas)` | `{L,V,O} → Layout` | Tudo o que o SVG precisa, já calculado (§7.4). |

O `app.js` só desenha o que o `layoutTriangulo` devolve. Não há conta geométrica fora de `lvo.js`.

---

## 6. Estado e localStorage

```
estado = {
  v: 1,                                   // versão do formato
  tela: 'inicio' | 'pergunta' | 'resultado',
  restaurante: string,                    // opcional, máx. 60 chars
  indice: 0..14,                          // pergunta atual
  respostas:    { L1: 'sim', L2: 'nao', … },
  complementos: { L1: '12%', … }          // guardado mesmo se a resposta mudar; o resumo só usa quando a resposta é 'sim'
}
```

- **Chave:** `lvo:v1`. O estado é salvo (`JSON.stringify`) a cada mudança.
- **Leitura:** um único `try { JSON.parse(localStorage.getItem('lvo:v1')) } catch → null`, seguido de `normalizarEstado`. O `try` é necessário porque o Safari em modo privado e o armazenamento bloqueado lançam exceção. Se o salvamento falhar, o app continua funcionando só em memória.
- **Regras de `normalizarEstado`:**
  - Se não for objeto ou se `v !== 1`, retorna `estadoInicial()`.
  - `tela` fora das 3 válidas vira `'inicio'`.
  - `restaurante` que não é string vira `''`; acima de 60 caracteres é cortado com `slice(0, 60)`.
  - `indice` é arredondado e limitado a `[0, 14]`; um valor não numérico vira 0.
  - `respostas` mantém só ids conhecidos com valor ∈ {sim, parcial, nao}.
  - `complementos` mantém só ids conhecidos com valor string, cortado em 120 caracteres.
  - Se `tela === 'resultado'` mas `!completo(respostas)`, a tela vira `'pergunta'` e `indice` aponta para a 1ª pergunta sem resposta.
- **Ao abrir o site:**
  - Estado com `tela: 'resultado'` abre direto no Resultado.
  - Estado com `tela: 'pergunta'` abre no Início, com o botão extra "Continuar de onde parei (pergunta N/15)".
  - Sem estado, abre o Início limpo.
- **"Refazer diagnóstico":** pede `confirm('Apagar as respostas e começar de novo?')`. Se confirmado, chama `estadoInicial()`, mantém o nome do restaurante preenchido e volta ao Início.

---

## 7. Triângulo SVG (escala invertida)

### 7.1 Constantes (`GEO`)

| Constante | Valor | Observação |
|---|---|---|
| `viewBox` | `0 0 360 316` | Em 390 px o SVG renderiza com 358 px de largura (≈ 1 unidade = 1 px) |
| `lado` | `236` | Triângulo equilátero |
| `altura` | `lado·√3/2 = 204.3820` | |
| vértice **L** (topo) | `(180, 68)` | |
| vértice **V** (inf. direito) | `(298, 272.3820)` | `(180 + 118, 68 + altura)` |
| vértice **O** (inf. esquerdo) | `(62, 272.3820)` | `(180 − 118, 68 + altura)` |
| baricentro **G** | `(180, 204.2547)` | Média dos 3 vértices |
| `R` (G→vértice) | `lado/√3 = 136.2547` | |
| `r` (G→base) | `lado/(2√3) = 68.1273` | |
| versores `u` (G→vértice) | L `(0, −1)` · V `(0.8660, 0.5)` · O `(−0.8660, 0.5)` | Direção "para fora" de cada pilar |
| `raioMarcador` | 7 | |
| `raioRotulo` / `distRotulo` | 11 / 22 | Rótulo da nota = círculo em `P + 22·u` |
| `raioLetra` / `distLetra` | 13 / 50 | Selo da letra = círculo em `vértice + 50·u` |
| `raioHalo` / `raioHaloEquilibrio` | 18 / 24 | |
| `raioAnelCentro` / `raioPontoCentro` | 8 / 3.5 | Marcador "Equilíbrio Ideal" |

Fórmula central: **`t = nota/10`; `P = Vértice + t·(G − Vértice)`**. Nota 0 fica exatamente no vértice (junto da letra) e nota 10 exatamente no baricentro.

### 7.2 Elementos fixos (coordenadas exatas)

| Elemento | Posição | Estilo |
|---|---|---|
| Triângulo externo | `points="180,68 298,272.38 62,272.38"` | fill `#FBE9DC` opacidade .06; stroke `#FBE9DC` 2; `stroke-linejoin: round` |
| Guias (3) | do vértice até G: `L→(180,204.25)`, `V→…`, `O→…` | stroke `#FBE9DC` opacidade .35; 1 px; `stroke-dasharray: 3 5` |
| Selo **L** | círculo `(180, 18)` r 13 | fill = cor do pilar; letra 15 px peso 800 `#2B1208`, baseline `y = cy + 5.25` |
| Selo **V** | círculo `(341.30, 297.38)` r 13 | idem |
| Selo **O** | círculo `(18.70, 297.38)` r 13 | idem |
| Marca "0" do L | texto centrado em `(198, 71)`, à direita do ápice, fora do triângulo | 10 px `#E9C3AE`, baseline `y = 74.5` |
| Marca "0" do V | `(288, 289.70)`, logo abaixo da base, perto do vértice | 10 px, baseline `293.2` |
| Marca "0" do O | `(72, 289.70)` | 10 px, baseline `293.2` |
| Marca "10" (centro) | centro `(180, 237.25)` | 10 px peso 700 `#FBE9DC`, baseline `240.75` |
| "Equilíbrio" | centro `(180, 249.25)` | 11 px peso 600 `#FBE9DC`, baseline `253.1` |
| "Ideal" | centro `(180, 260.25)` | 11 px peso 600, baseline `264.1` (6.6 u acima da base em y 272.38) |
| Anel do centro | círculo `(180, 204.25)` r 8, sem fill, stroke `#FBE9DC` 1.5 | |
| Ponto do centro | círculo `(180, 204.25)` r 3.5, fill `#FBE9DC` | |
| Halo | círculo em G, r 18, fill `#FFD9A8` opacidade .16 | No caso 10/10/10: r 24, opacidade .45, stroke `#FFD9A8` 2, pulso só de opacidade |

**Legibilidade dos textos sobre o triângulo interno:** todos os textos do SVG ("0", "10", "Equilíbrio", "Ideal") usam `paint-order: stroke; stroke: #4A1E13; stroke-width: 3px; stroke-linejoin: round`. Assim o contraste fica garantido mesmo quando o polígono laranja passa por baixo (caso todas as notas 0).

**Por que o texto do centro fica abaixo de G:** os elementos de cada pilar só existem sobre o próprio raio G→vértice, ou seja, nas direções 90°, 330° e 210°. A direção 270° (para baixo, rumo ao meio da base) não é percorrida por nenhum marcador nem rótulo, então é a única faixa livre para o texto.

### 7.3 Elementos dinâmicos e regra dos rótulos

- **Marcador do pilar:** círculo r 7 em `P`, com fill = cor do pilar e stroke `#2B1208` 2.
- **Rótulo da nota:** círculo r 11 em `P + 22·u` (sempre **para fora**, na direção da própria letra), com fill `#2B1208` e stroke = cor do pilar 1.5. O número fica centrado, 11 px, peso 700, na cor do pilar, com baseline `cy + 3.85`.
  - Por que para fora: tudo de um pilar (marcador e rótulo) fica sobre o próprio raio a partir de G. Dois raios fazem 120° entre si, então rótulos de pilares diferentes nunca se encontram, nem quando os 3 pontos convergem ao centro.
- **Triângulo interno:** `polygon` com os pontos `P_L P_V P_O`, fill `#F28C28` opacidade .35, stroke `#FEA934` 2, `stroke-linejoin: round`.
- **Ordem de desenho (z):** externo → guias → halo → interno → textos fixos ("0", "10", "Equilíbrio Ideal") → marcadores → anel/ponto do centro → rótulos → selos das letras.
  - O anel do centro fica acima dos marcadores. Assim, quando um pilar tira 10, o marcador aparece como uma "rosquinha" colorida em volta do ponto central, e o marcador "Equilíbrio Ideal" continua visível no 10/10/10.

Tabela de posições, `marcador P / rótulo` (arredondadas a 2 casas; servem de referência para o teste):

| nota | L | V | O |
|---|---|---|---|
| 0 | (180.00, 68.00) / (180.00, 46.00) | (298.00, 272.38) / (317.05, 283.38) | (62.00, 272.38) / (42.95, 283.38) |
| 1 | (180.00, 81.63) / (180.00, 59.63) | (286.20, 265.57) / (305.25, 276.57) | (73.80, 265.57) / (54.75, 276.57) |
| 2 | (180.00, 95.25) / (180.00, 73.25) | (274.40, 258.76) / (293.45, 269.76) | (85.60, 258.76) / (66.55, 269.76) |
| 3 | (180.00, 108.88) / (180.00, 86.88) | (262.60, 251.94) / (281.65, 262.94) | (97.40, 251.94) / (78.35, 262.94) |
| 4 | (180.00, 122.50) / (180.00, 100.50) | (250.80, 245.13) / (269.85, 256.13) | (109.20, 245.13) / (90.15, 256.13) |
| 5 | (180.00, 136.13) / (180.00, 114.13) | (239.00, 238.32) / (258.05, 249.32) | (121.00, 238.32) / (101.95, 249.32) |
| 6 | (180.00, 149.75) / (180.00, 127.75) | (227.20, 231.51) / (246.25, 242.51) | (132.80, 231.51) / (113.75, 242.51) |
| 7 | (180.00, 163.38) / (180.00, 141.38) | (215.40, 224.69) / (234.45, 235.69) | (144.60, 224.69) / (125.55, 235.69) |
| 8 | (180.00, 177.00) / (180.00, 155.00) | (203.60, 217.88) / (222.65, 228.88) | (156.40, 217.88) / (137.35, 228.88) |
| 9 | (180.00, 190.63) / (180.00, 168.63) | (191.80, 211.07) / (210.85, 222.07) | (168.20, 211.07) / (149.15, 222.07) |
| 10 | (180.00, 204.25) / (180.00, 182.25) | (180.00, 204.25) / (199.05, 215.25) | (180.00, 204.25) / (160.95, 215.25) |

**Folgas mínimas verificadas** nas 11³ = 1331 combinações de notas inteiras. A largura de texto foi aproximada, de forma conservadora, por `0.6 · fonte · nº de caracteres`:

| Par | Folga mínima (unid. ≈ px) | Pior caso |
|---|---|---|
| rótulo × rótulo de outro pilar | 16.1 | 10/10/10 |
| rótulo × marcador de outro pilar | 4.0 | L=10, V=10 |
| rótulo × próprio marcador | 4.0 | constante (22 − 11 − 7) |
| rótulo × selo de letra | 4.0 | nota 0 |
| rótulo × marcas "0" | 4.0 | L=2 |
| rótulo × texto do centro | 6.7 | V=8 × "Equilíbrio" |
| rótulo × anel do centro | 3.0 | nota 10 |
| marcador × texto do centro | 11.7 | V=6 |
| texto do centro × base | 6.6 | — |
| selos × borda do viewBox | 5.0 | selo L |
| halo 10/10/10 (r 24) × "10" | 4.0 | — |

Isso foi conferido também com renderização no Chrome headless em 390 px (casos 0/0/0, 10/10/10, 6/8/3, 10/9/10, 0/10/5, 8/8/8, 2/7/9): nada sobreposto.

### 7.4 Forma de `layoutTriangulo(notas)`

```
{
  viewBox: '0 0 360 316',
  externo: [{x,y}×3],                 // L, V, O
  interno: [{x,y}×3],                 // P_L, P_V, P_O
  centro: {x,y},
  equilibrio: boolean,                // notas.L === notas.V === notas.O === 10
  halo: { r: 18|24, destaque: boolean },
  guias: [{ de:{x,y}, ate:{x,y} }×3],
  pilares: [{ id, nota, cor, ponto:{x,y}, rotulo:{x,y}, letra:{x,y} }×3],
  marcasZero: [{x,y}×3],
  textosCentro: [{ texto:'10'|'Equilíbrio'|'Ideal', x, y, tamanho }]
}
```
O `app.js` formata os números com `toFixed(2)` ao montar o `<svg>`. A string do SVG leva **só números e textos fixos**, nenhum texto do usuário, então `innerHTML` é seguro aqui.

### 7.5 Casos especiais
- **10/10/10:** os 3 pontos ficam em G e o polígono interno degenera (não aparece). O halo cresce para r 24 com opacidade .45 e pulsa (opacidade .35↔.6, 2.4 s, desligado com `prefers-reduced-motion`). Os 3 rótulos "10" ficam em volta do centro (acima, inferior direito, inferior esquerdo). Aparece ainda uma faixa de texto em HTML: **"Equilíbrio Ideal: os três pilares chegaram ao centro."**
- **0/0/0:** os pontos ficam nos vértices e o polígono interno é igual ao externo (`interno` deep-equal a `externo`). Os rótulos "0" ficam entre o vértice e o selo da letra.
- **Dois pilares em 10:** o polígono vira um segmento. É aceitável e não precisa de tratamento.

### 7.6 Acessibilidade do SVG
- O SVG leva `role="img"` e `aria-labelledby` apontando para `<title>` e `<desc>`.
- `<title>`: "Triângulo LVO".
- `<desc>`: "Lucro 6 de 10, Vendas 8 de 10, Operacional 3 de 10. Zero fica na ponta, dez no centro (Equilíbrio Ideal)."
- A identidade de cada pilar vem da **posição** (sobre a guia da própria letra) e do selo com a letra, não só da cor. Isso atende a quem tem daltonismo.

---

## 8. Visual: paleta, tipografia, layout

### 8.1 Paleta (hex)

| Token | Hex | Uso |
|---|---|---|
| `--terra-900` | `#4A1E13` | Contorno de texto no SVG, sombras |
| `--terra-800` | `#5C2617` | Fundo do cartão do triângulo |
| `--terra-700` | `#743724` | Topo do degradê do fundo (amostra do rascunho), `theme-color` |
| `--terra-600` | `#8F4630` | Meio do degradê |
| `--terra-500` | `#9C4F35` | Fim do degradê. É o tom mais claro com texto creme por cima; o `#C67351` do rascunho só entra como brilho decorativo, sem texto em cima |
| `--terra-300` | `#C67351` | Brilho radial decorativo no canto superior direito (opacidade .35) |
| `--creme-50` | `#FFF7F0` | Superfície dos cartões (pergunta, notas) |
| `--creme-100` | `#FBE9DC` | Texto sobre terracota; traço do triângulo |
| `--creme-200` | `#E9C3AE` | Texto secundário sobre terracota escuro |
| `--pessego` | `#FDE3CC` | Fundo da opção selecionada |
| `--laranja-500` | `#F28C28` | Botão primário; fill do triângulo interno |
| `--laranja-700` | `#C2571A` | Borda da opção selecionada; borda do botão primário |
| `--ambar` (**L**) | `#FEA934` | Cor do pilar Lucro (laranja do rascunho); barra de progresso |
| `--lima` (**V**) | `#A6E85A` | Cor do pilar Vendas (verde do rascunho, suavizado) |
| `--cinza` (**O**) | `#D6D0CB` | Cor do pilar Operacional (cinza do rascunho, aquecido) |
| `--tinta` | `#2B1208` | Texto principal sobre claro; texto do botão primário |
| `--tinta-2` | `#7A4A38` | Texto secundário sobre creme |
| `--kicker` | `#8A3D1E` | Kicker/título curto sobre creme; foco sobre creme |
| `--borda` | `#A87560` | Borda das opções |
| `--foco` | `#FFD08A` | Anel de foco sobre terracota |
| `--critico` | `#B3261E` (texto `#FFFFFF`) | Selo Crítico |
| `--alerta` | `#F2B233` (texto `#2B1208`) | Selo Alerta |
| `--saudavel` | `#2F7D4E` (texto `#FFFFFF`) | Selo Saudável |

Fundo da página: `linear-gradient(165deg, #743724 0%, #8F4630 55%, #9C4F35 100%)` mais `radial-gradient` de `#C67351` a .35 no canto superior direito, com `min-height: 100dvh`.

### 8.2 Contrastes medidos (WCAG)

| Par | Razão |
|---|---|
| `#FBE9DC` sobre `#743724` / `#8F4630` / `#9C4F35` | 7.69 / 5.76 / 4.96 |
| `#FFF7F0` sobre `#9C4F35` | 5.53 |
| `#2B1208` sobre `#FFF7F0` | 16.61 |
| `#8A3D1E` sobre `#FFF7F0` | 7.16 |
| `#7A4A38` sobre `#FFF7F0` | 6.92 |
| `#2B1208` sobre `#F28C28` (botão) | 7.17 |
| `#2B1208` sobre `#FDE3CC` (opção selecionada) | 14.28 |
| `#A87560` borda × `#FFFFFF`/`#FFF7F0` (UI ≥ 3:1) | 3.90 / 3.68 |
| `#FFFFFF` sobre `#B3261E` · `#2B1208` sobre `#F2B233` · `#FFFFFF` sobre `#2F7D4E` | 6.54 · 9.38 · 5.04 |
| Cores L/V/O sobre `#2B1208` (número no rótulo) | 9.17 / 12.0 / 11.52 |
| Cores L/V/O sobre `#5C2617` (marcadores/selos no cartão) | 6.27 / 8.20 / 7.88 |
| `#FBE9DC` sobre o interno mesclado (~`#975124`) | 5.06, e ainda há o contorno de texto |
| `#FFD08A` foco sobre `#743724` / `#9C4F35` | 6.33 / 4.09 |

### 8.3 Tipografia, espaçamento, componentes
- **Fonte:** `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`, sem webfont. Corpo com 16 px e `line-height` 1.5.
- **Escala:**
  - h1 `clamp(1.75rem, 6vw, 2.5rem)` peso 800.
  - Pergunta 1.25rem (desktop 1.5rem) peso 600, `line-height` 1.4.
  - Kicker 0.8125rem, maiúsculas, `letter-spacing` .06em.
- **Espaços:** 4/8/12/16/24/32. Padding da página 16 px (`+ env(safe-area-inset-*)`). Raio 14 px em botões e opções, 20 px em cartões. Sombra dos cartões: `0 10px 30px rgba(43,18,8,.25)`.
- **Alvos de toque** ≥ 48 px. Opções com `min-height` 56 px e botões com 52 px.
- **Opções:** `<input type="radio">` real, visualmente escondido dentro de um `<label>` em bloco.
  - Normal: fundo `#FFFFFF`, borda 2 px `#A87560`, indicador circular de 22 px.
  - Marcada: fundo `#FDE3CC`, borda `#C2571A`, indicador preenchido.
  - Foco: `:focus-visible` com contorno de 3 px (`#8A3D1E` no creme, `#FFD08A` na terracota).
- **Botões:**
  - Primário: fundo `#F28C28`, borda 1 px `#C2571A`, texto `#2B1208` peso 700.
  - Secundário: transparente, borda 2 px `#FBE9DC`, texto `#FBE9DC` quando sobre terracota.
  - `disabled`: `opacity: .45`, `cursor: not-allowed`.
- **Breakpoints:** base de 360 a 639 px (alvo 390 px); `≥ 640px` com coluna central de no máximo 600 px; `≥ 960px` com o Resultado em 2 colunas.
- **Cartão do SVG:** padding horizontal **0**, porque o próprio viewBox já tem margem. Assim o SVG ocupa os 358 px em 390 px. `max-width` de 440 px no desktop.
- **Movimento:** só a transição de cor das opções (120 ms) e o pulso do halo, ambos desligados com `prefers-reduced-motion: reduce`.

---

## 9. Fluxo de telas

As 3 telas são `<section>` fixas no `index.html`, alternadas com o atributo `hidden`. O `app.js` só preenche as partes dinâmicas. Todo texto do usuário (restaurante, complementos) entra via `textContent`, nunca `innerHTML`.

### 9.1 Início (390 px)
```
┌──────────────────────────────┐
│     [mini triângulo L/V/O]   │  ← SVG estático inline, decorativo (aria-hidden)
│  Diagnóstico Método LVO —    │  ← <h1>, texto exato:
│  Lucro, Vendas e Operacional │    "Diagnóstico Método LVO — Lucro, Vendas e Operacional"
│                              │    (quebra visual depois do travessão via <span> em bloco)
│  15 perguntas, 5 por pilar.  │
│  Sim = 2 · Mais ou menos /   │
│  Estimo = 1 · Não = 0.       │
│  Cada pilar vai de 0 a 10.   │
│ ┌──────────────────────────┐ │
│ │ Nome do restaurante      │ │  ← label + input, opcional, maxlength 60,
│ │ (opcional)               │ │    autocomplete="organization", enterkeyhint="go"
│ └──────────────────────────┘ │
│ [   Iniciar diagnóstico    ] │  ← primário; zera respostas e vai para a pergunta 1
│ [ Continuar de onde parei  ] │  ← secundário; só aparece se houver progresso salvo
│   (pergunta 7/15)            │
│  Método LVO · Giovani Prass  │  ← rodapé discreto
└──────────────────────────────┘
```
`<title>` da página: "Diagnóstico Método LVO — Lucro, Vendas e Operacional". Metas: `og:title` igual, `og:description` "Responda 15 perguntas e veja seu triângulo de Lucro, Vendas e Operacional.", `theme-color #743724`, viewport com `viewport-fit=cover`.

### 9.2 Pergunta (390 px)
```
┌──────────────────────────────┐
│ Pilar Lucro · 3 de 5    3/15 │  ← texto em creme sobre terracota
│ ▰▰▣▱▱  ▱▱▱▱▱  ▱▱▱▱▱          │  ← 15 segmentos em 3 grupos (gap maior entre grupos)
│ Lucro  Vendas  Operacional   │    respondida = âmbar · atual = creme com anel · pendente = creme 25%
│ ┌──────────────────────────┐ │    grupo atual em negrito; role="progressbar" aria-valuenow=3 aria-valuemax=15
│ │ FINANCEIRO & MARGEM      │ │  ← kicker
│ │ (objetivo do pilar, só   │ │  ← só nas perguntas 1, 6 e 11 (início do pilar), 0.875rem #7A4A38
│ │  na 1ª pergunta dele)    │ │
│ │ Ficha Técnica e          │ │  ← título curto (#8A3D1E, peso 700)
│ │ Precificação             │ │
│ │ Todos os pratos e bebidas│ │  ← <legend>/<h2 tabindex=-1> com o texto exato
│ │ do seu cardápio…?        │ │
│ │ ◯ Sim                    │ │  ← fieldset com 3 radios
│ │ ◯ Mais ou menos / Estimo │ │
│ │ ◯ Não                    │ │
│ │ Se Sim: Quando foi a     │ │  ← só com "Sim" marcado: label = seSim exato,
│ │ última vez que…?         │ │    input text maxlength 120, placeholder "Opcional",
│ │ [______________________] │ │    enterkeyhint="next". Sem autofocus (não abrir o teclado)
│ └──────────────────────────┘ │
│ [ ← Voltar ] [ Avançar → ]   │  ← barra fixa (position: sticky; bottom: 0) com fundo terracota
└──────────────────────────────┘
```
Regras:
- **Avançar** fica `disabled` enquanto `!podeAvancar(estado)`. Na pergunta 15 o texto muda para **"Ver resultado"**.
- **Voltar** na pergunta 1 retorna ao Início, mantendo as respostas.
- Trocar a resposta de Sim para outra esconde o campo. O texto digitado fica guardado, mas é ignorado no resumo. Voltar para Sim mostra o texto de novo.
- Enter no campo condicional equivale a Avançar.
- A cada troca de pergunta: `window.scrollTo(0,0)` e foco no `<h2>` da pergunta, para o leitor de tela anunciar.
- Toda mudança chama `salvar()`.

### 9.3 Resultado (390 px)
```
┌──────────────────────────────┐
│ Seu Diagnóstico LVO          │  ← h1
│ Cantina da Nona              │  ← só se houver nome (textContent)
│ ┌──────────────────────────┐ │
│ │      [SVG 358×314]       │ │  ← cartão #5C2617
│ │ 0 fica na ponta (junto da│ │  ← legenda curta em HTML, 0.875rem #E9C3AE:
│ │ letra) · 10 fica no      │ │    "0 fica na ponta (junto da letra) · 10 fica no centro (Equilíbrio Ideal)"
│ │ centro (Equilíbrio Ideal)│ │
│ └──────────────────────────┘ │
│ [faixa "Equilíbrio Ideal…"]  │  ← só no 10/10/10
│ ┌ (L) Seu Lucro: 6/10 ─────┐ │  ← cartões creme, um por pilar, ordem L, V, O
│ │ [Alerta]                 │ │    selo da faixa com a cor do §8.1
│ │ Tem alguma noção, mas…   │ │    texto exato da régua
│ └──────────────────────────┘ │
│ ┌ (V) Suas Vendas: 8/10 ───┐ │
│ ┌ (O) Seu Operacional: 3/10┐ │
│ Régua: 0–4 Crítico · 5–7     │  ← bloco compacto com as 3 faixas (texto exato), faixas presentes realçadas
│ Alerta · 8–10 Saudável       │
│ Suas respostas complementares│  ← só se resumoComplementos ≠ []
│  Lucro                       │    h3 por pilar (só grupos com item)
│   CMV (Custo de Mercadoria…) │    <dl>: dt = título (peso 700) + seSim (menor)
│   Se Sim: Qual é a % atual?  │          dd = resposta (textContent, quebra com overflow-wrap:anywhere)
│   32%                        │
│ [  Compartilhar resultado  ] │  ← primário
│ [   Refazer diagnóstico    ] │  ← secundário (com confirm)
└──────────────────────────────┘
```
No desktop (≥ 960 px) o Resultado vira um grid de 2 colunas: o cartão do SVG à esquerda (`position: sticky; top: 24px`) e notas, régua, resumo e botões à direita. O container tem no máximo 1040 px.

---

## 10. Compartilhar

### 10.1 Texto (gerado por `textoCompartilhar`)
```
*Diagnóstico Método LVO — Lucro, Vendas e Operacional*
Restaurante: Cantina da Nona            ← só se o nome, após trim, não estiver vazio

Seu Lucro: 6/10 (Alerta)
Suas Vendas: 8/10 (Saudável)
Seu Operacional: 3/10 (Crítico)

Respostas complementares:               ← bloco só se houver itens
Lucro
• CMV (Custo de Mercadoria Vendida): 32%
Operacional
• Controle de Estoque e Desperdício: semanal

0 fica na ponta, 10 no centro (Equilíbrio Ideal).
Faça o seu: https://<dominio>/
```
- Os asteriscos deixam o título em negrito no WhatsApp.
- A `url` vem de `location.origin + location.pathname`, sem query.
- As linhas são separadas por `\n`, sem espaço sobrando no fim.

### 10.2 Fluxo do botão
1. Se `navigator.share` existir, chama `await navigator.share({ title: 'Diagnóstico Método LVO', text })`. A URL já está dentro do `text`, então não é passada à parte, para não duplicar.
   - `AbortError` (o usuário cancelou): não faz nada.
   - Outro erro: segue para o passo 2.
2. Chama `await navigator.clipboard.writeText(text)` e mostra um toast `role="status"`: **"Resultado copiado! Cole no WhatsApp."** O toast some após 3 s.
3. Se a área de transferência estiver indisponível ou for negada, mostra um `<textarea readonly>` com o texto já selecionado e o aviso "Copie o texto abaixo e cole no WhatsApp."

---

## 11. Testes (`test/lvo.test.js`, `node:test` + `node:assert/strict`)

Comando: `npm test`. Importa `../public/lvo.js`. Para o teste de fidelidade, lê `docs/fonte-msg_1040.txt` com `node:fs` (só no teste).

**Dados e fidelidade**
1. `PERGUNTAS` tem 15 itens, ids únicos, 5 por pilar, na ordem L1…L5, V1…V5, O1…O5.
2. Para cada pergunta, `` `${titulo}: ${texto}` `` e `seSim` aparecem literalmente na fonte. O mesmo vale para os 3 `objetivo` e os 3 textos da régua. É isso que garante "textos EXATOS".
3. `OPCOES` tem rótulos exatamente "Sim", "Mais ou menos / Estimo" e "Não", com pontos 2/1/0.

**Pontuação**

4. `pontos`: `sim→2`, `parcial→1`, `nao→0`. `'talvez'` e `undefined` lançam `TypeError`.
5. `calcularNotas`:
   - Tudo `sim` dá `{L:10,V:10,O:10}`; tudo `nao` dá zeros; tudo `parcial` dá `{5,5,5}`.
   - Misto: L = [sim,sim,parcial,nao,sim] dá 7; V = [nao,parcial,nao,sim,nao] dá 3; O = [sim,sim,sim,sim,parcial] dá 9.
   - Mudar uma resposta de V não altera L nem O.
6. `calcularNotas` com respostas parciais conta as ausentes como 0. `completo` é `false` com 14 respostas e `true` com 15. Um valor inválido em uma das 15 resulta em `false`.

**Faixas**

7. `faixaDaNota`:
   - 0 e 4 dão `critico`; 5 e 7 dão `alerta`; 8 e 10 dão `saudavel` (bordas exatas).
   - Os rótulos e textos batem com o §4.4.
8. `faixaDaNota(-1)`, `(11)`, `(4.5)` e `(NaN)` lançam `RangeError`.

**Geometria (escala invertida)**

9. Vértices:
   - L = (180, 68), V = (298, 68+118√3), O = (62, 68+118√3).
   - Os 3 lados medem 236 (tolerância 1e-9).
   - G = média dos vértices = (180, 68 + 236/√3).
10. `pontoNaMediana`:
    - nota 0 = vértice; nota 10 = G; nota 5 = ponto médio vértice–G (1e-9).
11. Inversão monotônica: para cada pilar, a distância de `P` até G cai estritamente de 0 a 10, com `dist = (1 − nota/10)·R`. A distância de `P` até o vértice sobe.
12. Colinearidade: cada `P` fica no segmento vértice–G, com produto vetorial ≈ 0 e parâmetro em [0,1].
13. Caso 10/10/10:
    - Os 3 `interno` são iguais a G.
    - `equilibrio === true`, `halo.r === 24` e `halo.destaque === true`.
    - Qualquer outra combinação dá `equilibrio === false` e `halo.r === 18`.
14. Caso 0/0/0: `interno` é deep-equal a `externo`.
15. Rótulo e selo:
    - `rotulo = ponto + 22·u` e `letra = vértice + 50·u`.
    - O `u` do L é (0,−1), ou seja, o rótulo do L fica acima do marcador.
    - V e O são espelhos em torno de x = 180 para notas iguais.
16. Não-sobreposição: percorre as 1331 combinações e confere as folgas do §7.3 com as constantes exportadas (`GEO`), usando largura de texto `0.6·fonte·chars`. Todas as folgas devem ser ≥ 2, e todos os elementos devem caber no viewBox. Esse teste pega regressão quando alguém mexe em raio, distância ou lado.

**Progresso / navegação**

17. `progresso(0, {})` dá `numero 1`, pilar L, `posicaoNoPilar 1`. `progresso(5, …)` dá pilar V, posição 1. `progresso(14, …)` dá pilar O, posição 5, `total 15`.
18. Os segmentos do `progresso` refletem as respostas: com L1 e L2 respondidas e `indice` 2, os estados são `respondida, respondida, atual, pendente…`. Se a pergunta atual já tiver resposta, o estado dela continua `atual`.
19. `podeAvancar`: `false` sem resposta na pergunta atual, `true` com qualquer das 3 opções.

**Resumo e compartilhar**

20. `resumoComplementos`:
    - Inclui só `sim` com texto não vazio após trim, e aplica o trim na resposta.
    - Texto presente com resposta `parcial` ou `nao` fica de fora.
    - Os grupos saem na ordem L, V, O, mantendo a ordem das perguntas, e grupos vazios são omitidos.
    - Sem nada, retorna `[]`.
21. `textoCompartilhar`:
    - Contém exatamente as linhas "Seu Lucro: 6/10 (Alerta)", "Suas Vendas: 8/10 (Saudável)" e "Seu Operacional: 3/10 (Crítico)".
    - A linha "Restaurante: …" só aparece com nome não vazio.
    - O bloco "Respostas complementares:" só aparece com itens.
    - A última linha é "Faça o seu: <url>".

**Estado**

22. `normalizarEstado`:
    - `null`, string, `{v:2}` e JSON de outro formato dão `estadoInicial()`.
    - Ids desconhecidos e valores inválidos são descartados.
    - `indice` 99 vira 14 e −3 vira 0.
    - `restaurante` com 200 caracteres é cortado em 60.
    - `tela:'resultado'` com 10 respostas vira `tela:'pergunta'` com `indice` na 1ª pergunta sem resposta.
    - Um estado válido passa sem alteração.

Os testes não tocam o DOM. Comportamentos de UI ficam no checklist do §13.

---

## 12. Deploy na Vercel

1. Rodar `npm test` (verde).
2. Rodar `vercel deploy --yes` dentro de `/workspace/checklist-lvo`. O CLI está em `~/.local/bin/vercel`. Isso cria ou vincula o projeto `checklist-lvo` e gera a URL de preview. O `.vercel/` fica no `.gitignore`.
3. Conferir a preview com o checklist do §13.
4. Rodar `vercel deploy --prod --yes`.
5. Fazer o smoke test da URL de produção:
   - `curl -s https://<url>/ | grep -c "Diagnóstico Método LVO"` deve dar ≥ 1.
   - `curl -sI https://<url>/lvo.js | grep -i content-type` deve mostrar `javascript`.
   - `curl -sI https://<url>/test/lvo.test.js` deve dar 404, confirmando que só `public/` foi publicado.

---

## 13. Checklist de verificação visual

Viewports: **390×844** (alvo), **360×740** (Android pequeno) e **1280×800** (desktop). Para pular direto ao Resultado, grave um estado-fixture em `localStorage['lvo:v1']` pelo console ou pela automação do navegador e recarregue.

**Início**
- [ ] Título "Diagnóstico Método LVO — Lucro, Vendas e Operacional" sem corte em 360 px; o `<title>` da aba é igual.
- [ ] O campo do restaurante é opcional: iniciar sem nome funciona.
- [ ] "Continuar de onde parei (pergunta N/15)" só aparece com progresso salvo e leva à pergunta certa.

**Pergunta**
- [ ] Os textos de título, pergunta e "Se Sim: …" batem, por amostragem, com a tabela do §4.2 (o teste 2 cobre todos).
- [ ] "Avançar" fica desabilitado até marcar uma opção e habilita ao marcar.
- [ ] O campo "Se Sim" aparece só com Sim, some com as outras opções e não abre o teclado sozinho.
- [ ] A barra mostra "3/15", "Pilar Lucro · 3 de 5" e o grupo correto realçado, e os segmentos refletem as respostas.
- [ ] O objetivo do pilar aparece só nas perguntas 1, 6 e 11.
- [ ] A barra de navegação continua visível na pergunta mais longa (V5) com o campo aberto em 360×740; o conteúdo não fica escondido atrás dela.
- [ ] "Voltar" na 1 vai ao Início; na 15 o botão diz "Ver resultado".
- [ ] Teclado: Tab chega às opções, setas trocam o radio e o foco fica visível; Enter no campo avança.

**Resultado: triângulo** (conferir cada caso em 390 e 360 px)
- [ ] **0/0/0:** pontos nos vértices, interno = externo, rótulos "0" entre o vértice e o selo da letra, sem encostar.
- [ ] **10/10/10:** os 3 pontos no centro, halo visível e pulsando (estático com reduced-motion), 3 rótulos "10" ao redor sem sobrepor, faixa "Equilíbrio Ideal…" visível.
- [ ] **6/8/3:** o L fica mais perto do centro que o O, e o V mais perto que o L (escala invertida correta).
- [ ] **10/9/10**, **0/10/5** e **2/7/9:** rótulo do V perto do centro sem tocar outros rótulos; rótulo do L em 2 sem tocar a marca "0".
- [ ] L no topo, V no inferior direito, O no inferior esquerdo, como no rascunho.
- [ ] "10 / Equilíbrio / Ideal" legível mesmo com o polígono laranja por cima (caso 0/0/0).
- [ ] Legenda "0 fica na ponta (junto da letra) · 10 fica no centro (Equilíbrio Ideal)" presente.
- [ ] Nada do SVG cortado nas bordas e sem rolagem horizontal em 360 px.

**Resultado: notas, resumo e ações**
- [ ] "Seu Lucro: X/10", "Suas Vendas: X/10" e "Seu Operacional: X/10" com a faixa correta nas bordas 4/5 e 7/8 (usar fixtures 4/5/8 e 7/8/10).
- [ ] O resumo só lista campos com Sim e texto, agrupados por pilar. Some quando não há nenhum. Um texto de 120 caracteres sem espaços quebra a linha sem estourar o layout.
- [ ] Um nome de restaurante com 60 caracteres quebra bem no título.
- [ ] Compartilhar no Android Chrome / iOS Safari abre a folha nativa; o WhatsApp recebe o texto com o título em negrito.
- [ ] Compartilhar no desktop Firefox (sem Web Share) copia o texto e mostra o toast. Com a área de transferência negada, aparece o textarea selecionado.
- [ ] "Refazer diagnóstico" pede confirmação, limpa as respostas, mantém o nome e volta ao Início.
- [ ] Recarregar no meio do questionário mantém o progresso; recarregar no Resultado reabre o Resultado.
- [ ] Com `localStorage` bloqueado (aba privada do Safari), o app funciona do início ao fim sem erro no console.
- [ ] No desktop 1280 px: 2 colunas no Resultado, SVG ≤ 440 px e sticky; o questionário fica centralizado com no máximo 600 px.
- [ ] Contraste: nenhum texto sobre a parte mais clara do degradê abaixo de 4.5:1 (ver §8.2).

---

## 14. Ordem de implementação

1. Criar a estrutura, o `package.json`, o `vercel.json` e o `.gitignore`, e copiar a fonte para `docs/fonte-msg_1040.txt`.
2. Escrever `lvo.js` com dados e funções puras, seguido de `test/lvo.test.js`, até o `npm test` ficar verde.
3. Escrever o `index.html` (3 seções, metas, favicon inline) e o `styles.css` mobile-first.
4. Escrever o `app.js`: carregar e normalizar o estado, depois Início → Pergunta → Resultado, SVG via `layoutTriangulo`, compartilhar e refazer.
5. Passar pelo checklist do §13 em 390, 360 e 1280 px.
6. Publicar preview na Vercel, conferir, publicar em produção e fazer o smoke test do §12.
