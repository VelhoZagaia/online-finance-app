# finance-app
<img width="1337" height="736" alt="image" src="https://github.com/user-attachments/assets/b05b6254-a6d4-4fab-9074-7c50174e87f2" />
<img width="1375" height="704" alt="image" src="https://github.com/user-attachments/assets/976cad25-3a9f-4cf2-a12a-ec692fcec367" />
<img width="495" height="691" alt="image" src="https://github.com/user-attachments/assets/ba116ed5-06b4-4412-aef9-94e12a7de07d" />



**Versão 0.5**

Aplicativo pessoal de finanças construído com Next.js (App Router) + React 19 + Turbopack.
inspirado no Appdobreno

## Funcionalidades

### 1. Saldos (`/saldos`)
- Tabela mensal de saldos com lançamento detalhado por dia e tipo (entrada, saída, diário, economia, cartão).
- Ao abrir a aba, o período inicia e termina no **mês corrente**.
- Pílula de seleção (`RangePicker`) permite escolher qualquer faixa de meses (início e fim).
- Clique em um valor para ver, editar ou excluir os lançamentos do dia (drawer lateral).

### 2. Horizonte de Saldos (`/horizonte`)
- Projeção diária dos saldos mês a mês, a partir de hoje.
- **configuravel de 1 a 960 meses** no cabeçalho, ao lado do título, para ajustar quantos meses à frente visualizar.
- Valores em milhares (K). Verde = acima do limite, amarelo = até o limite, vermelho = negativo, cinza = zero.

### 3. Sidebar
- Navegação principal (saldos, totais, caixinhas, tags, menu) e acessos rápidos (adicionar, ir pra hoje, horizonte).
- Botão de recolher/expandir.

### 4. Configurações (`/configuracoes`)
- Tamanho da fonte (slider 11–24 px, com preview imediato).
- Limite amarelo para classificação dos saldos positivos.
- Saldo inicial e data de referência.
- **Limpar banco de dados** (removendo todos os lançamentos) com confirmação na lixeira.

### 5. Totais (`/totais`)
Resumo financeiro do mês selecionado, organizado em blocos verticais. O mês fica na URL (`?mes=YYYY-MM`), então o link é compartilhável e a navegação `‹ mês ›` no topo atualiza tudo.

**Cálculos do mês** — quatro cartões:
- **performance** — resultado líquido previsto: `entradas − saídas − diários − economias − cartão − previsão de diário`. Legenda "sobrou/faltou dinheiro" conforme o sinal.
- **economizado** — percentual das entradas destinado a economias (`economias ÷ entradas`), com barra de progresso e meta de **20%** ("dentro/abaixo do ideal").
- **custo de vida** — `saídas + diários + cartão + previsão de diário`. Legenda "dentro/acima da renda" comparando com as entradas.
- **diário médio** — média dos diários lançados até agora (`diários ÷ dias corridos`), com a meta diária de referência (gasto variável mensal ÷ 30).

**Movimentações do mês** — linha por categoria (entradas, saídas, diários, economias, gastos com cartão) com o total do mês. O botão **"ver todas"** abre o drawer lateral com **cada lançamento individual** do período (ícone, descrição, data, valor, recorrência/parcelas e tags), além de:
- filtro por categoria no topo;
- botão **+** para adicionar um lançamento no mês;
- por lançamento: **editar** e a **lixeira** (exclusão com confirmação, ver abaixo).

**Previsão de diários do mês** — projeta o restante do mês multiplicando a meta diária pelos dias restantes:
- mês futuro → mês inteiro (ex.: janeiro = ×31);
- mês atual → dias que faltam até o fim do mês;
- mês passado → ×0.
Esse valor alimenta automaticamente performance e custo de vida.

Ícones das categorias são SVGs inline em `components/TipoIcon.tsx` (entrada, saída, diário, economia, cartão); o **diário projetado** aparece com um círculo tracejado fúcsia em volta e **resgates** de economia usam o porquinho vermelho. O logo do app fica em `/public/icons/logoAPP.svg` e o ícone de adicionar em `/public/icons/adicon.svg`.

### 6. Caixinhas (`/caixinhas`)
Controle dedicado de **aportes** (guardar) e **resgates** (tirar) por caixinha, refletindo na coluna **economias** de `/saldos` e `/totais`.

