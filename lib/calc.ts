// Motor de cálculo: recorrências, ledger diário, totais e projeções.
// Funções puras — sem I/O. Usa o calendário real (datas locais).

import type { DB, Entry, GastoVariavel, Recorrencia, Settings, TipoLancamento } from "./types";
import { MESES } from "./data";

// ---------------------------------------------------------------------------
// Previsão diária (gastos variáveis mensais ÷ 30)
// ---------------------------------------------------------------------------

export const DIAS_PREVISAO = 30;

// Soma dos gastos variáveis mensais dividida por `dias` (30 por padrão,
// personalizável em configurações). Serve de "placeholder" para os dias
// futuros: ela debita o saldo projetado até o dia chegar, quando passa a valer
// apenas o que foi realmente lançado.
export function previsaoDiaria(gastos: GastoVariavel[] = [], dias = DIAS_PREVISAO): number {
  const divisor = dias > 0 ? dias : DIAS_PREVISAO;
  return gastos.reduce((a, g) => a + g.valor, 0) / divisor;
}

// ---------------------------------------------------------------------------
// Helpers de data (ISO yyyy-mm-dd)
// ---------------------------------------------------------------------------

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function toISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function todayISO(): string {
  return toISO(new Date());
}

// Soma n dias a uma data ISO (n pode ser negativo). Usado como limite de recorrência.
export function shiftISO(iso: string, n: number): string {
  return toISO(addDays(parseISO(iso), n));
}

export function daysInMonth(ano: number, mes0: number): number {
  return new Date(ano, mes0 + 1, 0).getDate();
}

function addDays(date: Date, n: number): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
  return d;
}

// Soma `months` meses a partir de `base`, fixando o dia no `diaDoMes` (clampado
// ao comprimento do mês). A âncora é sempre `base`, evitando drift (31→28→28).
function addMonthsAnchored(base: Date, months: number, diaDoMes: number): Date {
  const total = base.getMonth() + months;
  const ano = base.getFullYear() + Math.floor(total / 12);
  const mes0 = ((total % 12) + 12) % 12;
  const dia = Math.min(diaDoMes, daysInMonth(ano, mes0));
  return new Date(ano, mes0, dia);
}

// ---------------------------------------------------------------------------
// Recorrência
// ---------------------------------------------------------------------------

export interface Ocorrencia {
  data: string; // ISO
  valor: number;
  tipo: TipoLancamento;
  descricao: string;
  tag?: string;
  caixinhaId?: string;
  sentido?: Entry["sentido"];
  entryId: string;
  // metadados para edição/exclusão pontual
  recorrencia: Entry["recorrencia"];
  entry: Entry;
}

// Data da i-ésima ocorrência da agenda (i = 0 é o próprio início).
function nthDate(rec: Recorrencia, inicio: Date, intervalo: number, diaDoMes: number, i: number): Date {
  if (rec.tipo === "diaria") return addDays(inicio, i * intervalo);
  if (rec.tipo === "semanal") return addDays(inicio, i * intervalo * 7);
  if (rec.tipo === "mensal") return addMonthsAnchored(inicio, i * intervalo, diaDoMes);
  // anual: mês/dia vêm do início; clampa 29/02 em anos não bissextos
  const y = inicio.getFullYear() + i * intervalo;
  const m = inicio.getMonth();
  const dia = Math.min(inicio.getDate(), daysInMonth(y, m));
  return new Date(y, m, dia);
}

// Data (ISO) da i-ésima ocorrência da agenda (i = 0 é o próprio início).
// Usada para dividir recorrências ao excluir ocorrências.
export function occurrenceAt(rec: Recorrencia, i: number): string {
  if (rec.tipo === "unica") return rec.inicio;
  const inicio = parseISO(rec.inicio);
  const intervalo = Math.max(1, rec.intervalo || 1);
  const diaDoMes = rec.diaDoMes ?? inicio.getDate();
  return toISO(nthDate(rec, inicio, intervalo, diaDoMes, Math.max(0, i)));
}

function dentroDoFim(fim: Recorrencia["fim"], d: Date, idx: number): boolean {
  if (fim.tipo === "parcelas") return idx < fim.parcelas;
  if (fim.tipo === "data") return d.getTime() <= parseISO(fim.data).getTime();
  return true;
}

