// Tipos de domínio do banco de dados (Turso/libSQL).
// Este arquivo não importa nada de Node, então pode ser usado no client e no server.

export type TipoLancamento = "entrada" | "saida" | "diario" | "economia" | "cartao";

// Aporte (guardar) ou resgate (tirar) dentro de uma caixinha.
export type SentidoEconomia = "aporte" | "resgate";

// Caixinha (savings box): depósito controlado de economias. Meta e data-alvo
// são opcionais (sem meta = sem barra de progresso).
export interface Caixinha {
  id: string;
  nome: string;
  meta?: number; // valor-alvo (sempre positivo)
  dataAlvo?: string; // ISO yyyy-mm-dd
  // saldo de partida para caixinhas que já existiam fora do sistema.
  // Não vira lançamento: não afeta a coluna economias nem o caixa diário.
  valorInicial?: number;
  taxaMensal?: number; // % a.m. (0.5 = 0,5%)
  taxaAnual?: number; // % a.a. equivalente
  rendimentoInicio?: string; // "YYYY-MM": 1º mês em que a projeção de rendimento começa
  // rendimentos reais informados manualmente para meses já fechados
  // ("YYYY-MM" -> valor). Nunca são recalculados nem sobrescritos automaticamente.
  rendimentos?: Record<string, number>;
}

export type TipoRecorrencia = "unica" | "diaria" | "semanal" | "mensal" | "anual";

export type FimRecorrencia =
  | { tipo: "infinita" }
  | { tipo: "parcelas"; parcelas: number }
  | { tipo: "data"; data: string }; // ISO yyyy-mm-dd

export interface Recorrencia {
  tipo: TipoRecorrencia;
  intervalo: number; // a cada N períodos
  inicio: string; // ISO yyyy-mm-dd, 1ª ocorrência
  diaDoMes?: number; // mensal (1-31) — deriva de `inicio` se ausente
  fim: FimRecorrencia;
  // Datas (ISO) de ocorrências pontuais removidas ("excluir só este").
  excecoes?: string[];
}

export interface Entry {
  id: string;
  descricao: string;
  valor: number; // sempre positivo; o sinal vem do `tipo`
  tipo: TipoLancamento;
  tag?: string;
  recorrencia: Recorrencia;
  // economia: caixinha de destino e sentido (aporte/resgate). Obrigatórios
  // quando tipo === "economia" (caixinhaId); sentido default "aporte".
  caixinhaId?: string;
  sentido?: SentidoEconomia;
}

// Gasto variável mensal: tudo que não é boleto/despesa fixa (lazer, mercado,
// transporte, beleza...). Não debita o caixa; serve para calcular a previsão
// diária (soma ÷ 30) que orienta o preenchimento dos dias futuros.
export interface GastoVariavel {
  id: string;
  descricao: string;
  valor: number; // valor mensal planejado (sempre positivo)
  tag?: string;
}

// Tag nomeada com cor própria, gerenciável na página /tags.
export interface Tag {
  nome: string;
  cor: string; // hex
}

export interface Settings {
  saldoInicial: number; // saldo válido na `dataReferencia`
  dataReferencia: string; // ISO yyyy-mm-dd
  fontSize: number; // tamanho base do texto (px) no computador
  fontSizeMobile: number; // tamanho base do texto (px) no celular
  limiteAmarelo: number; // positivos até este valor ficam amarelos; acima, verdes
  diasPrevisao: number; // divisor da previsão diária (recomendado: 30)
}

// Perfil do usuário (menu → editar perfil).
export interface Perfil {
  nome: string;
  bio?: string;
  objetivos?: string;
  avatar?: string; // data URL (imagem redimensionada no cliente)
}

export interface DB {
  version: number;
  settings: Settings;
  entries: Entry[];
  gastosVariaveis: GastoVariavel[];
  tags: Tag[];
  perfil: Perfil;
  caixinhas: Caixinha[];
}