- Cada caixinha tem **nome** (obrigatório), **meta** e **data-alvo** (opcionais). Sem meta, o card não exibe barra de progresso, "de R$ meta" nem "faltam".
- O mês fica na URL (`?mes=YYYY-MM`); o card mostra o **saldo acumulado até o fim do mês selecionado** (assim aportes recorrentes mensais aparecem mês a mês) e o resumo mostra o total guardado até o mês, a soma das metas e o guardado no mês.
- Pílula **"mensal: R$ X"** indica que existe um lançamento de economia recorrente vinculado à caixinha (não é um valor à parte).
- Ações por card: **+ guardar**, **⇄ resgatar** (abrem o modal padrão de adicionar já com tipo `economia`, caixinha e sentido preenchidos), **editar** e **lixeira**.
- **Toda economia pertence a uma caixinha** (`Entry.caixinhaId`). Lançamentos antigos sem vínculo são migrados para a caixinha padrão "economias".
- **Resgate nunca maior que o saldo disponível** — validado no cliente (modal padrão) e no servidor.
- **Rendimento por janela temporal** (caixinhas com taxa mensal):
  - **Mês passado**: sem cálculo automático; o campo é só para **input manual** do rendimento real (nunca sobrescrito). Se não preenchido, fica **"pendente"** e editável a qualquer momento. Um valor manual entra no saldo do mês seguinte.
  - **Mês vigente**: apenas **projeção** proporcional — `saldo_hoje × taxa × (dias decorridos ÷ dias do mês)`; não entra no saldo exibido.
  - **Meses futuros**: apenas **projeção** com **juros sobre juros**, encadeada mês a mês: `rendimento_m = (montante_m + rendimento_anterior) × taxa` (partindo do manual do último mês fechado; se nulo, `montante × taxa`).
  - Qualquer mudança de input manual, montante ou taxa recalcula apenas as projeções (elas são derivadas em leitura, não gravadas).
- **Excluir uma caixinha com saldo** lança automaticamente um resgate **"resgate total"** com o saldo no dia, criando histórico no fluxo; aportes recorrentes vinculados param de gerar ocorrências futuras.

### 7. Exclusão com confirmação (lixeira)
Toda exclusão usa o mesmo componente (`DeleteButton`): um ícone de lixeira cinza que fica vermelho no hover e abre um modal com o aviso da ação e um **checkbox obrigatório** ("entendo que esta ação não pode ser desfeita").
- Lançamentos recorrentes permitem escolher **excluir só este** ou **este e os próximos**.
- Também usado para excluir gastos variáveis, tags, caixinhas e para limpar o banco.

### 8. Outros
- `/hoje` — direciona para pagina saldos com o scroll focado no dia corrente.
- `/tags` — agrupamento por tags, com CRUD de tags (cor própria) e movimentos do mês.
- `/menu/entradas` — lista de todos os lançamentos, com **editar** e exclusão.
- `/menu/perfil` — edição de perfil (nome, bio, objetivos, avatar).
- `/orcamento` — previsão de orçamento diário (gastos variáveis mensais ÷ 30).
- **Adicionar** (sidebar e células das tabelas) — modal único para novo lançamento (entrada, saída, diário, economia, cartão), com recorrência (diária, semanal, mensal, anual) e término (**sem fim**, **até uma data** ou **por número de repetições**). Com tipo `economia`, exibe seletor de caixinha e aporte/resgate.

## Tecnologias

- **Next.js 16** (App Router, Turbopack)
- **React 19**
- **TypeScript**
- **Turso (libSQL)** como banco de dados online, acessado no servidor via `@libsql/client`.
- **Login por conta** (e-mail + senha) com sessão em cookie httpOnly e dados isolados por usuário.

## Login e contas

- Cada pessoa cria a própria conta em `/login` (**criar agora**) e passa a ter um banco separado.
- A senha é guardada com hash **scrypt** (sal aleatório); a sessão fica num cookie `httpOnly` e no banco (tabela `sessions`).
- Todas as páginas e Server Actions exigem sessão válida; quem não está logado é redirecionado para `/login`.
- A rota `/api/horizonte` responde **401** sem sessão.
- **sair** fica no menu.

## Banco de dados (Turso)

O app **exige** as credenciais do Turso. Copie `.env.example` para `.env.local` e preencha:

```bash
TURSO_DATABASE_URL=libsql://SEU-BANCO-SEU-USUARIO.turso.io
TURSO_AUTH_TOKEN=SEU-TOKEN-AQUI
```

Para obter os valores (com a CLI do Turso instalada e logada):

```bash
turso db create financas
turso db show financas --url        # -> TURSO_DATABASE_URL
turso db tokens create financas     # -> TURSO_AUTH_TOKEN
```

O esquema (tabelas `users`, `sessions`, `settings`, `entries`, `tags`, `caixinhas`, `gastos_variaveis`, `perfil`) é criado automaticamente no primeiro acesso. Uma conta nova já nasce com um conjunto inicial de lançamentos de exemplo.