// Índice da ocorrência que cai numa data ISO (0 = início) ou -1 se a data não
// pertence à agenda (não é dia da recorrência). Usado para truncar recorrências.
export function scheduleIndex(rec: Recorrencia, iso: string): number {
  if (rec.tipo === "unica") return rec.inicio === iso ? 0 : -1;
  const inicio = parseISO(rec.inicio);
  const intervalo = Math.max(1, rec.intervalo || 1);
  const diaDoMes = rec.diaDoMes ?? inicio.getDate();
  const alvo = parseISO(iso).getTime();
  const MAX_ITER = 20000;
  let last = 0;
  for (let i = 0; i < MAX_ITER; i++) {
    const d = nthDate(rec, inicio, intervalo, diaDoMes, i).getTime();
    if (d === alvo) return i;
    if (d > alvo) return -1;
    last = i;
  }
  return last === -1 ? -1 : -1;
}

// Expande todas as ocorrências de uma entrada no intervalo [fromISO, toISO].
export function occurrencesOf(entry: Entry, fromISO: string, toISO_: string): Ocorrencia[] {
  const from = parseISO(fromISO);
  const to = parseISO(toISO_);
  const rec = entry.recorrencia;
  const inicio = parseISO(rec.inicio);
  const intervalo = Math.max(1, rec.intervalo || 1);
  const diaDoMes = rec.diaDoMes ?? inicio.getDate();

  const out: Ocorrencia[] = [];
  const excecoes = new Set(rec.excecoes ?? []);
  const push = (d: Date) => {
    if (excecoes.size && excecoes.has(toISO(d))) return;
    out.push({
      data: toISO(d),
      valor: entry.valor,
      tipo: entry.tipo,
      descricao: entry.descricao,
      tag: entry.tag,
      caixinhaId: entry.caixinhaId,
      sentido: entry.sentido,
      entryId: entry.id,
      recorrencia: entry.recorrencia,
      entry,
    });
  };

  if (rec.tipo === "unica") {
    if (inicio.getTime() >= from.getTime() && inicio.getTime() <= to.getTime()) push(inicio);
    return out;
  }

  const MAX_ITER = 20000;
  // As datas da agenda são crescentes, então a busca binária acha direto o
  // primeiro índice com data >= from, sem percorrer recorrências antigas.
  const alvo = from.getTime();
  let lo = 0;
  let hi = MAX_ITER;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (nthDate(rec, inicio, intervalo, diaDoMes, mid).getTime() >= alvo) hi = mid;
    else lo = mid + 1;
  }
  for (let i = lo; i < MAX_ITER; i++) {
    const d = nthDate(rec, inicio, intervalo, diaDoMes, i);
    if (!dentroDoFim(rec.fim, d, i)) break;
    if (d.getTime() > to.getTime()) break;
    push(d);
  }

  return out;
}

// ---------------------------------------------------------------------------
// Ledger diário
// ---------------------------------------------------------------------------

export interface Row {
  dia: number;
  entradas: number;
  saidas: number;
  diarios: number;
  economias: number; // líquido: aportes − resgates
  resgateEconomias: number; // soma bruta dos resgates do dia (para cor vermelha)
  cartao: number;
  saldo: number;
}

export interface MonthData {
  ano: number;
  mes: number; // 0-11
  rows: Row[];
  total: Omit<Row, "dia">;
}

const SOMA_TIPO: Record<TipoLancamento, (r: Row, v: number) => void> = {
  entrada: (r, v) => (r.entradas += v),
  saida: (r, v) => (r.saidas += v),
  diario: (r, v) => (r.diarios += v),
  economia: (r, v) => (r.economias += v),
  cartao: (r, v) => (r.cartao += v),
};

const emptyRow = (dia: number): Row => ({
  dia,
  entradas: 0,
  saidas: 0,
  diarios: 0,
  economias: 0,
  resgateEconomias: 0,
  cartao: 0,
  saldo: 0,
});

export interface Ledger {
  from: string;
  to: string;
  rows: Row[];
  // saldo no fim de cada dia, indexado por ISO
  saldoPorDia: Map<string, number>;
}

// Gera o ledger diário até `toISO` (inclusive). Quando `fromISO_` é informado,
// começa exatamente nele; o saldo de abertura é derivado da âncora em
// dataReferencia (que abre o dia com saldoInicial), seja qual for o sentido.
export function buildLedger(
  entries: Entry[],
  settings: Settings,
  toISO_: string,
  fromISO_?: string,
  previsao = 0,
): Ledger {
  // dataReferencia pode vir em formato antigo (ex.: "2026-4-10"); canoniza p/ ISO.
  const ref = toISO(parseISO(settings.dataReferencia));
  const from = fromISO_ ? toISO(parseISO(fromISO_)) : ref;
  const start = parseISO(from);
  const end = parseISO(toISO_);
  const hoje = todayISO();

  const byDay = new Map<string, Ocorrencia[]>();
  for (const entry of entries) {
    for (const oc of occurrencesOf(entry, from, toISO_)) {
      const arr = byDay.get(oc.data) ?? [];
      arr.push(oc);
      byDay.set(oc.data, arr);
    }
  }

  const rows: Row[] = [];
  const saldoPorDia = new Map<string, number>();
  // Efeito de uma ocorrência no caixa: entrada soma; resgate de economia soma
  // (o dinheiro volta); todo o resto subtrai.
  const cashEffect = (oc: Ocorrencia) =>
    oc.tipo === "entrada" || (oc.tipo === "economia" && oc.sentido === "resgate")
      ? oc.valor
      : -oc.valor;
  // Valor líquido da economia no ledger (aporte +, resgate −).
  const comSum = (oc: Ocorrencia) =>
    oc.tipo === "economia" && oc.sentido === "resgate" ? -oc.valor : oc.valor;

  // Âncora: começar em `from` significa "saldo de abertura em from". O saldo de
  // abertura é derivado da âncora em dataReferencia (que abre com saldoInicial).
  //  - from < ref: soma o efeito das ocorrências entre from e a véspera da referência
  //    e subtrai de saldoInicial (saldo em `from` = saldoInicial − efeito do período).
  //  - from > ref: soma o efeito entre a referência e a véspera de `from`.
  //  - from === ref: saldoInicial.
  let saldo = settings.saldoInicial;
  if (from < ref) {
    for (const entry of entries) {
      for (const oc of occurrencesOf(entry, from, shiftISO(ref, -1))) {
        saldo -= cashEffect(oc);
      }
    }
  } else if (from > ref) {
    const diasReais = new Set<string>();
    for (const entry of entries) {
      for (const oc of occurrencesOf(entry, ref, shiftISO(from, -1))) {
        saldo += cashEffect(oc);
        if (oc.tipo === "diario") diasReais.add(oc.data);
      }
    }
    // previsão: dias futuros (após hoje) antes de `from`, que ainda não têm
    // diário real, também pesam no saldo de abertura.
    if (previsao > 0) {
      for (let d = addDays(parseISO(hoje), 1); d.getTime() < start.getTime(); d = addDays(d, 1)) {
        if (!diasReais.has(toISO(d))) saldo -= previsao;
      }
    }
  }

  // Saldo no início de `from`; percorremos os dias somando o movimento de cada um.
  for (let d = new Date(start); d.getTime() <= end.getTime(); d = addDays(d, 1)) {
    const iso = toISO(d);
    const row = emptyRow(d.getDate());
    for (const oc of byDay.get(iso) ?? []) {
      SOMA_TIPO[oc.tipo](row, comSum(oc));
      if (oc.tipo === "economia" && oc.sentido === "resgate") row.resgateEconomias += oc.valor;
    }
    saldo += row.entradas - row.saidas - row.diarios - row.economias - row.cartao;
    // Dia futuro sem gasto real registrado: debita a previsão do saldo projetado
    // (o usuário repreenche dia a dia; ao chegar, o dia passa a valer o real).
    if (previsao > 0 && iso > hoje && row.diarios === 0) saldo -= previsao;
    row.saldo = saldo;
    rows.push(row);
    saldoPorDia.set(iso, saldo);
  }
  return { from, to: toISO_, rows, saldoPorDia };
}