> Para testar sem Turso, dá para apontar `TURSO_DATABASE_URL` para um arquivo local: `TURSO_DATABASE_URL=file:./.turso-local.db`.

## Como rodar localmente

### Jeito fácil (para qualquer usuário)

1. Dê **duplo-clique** no arquivo **`iniciar-app.bat`** na pasta do projeto.
2. Na primeira vez ele instala as dependências sozinho (pode demorar alguns minutos e precisa de internet).
3. O servidor local sobe e o navegador abre automaticamente em `http://localhost:3000`.
4. Para **encerrar**, feche a janela preta do servidor (ou pressione `Ctrl+C` nela).

Pré-requisito: ter o **Node.js** instalado (https://nodejs.org). Se não estiver, o arquivo avisa e o app não abre.

### Jeito manual (desenvolvedores)

```bash
# 1. Instale as dependências
npm install

# 2. Configure as credenciais do Turso (.env.local)
cp .env.example .env.local   # depois edite com URL e token

# 3. Inicie o servidor de desenvolvimento
npm run dev

# 4. Abra no navegador e crie sua conta em /login
http://localhost:3000
```

O app roda na porta 3000 por padrão.

> O app **não sobe** para uso real sem `TURSO_DATABASE_URL`. Para um teste rápido offline use `TURSO_DATABASE_URL=file:./.turso-local.db`. Há também um teste de fumaça do banco/autenticação: `npm run test:smoke` (com `TURSO_DATABASE_URL` apontando para um arquivo).

### Atualizar os ícones

Os ícones de tipo de lançamento são desenhados inline (SVG) em **`components/TipoIcon.tsx`** — para trocar formas ou cores, edite esse arquivo. O logo (`public/icons/logoAPP.svg`), o ícone de adicionar (`public/icons/adicon.svg`) e os PNGs do PWA (`public/icons/app-*.png`) são arquivos estáticos em `public/icons/`.

## Estrutura de pastas

```
app/
  login/           -> entrada/cadastro (público)
  (app)/           -> tudo daqui exige login (layout protegido)
    saldos/        -> página de saldos mensais
    horizonte/     -> página de projeção futura (slider 1-600 meses)
    hoje/          -> move para tabela saldos com foco no dia vigente
    totais/        -> resumo do mês (indicadores, movimentações e previsão)
    caixinhas/     -> caixinhas (aportes/resgates, metas e saldos)
    tags/          -> lançamentos por tag
    orcamento/     -> previsão de orçamento diário
    menu/          -> menu (perfil, entradas, configurações)
    configuracoes/ -> ajustes do app (fonte, limite, saldo inicial)
  api/horizonte/   -> API route que serve dados da projeção
  layout.tsx       -> layout raiz
proxy.ts           -> redirect otimista para /login sem cookie de sessão
components/
  Sidebar.tsx         -> navegação lateral retrátil (inclui sair)
  LoginForm.tsx       -> formulário de entrar/criar conta
  RangePicker.tsx     -> seletor de faixa de meses
  SaldosTable.tsx     -> tabela de saldos em blocos mensais (drawer de lançamentos)
  TotaisView.tsx      -> indicadores do mês, movimentações e drawer detalhado
  TagsView.tsx        -> página de tags (CRUD e movimentos)
  CaixinhasView.tsx   -> página de caixinhas (cards, guardar/resgatar, modais)
  AddModal.tsx        -> modal de adicionar/editar lançamento (recorrência e término)
  AddModalProvider.tsx-> contexto global de abrir/adicionar/editar
  DeleteButton.tsx    -> lixeira + modal de confirmação reutilizável
  EntradasList.tsx    -> lista de lançamentos (/menu/entradas)
  OrcamentoPane.tsx   -> gastos variáveis mensais
  SettingsPane.tsx    -> painel de configurações
  ...
lib/
  calc.ts          -> motor de cálculo (recorrências, ledger, caixinhas, projeção)
  actions.ts       -> Server Actions (lançamentos, caixinhas, tags, configurações...)
  turso.ts         -> cliente libSQL e criação do esquema
  db.ts            -> leitura/escrita do banco Turso por usuário (monta o objeto DB)
  auth.ts          -> contas, hash de senha, sessões (cookie + banco)
  auth-actions.ts  -> Server Actions de login/cadastro/logout
  dal.ts           -> requireUser/getUsuario (proteção das páginas)
  errors.ts        -> UnauthorizedError
  data.ts          -> constantes e helpers (MESES, brl, etc.)
  types.ts         -> tipos TypeScript
scripts/
  smoke.ts         -> teste de fumaça (auth + isolamento por usuário)
public/icons/      -> SVGs do logo/adicionar + PNGs do PWA
```

## Licença

Projeto pessoal — livre para uso e adaptação.