// Agrupa o ledger em meses (ordem cronológica).
export function groupByMonth(ledger: Ledger): MonthData[] {
  const months: MonthData[] = [];
  const base = parseISO(ledger.from);
  let atual: MonthData | null = null;

  ledger.rows.forEach((r, i) => {
    const d = addDays(base, i);
    const ano = d.getFullYear();
    const mes = d.getMonth();
    if (!atual || atual.ano !== ano || atual.mes !== mes) {
      atual = {
        ano,
        mes,
        rows: [],
        total: { entradas: 0, saidas: 0, diarios: 0, economias: 0, resgateEconomias: 0, cartao: 0, saldo: 0 },
      };
      months.push(atual);
    }
    const m = atual as MonthData;
    m.rows.push(r);
    m.total.entradas += r.entradas;
    m.total.saidas += r.saidas;
    m.total.diarios += r.diarios;
    m.total.economias += r.economias;
    m.total.resgateEconomias += r.resgateEconomias;
    m.total.cartao += r.cartao;
    m.total.saldo = r.saldo;
  });

  return months;
}

// Resumo de um mês para /totais: soma por tipo e ocorrências individuais, numa
// única expansão de recorrências (sem montar o ledger dia a dia). `economias`
// é líquida (aporte +, resgate −), igual ao ledger.
export function resumoDoMes(
  entries: Entry[],
  fromISO: string,
  toISO_: string,
): {
  total: { entradas: number; saidas: number; diarios: number; economias: number; cartao: number };
  movimentos: Ocorrencia[];
} {
  const total = { entradas: 0, saidas: 0, diarios: 0, economias: 0, cartao: 0 };
  const movimentos: Ocorrencia[] = [];
  for (const entry of entries) {
    for (const oc of occurrencesOf(entry, fromISO, toISO_)) {
      movimentos.push(oc);
      const v = oc.tipo === "economia" && oc.sentido === "resgate" ? -oc.valor : oc.valor;
      if (oc.tipo === "entrada") total.entradas += v;
      else if (oc.tipo === "saida") total.saidas += v;
      else if (oc.tipo === "diario") total.diarios += v;
      else if (oc.tipo === "economia") total.economias += v;
      else total.cartao += v;
    }
  }
  movimentos.sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0));
  return { total, movimentos };
}

// ---------------------------------------------------------------------------
// Projeção (horizonte): dias × meses a partir de `fromISO`
// ---------------------------------------------------------------------------

export function projectHorizonte(
  entries: Entry[],
  settings: Settings,
  fromISO_: string,
  meses = 12,
  maxDias = 28,
  previsao = 0,
): {
  meses: string[];
  dias: number[];
  matriz: number[][];
  diasPorMes: number[];
  anoMes: { ano: number; mes: number }[];
} {
  const from = parseISO(fromISO_);
  const startAno = from.getFullYear();
  const startMes = from.getMonth();

  const mesesLabels: string[] = [];
  const mesRef: { ano: number; mes: number }[] = [];
  for (let i = 0; i < meses; i++) {
    const total = startMes + i;
    const ano = startAno + Math.floor(total / 12);
    const mes = ((total % 12) + 12) % 12;
    mesesLabels.push(`${MESES[mes]}/${String(ano).slice(2)}`);
    mesRef.push({ ano, mes });
  }

  const last = mesRef[mesRef.length - 1];
  const lastDay = Math.min(maxDias, daysInMonth(last.ano, last.mes));
  const endISO = toISO(new Date(last.ano, last.mes, lastDay));
  const ledger = buildLedger(entries, settings, endISO, undefined, previsao);

  const dias = Array.from({ length: maxDias }, (_, i) => i + 1);
  const matriz: number[][] = dias.map(() => Array(meses).fill(0));
  const preenchido: boolean[][] = dias.map(() => Array(meses).fill(false));

  // Mapeia o saldo de cada fim de dia para (dia-1, índice do mês)
  mesRef.forEach((ref, mi) => {
    for (let dia = 1; dia <= maxDias; dia++) {
      const iso = toISO(new Date(ref.ano, ref.mes, dia));
      const saldo = ledger.saldoPorDia.get(iso);
      if (saldo !== undefined) {
        matriz[dia - 1][mi] = Math.round(saldo);
        preenchido[dia - 1][mi] = true;
      }
    }
  });

  // Dias antes do início do ledger (só no 1º mês) e dias além do último dia do mês
  // usam o último saldo conhecido para trás/frente, respeitando o saldo inicial.
  const diaRef = from.getDate();
  for (let di = 0; di < maxDias; di++) {
    const diaDoMes = di + 1;
    for (let mi = 0; mi < meses; mi++) {
      if (!preenchido[di][mi]) {
        // busca o saldo mais recente conhecido anteriormente; senão, saldo inicial
        let saldo = settings.saldoInicial;
        if (mi === 0 && diaDoMes >= diaRef && ledger.rows.length > 0) {
          // dia além do último dia do mês atual: usa o último saldo do mês
          for (let d2 = di; d2 >= 0; d2--) {
            if (preenchido[d2][mi]) {
              saldo = matriz[d2][mi];
              break;
            }
          }
        } else if (mi === 0) {
          saldo = settings.saldoInicial; // antes da data de referência
        } else {
          for (let d2 = di; d2 >= 0; d2--) {
            if (preenchido[d2][mi]) {
              saldo = matriz[d2][mi];
              break;
            }
          }
        }
        matriz[di][mi] = Math.round(saldo);
      }
    }
  }

  const diasPorMes = mesRef.map((r) => daysInMonth(r.ano, r.mes));

  return { meses: mesesLabels, dias, matriz, diasPorMes, anoMes: mesRef };
}

// ---------------------------------------------------------------------------
// Resumo de hoje
// ---------------------------------------------------------------------------

export function todaySummary(entries: Entry[], settings: Settings): {
  iso: string;
  saldoDia: number;
  saldoAcumulado: number;
  movimentos: Ocorrencia[];
} {
  const iso = todayISO();
  const movimentos = entries.flatMap((e) => occurrencesOf(e, iso, iso));
  const ledger = buildLedger(entries, settings, iso);
  const ultimo = ledger.rows[ledger.rows.length - 1];
  const saldoDia = movimentos.reduce((a, m) => a + (m.tipo === "entrada" ? m.valor : -m.valor), 0);
  return { iso, saldoDia, saldoAcumulado: ultimo?.saldo ?? settings.saldoInicial, movimentos };
}

// ---------------------------------------------------------------------------
// Atalho: banco → ledger até uma data
// ---------------------------------------------------------------------------

export function ledgerFor(db: DB, toISO_: string, fromISO_?: string): Ledger {
  return buildLedger(
    db.entries,
    db.settings,
    toISO_,
    fromISO_,
    previsaoDiaria(db.gastosVariaveis, db.settings.diasPrevisao),
  );
}

// ---------------------------------------------------------------------------
// Caixinhas: saldo (valor inicial + rendimentos manuais + aportes − resgates).
// ---------------------------------------------------------------------------

const mesDe = (iso: string) => iso.slice(0, 7);

// "YYYY-MM" do mês seguinte.
export function proxMes(ym: string): string {
  const [a, m] = ym.split("-").map(Number);
  const total = a * 12 + m; // m é 1-12; +1 vira o próximo
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

const arredondar2 = (v: number) => Math.round(v * 100) / 100;

// Soma dos rendimentos de uma caixinha com mês anterior a `ym` (exclusivo).
function rendimentosAte(cx: DB["caixinhas"][number], ymExclusivo: string): number {
  let total = 0;
  for (const [mes, valor] of Object.entries(cx.rendimentos ?? {})) {
    if (mes < ymExclusivo) total += valor;
  }
  return total;
}

export function saldoAtualCaixinha(db: DB, caixinhaId: string, ateISO: string): number {
  const cx = db.caixinhas.find((c) => c.id === caixinhaId);
  // o rendimento manual do mês M só entra no saldo a partir de M+1,
  // então contam apenas os meses anteriores ao mês de `ateISO`.
  let saldo = (cx?.valorInicial ?? 0) + (cx ? rendimentosAte(cx, mesDe(ateISO)) : 0);
  for (const entry of db.entries) {
    if (entry.tipo !== "economia" || entry.caixinhaId !== caixinhaId) continue;
    for (const oc of occurrencesOf(entry, "0000-01-01", ateISO)) {
      saldo += oc.sentido === "resgate" ? -oc.valor : oc.valor;
    }
  }
  return saldo;
}

// Montante da caixinha no último dia do mês "YYYY-MM": valor inicial +
// rendimentos manuais dos meses anteriores + aportes − resgates até o fim do mês.
// Não inclui rendimento do próprio mês (nem projeções).
function montanteFimMes(db: DB, cx: DB["caixinhas"][number], ym: string): number {
  const [a, m] = ym.split("-").map(Number);
  return saldoAtualCaixinha(db, cx.id, toISO(new Date(a, m, 0)));
}

export type StatusRendimento = "manual" | "pendente" | "vigente" | "futuro" | null;

// Projeção de um mês futuro com juros sobre juros:
// r_m = (montante_m + rendimentos_projetados_anteriores) × taxa.
// A semente é o rendimento do mês anterior ao início da cadeia: se o mês
// vigente fecha o período, vale o mês inteiro (montante × taxa), pois não há
// input manual para ele.
function projecaoFutura(
  db: DB,
  cx: DB["caixinhas"][number],
  mesSel: string,
  mesCorrente: string,
  taxa: number,
  inicio: string,
): { rendimento: number; creditos: number } {
  const base = inicio > mesCorrente ? inicio : mesCorrente;
  // rendimentos já creditados antes de mesSel (entram no saldo exibido)
  let creditos =
    base === mesCorrente ? arredondar2((montanteFimMes(db, cx, mesCorrente) * taxa) / 100) : 0;
  const primeiro = base === mesCorrente ? proxMes(mesCorrente) : base;
  for (let m = primeiro; m < mesSel; m = proxMes(m)) {
    creditos = arredondar2(creditos + arredondar2(((montanteFimMes(db, cx, m) + creditos) * taxa) / 100));
  }
  const rendimento = arredondar2(((montanteFimMes(db, cx, mesSel) + creditos) * taxa) / 100);
  return { rendimento, creditos };
}

// Rendimento do mês selecionado, dividido por janela temporal:
// - mês passado: só o input manual (ou "pendente" quando não informado);
// - mês vigente: projeção proporcional aos dias decorridos;
// - meses futuros: juros sobre juros, encadeados mês a mês.
export function rendimentoDoMes(
  db: DB,
  cx: DB["caixinhas"][number],
  mesSel: string,
  hojeISO_: string,
): { valor: number; status: StatusRendimento } {
  const mesCorrente = mesDe(hojeISO_);
  const taxa = cx.taxaMensal ?? 0;

  if (mesSel < mesCorrente) {
    const manual = cx.rendimentos?.[mesSel];
    return manual !== undefined && manual !== null
      ? { valor: manual, status: "manual" }
      : { valor: 0, status: "pendente" };
  }

  // caixinha antiga sem âncora: projeta a partir do mês corrente, sem inventar
  // histórico de meses passados.
  const inicio = cx.rendimentoInicio ?? mesCorrente;
  if (!(taxa > 0) || mesSel < inicio) return { valor: 0, status: null };

  if (mesSel === mesCorrente) {
    // mês vigente: saldo de hoje × taxa × (dias decorridos ÷ dias do mês)
    const [ano, mes1] = mesCorrente.split("-").map(Number);
    const diasNoMes = new Date(ano, mes1, 0).getDate();
    const diaHoje = Math.min(Number(hojeISO_.slice(8, 10)), diasNoMes);
    const saldoHoje = saldoAtualCaixinha(db, cx.id, hojeISO_);
    return { valor: arredondar2(saldoHoje * (taxa / 100) * (diaHoje / diasNoMes)), status: "vigente" };
  }

  return { valor: projecaoFutura(db, cx, mesSel, mesCorrente, taxa, inicio).rendimento, status: "futuro" };
}

// Saldo exibido do mês: montante (valor inicial + manuais + aportes/resgates)
// mais os rendimentos já creditados. Nos meses passados/vigente, os manuais já
// entram em `saldoAtualCaixinha` (o rendimento do mês M agrega ao mês M+1);
// nos meses futuros entram os rendimentos projetados encadeados.
export function saldoExibicaoMes(
  db: DB,
  cx: DB["caixinhas"][number],
  mesSel: string,
  hojeISO_: string,
): number {
  const mesCorrente = mesDe(hojeISO_);
  const montante = montanteFimMes(db, cx, mesSel);
  if (mesSel <= mesCorrente) return arredondar2(montante);

  const taxa = cx.taxaMensal ?? 0;
  const inicio = cx.rendimentoInicio ?? mesCorrente;
  if (!(taxa > 0) || mesSel < inicio) return arredondar2(montante);

  return arredondar2(montante + projecaoFutura(db, cx, mesSel, mesCorrente, taxa, inicio).creditos);
}
