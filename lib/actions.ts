"use server";

import { revalidatePath } from "next/cache";
import { readDb, writeDb } from "./db";
import { occurrenceAt, occurrencesOf, scheduleIndex, saldoAtualCaixinha, shiftISO, todayISO } from "./calc";
import { corTag } from "./data";
import type { Caixinha, DB, Entry, FimRecorrencia, GastoVariavel, Recorrencia, SentidoEconomia, TipoLancamento, TipoRecorrencia } from "./types";

const TIPOS: TipoLancamento[] = ["entrada", "saida", "diario", "economia", "cartao"];
const TIPOS_REC: TipoRecorrencia[] = ["unica", "diaria", "semanal", "mensal", "anual"];

// "1.234,56" ou "1234.56" -> 1234.56
function parseValor(raw: string): number {
  const s = (raw ?? "").trim();
  if (!s) return NaN;
  const semMilhar = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
  return Number(semMilhar);
}

function revalidateAll() {
  for (const p of ["/", "/saldos", "/totais", "/horizonte", "/hoje", "/tags", "/caixinhas", "/menu", "/menu/entradas", "/configuracoes", "/orcamento"]) {
    revalidatePath(p);
  }
}

// Valida se o resgate cabe no saldo disponível na data.
function resgateCabe(db: DB, caixinhaId: string, dataISO: string, valor: number): boolean {
  return valor <= saldoAtualCaixinha(db, caixinhaId, dataISO) + 1e-9;
}

// Valida e monta os campos de um lançamento a partir do formulário.
function parseEntryFields(formData: FormData):
  | Pick<Entry, "descricao" | "valor" | "tipo" | "tag" | "recorrencia" | "caixinhaId" | "sentido">
  | null {
  const descricao = String(formData.get("descricao") ?? "").trim();
  const valor = parseValor(String(formData.get("valor") ?? ""));
  const tipo = String(formData.get("tipo") ?? "") as TipoLancamento;
  const tag = String(formData.get("tag") ?? "").trim() || undefined;
  const caixinhaId = String(formData.get("caixinhaId") ?? "").trim() || undefined;
  const sentidoRaw = String(formData.get("sentido") ?? "").trim();
  const sentido: SentidoEconomia = sentidoRaw === "resgate" ? "resgate" : "aporte";

  const recTipo = String(formData.get("recTipo") ?? "") as TipoRecorrencia;
  const intervalo = Math.max(1, Number(formData.get("intervalo") ?? 1) || 1);
  const inicio = String(formData.get("inicio") ?? "").trim();
  const diaDoMesRaw = String(formData.get("diaDoMes") ?? "").trim();

  const fimTipo = String(formData.get("fimTipo") ?? "infinita");
  const parcelas = Number(formData.get("parcelas") ?? 0);
  const fimData = String(formData.get("fimData") ?? "").trim();

  if (!descricao || !Number.isFinite(valor) || valor <= 0) return null;
  if (!TIPOS.includes(tipo)) return null;
  if (!TIPOS_REC.includes(recTipo)) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(inicio)) return null;
  // toda economia pertence a uma caixinha existente
  if (tipo === "economia" && !caixinhaId) return null;

  let fim: FimRecorrencia = { tipo: "infinita" };
  if (fimTipo === "parcelas") {
    if (!Number.isFinite(parcelas) || parcelas < 1) return null;
    fim = { tipo: "parcelas", parcelas: Math.floor(parcelas) };
  } else if (fimTipo === "data") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fimData)) return null;
    fim = { tipo: "data", data: fimData };
  }

  const recorrencia: Recorrencia = { tipo: recTipo, intervalo, inicio, fim };
  if (recTipo === "mensal" && diaDoMesRaw) {
    const dia = Number(diaDoMesRaw);
    if (Number.isFinite(dia) && dia >= 1 && dia <= 31) recorrencia.diaDoMes = Math.floor(dia);
  }

  return {
    descricao,
    valor,
    tipo,
    tag,
    recorrencia,
    caixinhaId: tipo === "economia" ? caixinhaId : undefined,
    sentido: tipo === "economia" ? sentido : undefined,
  };
}

export async function createEntry(formData: FormData): Promise<void> {
  const fields = parseEntryFields(formData);
  if (!fields) return;

  const entry: Entry = {
    id: `lanc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ...fields,
  };

  const db = await readDb();
  if (entry.tipo === "economia") {
    if (!db.caixinhas.some((c) => c.id === entry.caixinhaId)) return;
    if (entry.sentido === "resgate" && !resgateCabe(db, entry.caixinhaId!, entry.recorrencia.inicio, entry.valor)) {
      return;
    }
  }
  db.entries.push(entry);
  await writeDb(db);
  revalidateAll();
}

// Edita um lançamento existente (mantém o id; reescreve os campos do form).
export async function updateEntry(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const fields = parseEntryFields(formData);
  if (!fields) return;

  const db = await readDb();
  const i = db.entries.findIndex((e) => e.id === id);
  if (i === -1) return;
  if (fields.tipo === "economia") {
    if (!db.caixinhas.some((c) => c.id === fields.caixinhaId)) return;
    if (fields.sentido === "resgate") {
      // valida considerando o próprio lançamento (que será reescrito)
      const outros: DB = { ...db, entries: db.entries.filter((e) => e.id !== id) };
      if (!resgateCabe(outros, fields.caixinhaId!, fields.recorrencia.inicio, fields.valor)) return;
    }
  }
  // preserva exceções (ocorrências já excluídas pontualmente) do lançamento original
  const anteriores = db.entries[i].recorrencia.excecoes;
  const recorrencia = { ...fields.recorrencia, excecoes: anteriores };
  db.entries[i] = { ...db.entries[i], ...fields, recorrencia };
  await writeDb(db);
  revalidateAll();
}

function novoId(): string {
  return `lanc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

// Cabeça: as `idx` ocorrências iniciais da agenda (idx >= 1). Com apenas 1
// ocorrência vira lançamento único; com mais, entrada parcelada de `idx`.
function recorrenciaCabeca(rec: Recorrencia, idx: number, dataISO: string): Recorrencia {
  const excecoes = (rec.excecoes ?? []).filter((d) => d < dataISO);
  const base: Recorrencia = { ...rec, excecoes: excecoes.length ? excecoes : undefined };
  return idx === 1
    ? { ...base, tipo: "unica", fim: { tipo: "infinita" } }
    : { ...base, fim: { tipo: "parcelas", parcelas: idx } };
}

// Cauda: tudo a partir da ocorrência seguinte a `idx` (idx = posição do nó
// excluído). Mantém o término original (infinita, data) ou ajusta a contagem
// restante (parcelas). Retorna null quando não sobra nenhuma ocorrência.
function recorrenciaCauda(rec: Recorrencia, idx: number, dataISO: string): Recorrencia | null {
  if (rec.tipo === "unica") return null;
  const inicioCauda = occurrenceAt(rec, idx + 1);
  const excecoes = (rec.excecoes ?? []).filter((d) => d > dataISO);
  const excecoesOpt = excecoes.length ? excecoes : undefined;

  if (rec.fim.tipo === "parcelas") {
    const restantes = rec.fim.parcelas - idx - 1;
    if (restantes <= 0) return null;
    if (restantes === 1) {
      return { ...rec, tipo: "unica", inicio: inicioCauda, excecoes: excecoesOpt, fim: { tipo: "infinita" } };
    }
    return { ...rec, inicio: inicioCauda, excecoes: excecoesOpt, fim: { tipo: "parcelas", parcelas: restantes } };
  }
  if (rec.fim.tipo === "data") {
    if (inicioCauda > rec.fim.data) return null;
    return { ...rec, inicio: inicioCauda, excecoes: excecoesOpt, fim: rec.fim };
  }
  // infinita
  return { ...rec, inicio: inicioCauda, excecoes: excecoesOpt, fim: { tipo: "infinita" } };
}

// Índice da ocorrência na agenda (0 = início) ou -1 se a data não pertence.
function indiceDaOcorrencia(rec: Recorrencia, dataISO: string): number {
  if (rec.tipo === "unica") return rec.inicio === dataISO ? 0 : -1;
  return scheduleIndex(rec, dataISO);
}

// Exclui apenas a ocorrência de `dataISO`. Divide a série em dois lançamentos
// independentes: a cabeça (ocorrências anteriores) e a cauda (posteriores).
export async function deleteOccurrence(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  const dataISO = String(formData.get("data") ?? "").trim();
  if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(dataISO)) return;

  const db = await readDb();
  const i = db.entries.findIndex((e) => e.id === id);
  if (i === -1) return;
  const entry = db.entries[i];
  const rec = entry.recorrencia;
  const idx = indiceDaOcorrencia(rec, dataISO);
  if (idx < 0) return;

  const cauda = recorrenciaCauda(rec, idx, dataISO);

  if (idx === 0) {
    // Nada antes do nó: o registro original some e sobra só a cauda.
    db.entries.splice(i, 1);
  } else {
    db.entries[i] = { ...entry, recorrencia: recorrenciaCabeca(rec, idx, dataISO) };
  }
  if (cauda) db.entries.push({ ...entry, id: novoId(), recorrencia: cauda });

  await writeDb(db);
  revalidateAll();
}

// Exclui a ocorrência de `dataISO` e todas as seguintes. O trecho anterior vira
// uma entrada parcelada (ou única, se sobrar só a origem). Se não houver
// ocorrências anteriores, remove o lançamento inteiro do banco.
export async function deleteOccurrenceAndFuture(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  const dataISO = String(formData.get("data") ?? "").trim();
  if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(dataISO)) return;

  const db = await readDb();
  const i = db.entries.findIndex((e) => e.id === id);
  if (i === -1) return;
  const entry = db.entries[i];
  const rec = entry.recorrencia;
  const idx = indiceDaOcorrencia(rec, dataISO);
  if (idx < 0) return;

  if (idx === 0) {
    db.entries.splice(i, 1);
  } else {
    db.entries[i] = { ...entry, recorrencia: recorrenciaCabeca(rec, idx, dataISO) };
  }

  await writeDb(db);
  revalidateAll();
}

export async function deleteEntry(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const db = await readDb();
  db.entries = db.entries.filter((e) => e.id !== id);
  await writeDb(db);
  revalidateAll();
}

export async function updateSettings(formData: FormData): Promise<void> {
  const db = await readDb();
  const settings = { ...db.settings };

  // cada formulário envia só os campos que edita
  const saldoRaw = formData.get("saldoInicial");
  if (saldoRaw !== null) {
    const saldoInicial = parseValor(String(saldoRaw));
    const dataReferencia = String(formData.get("dataReferencia") ?? "").trim();
    if (!Number.isFinite(saldoInicial) || !/^\d{4}-\d{2}-\d{2}$/.test(dataReferencia)) return;
    settings.saldoInicial = saldoInicial;
    settings.dataReferencia = dataReferencia;
  }

  const clampFonte = (v: number) => Math.min(24, Math.max(11, Math.round(v * 2) / 2));
  const fontSizeRaw = formData.get("fontSize");
  if (fontSizeRaw !== null) {
    const fontSize = Number(fontSizeRaw);
    if (!Number.isFinite(fontSize)) return;
    settings.fontSize = clampFonte(fontSize);
  }

  const fontSizeMobileRaw = formData.get("fontSizeMobile");
  if (fontSizeMobileRaw !== null) {
    const fontSizeMobile = Number(fontSizeMobileRaw);
    if (!Number.isFinite(fontSizeMobile)) return;
    settings.fontSizeMobile = clampFonte(fontSizeMobile);
  }

  const limiteRaw = formData.get("limiteAmarelo");
  if (limiteRaw !== null) {
    const limite = parseValor(String(limiteRaw));
    if (!Number.isFinite(limite) || limite < 0) return;
    settings.limiteAmarelo = limite;
  }

  const diasRaw = formData.get("diasPrevisao");
  if (diasRaw !== null) {
    const dias = Number(diasRaw);
    if (!Number.isFinite(dias) || dias < 1) return;
    settings.diasPrevisao = Math.min(366, Math.round(dias));
  }

  db.settings = settings;
  await writeDb(db);
  revalidateAll();
}

// Apaga todos os lançamentos (mantém configurações, gastos variáveis e perfil).
export async function clearEntries(): Promise<void> {
  const db = await readDb();
  db.entries = [];
  await writeDb(db);
  revalidateAll();
}

// --- Perfil ----------------------------------------------------------------

const AVATAR_MAX_CHARS = 600_000; // ~440 KB em base64

export async function updatePerfil(formData: FormData): Promise<void> {
  const db = await readDb();
  const nome = String(formData.get("nome") ?? "").trim();
  const bio = String(formData.get("bio") ?? "").trim();
  const objetivos = String(formData.get("objetivos") ?? "").trim();
  const avatarRaw = String(formData.get("avatar") ?? "").trim();

  if (!nome) return;

  const avatar = avatarRaw.startsWith("data:image/") ? avatarRaw : "";
  if (avatar.length > AVATAR_MAX_CHARS) return;

  db.perfil = {
    nome,
    bio: bio || undefined,
    objetivos: objetivos || undefined,
    avatar: avatar || undefined,
  };
  await writeDb(db);
  revalidateAll();
}

// --- Gastos variáveis mensais (base da previsão diária) ---------------------

function parseGastoFields(formData: FormData): Pick<GastoVariavel, "descricao" | "valor" | "tag"> | null {
  const descricao = String(formData.get("descricao") ?? "").trim();
  const valor = parseValor(String(formData.get("valor") ?? ""));
  const tag = String(formData.get("tag") ?? "").trim() || undefined;
  if (!descricao || !Number.isFinite(valor) || valor <= 0) return null;
  return { descricao, valor, tag };
}

export async function createGastoVariavel(formData: FormData): Promise<void> {
  const fields = parseGastoFields(formData);
  if (!fields) return;
  const db = await readDb();
  db.gastosVariaveis.push({
    id: `gv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ...fields,
  });
  await writeDb(db);
  revalidateAll();
}

export async function updateGastoVariavel(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const fields = parseGastoFields(formData);
  if (!fields) return;
  const db = await readDb();
  const i = db.gastosVariaveis.findIndex((g) => g.id === id);
  if (i === -1) return;
  db.gastosVariaveis[i] = { ...db.gastosVariaveis[i], ...fields };
  await writeDb(db);
  revalidateAll();
}

export async function deleteGastoVariavel(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "");
  if (!id) return;
  const db = await readDb();
  db.gastosVariaveis = db.gastosVariaveis.filter((g) => g.id !== id);
  await writeDb(db);
  revalidateAll();
}

// --- Tags ------------------------------------------------------------------

export async function createTag(formData: FormData): Promise<void> {
  const nome = String(formData.get("nome") ?? "").trim();
  if (!nome) return;
  const corRaw = String(formData.get("cor") ?? "").trim();
  const cor = /^#[0-9a-fA-F]{6}$/.test(corRaw) ? corRaw : corTag(nome);

  const db = await readDb();
  if (db.tags.some((t) => t.nome.toLowerCase() === nome.toLowerCase())) return;
  db.tags.push({ nome, cor });
  await writeDb(db);
  revalidateAll();
}

// Renomeia/recolore uma tag e propaga o novo nome em tudo que a usava.
export async function updateTag(formData: FormData): Promise<void> {
  const nomeOriginal = String(formData.get("nomeOriginal") ?? "").trim();
  const nome = String(formData.get("nome") ?? "").trim();
  if (!nomeOriginal || !nome) return;
  const corRaw = String(formData.get("cor") ?? "").trim();

  const db = await readDb();
  const i = db.tags.findIndex((t) => t.nome === nomeOriginal);
  if (i === -1) return;
  // colisão com outra tag existente
  if (db.tags.some((t, j) => j !== i && t.nome.toLowerCase() === nome.toLowerCase())) return;

  const cor = /^#[0-9a-fA-F]{6}$/.test(corRaw) ? corRaw : db.tags[i].cor;
  db.tags[i] = { nome, cor };
  if (nome !== nomeOriginal) {
    db.entries = db.entries.map((e) => (e.tag === nomeOriginal ? { ...e, tag: nome } : e));
    db.gastosVariaveis = db.gastosVariaveis.map((g) =>
      g.tag === nomeOriginal ? { ...g, tag: nome } : g,
    );
  }
  await writeDb(db);
  revalidateAll();
}

// Exclui a tag e desassocia lançamentos/gastos variáveis que a usavam.
export async function deleteTag(formData: FormData): Promise<void> {
  const nome = String(formData.get("nome") ?? "").trim();
  if (!nome) return;
  const db = await readDb();
  db.tags = db.tags.filter((t) => t.nome !== nome);
  db.entries = db.entries.map((e) => (e.tag === nome ? { ...e, tag: undefined } : e));
  db.gastosVariaveis = db.gastosVariaveis.map((g) => (g.tag === nome ? { ...g, tag: undefined } : g));
  await writeDb(db);
  revalidateAll();
}

// --- Caixinhas -------------------------------------------------------------

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function parseCaixinhaFields(formData: FormData): {
  nome: string;
  meta?: number;
  dataAlvo?: string;
  valorInicial?: number;
  taxaMensal?: number;
  taxaAnual?: number;
} | null {
  const nome = String(formData.get("nome") ?? "").trim();
  if (!nome) return null;
  const metaRaw = String(formData.get("meta") ?? "").trim();
  const meta = metaRaw ? parseValor(metaRaw) : undefined;
  if (meta !== undefined && (!Number.isFinite(meta) || meta <= 0)) return null;
  const dataAlvoRaw = String(formData.get("dataAlvo") ?? "").trim();
  if (dataAlvoRaw && !ISO_DATE.test(dataAlvoRaw)) return null;

  // valor inicial e taxas são opcionais; vazio = ausente
  const valorInicialRaw = String(formData.get("valorInicial") ?? "").trim();
  const valorInicial = valorInicialRaw ? parseValor(valorInicialRaw) : undefined;
  if (valorInicial !== undefined && (!Number.isFinite(valorInicial) || valorInicial < 0)) return null;
  const taxaMensalRaw = String(formData.get("taxaMensal") ?? "").trim();
  const taxaMensal = taxaMensalRaw ? parseValor(taxaMensalRaw) : undefined;
  if (taxaMensal !== undefined && (!Number.isFinite(taxaMensal) || taxaMensal < 0)) return null;
  const taxaAnualRaw = String(formData.get("taxaAnual") ?? "").trim();
  const taxaAnual = taxaAnualRaw ? parseValor(taxaAnualRaw) : undefined;
  if (taxaAnual !== undefined && (!Number.isFinite(taxaAnual) || taxaAnual < 0)) return null;

  return { nome, meta, dataAlvo: dataAlvoRaw || undefined, valorInicial, taxaMensal, taxaAnual };
}

const mesAtual = () => todayISO().slice(0, 7);

export async function createCaixinha(formData: FormData): Promise<void> {
  const fields = parseCaixinhaFields(formData);
  if (!fields) return;
  const db = await readDb();
  const caixinha: Caixinha = {
    id: `cx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    ...fields,
    // o primeiro rendimento só consolida no fechamento do mês de criação
    rendimentoInicio: mesAtual(),
  };
  db.caixinhas.push(caixinha);
  await writeDb(db);
  revalidateAll();
}

// Ajuste manual do rendimento de um mês já fechado. O valor informado nunca é
// sobrescrito automaticamente; deixar em branco remove o registro do mês
// (volta a ficar "pendente" e editável).
export async function editarRendimento(formData: FormData): Promise<void> {
  const id = String(formData.get("caixinhaId") ?? "").trim();
  const mes = String(formData.get("mes") ?? "").trim();
  if (!id || !/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)) return;
  if (mes >= mesAtual()) return; // vigente/futuro: apenas projeção, sem edição

  const valorRaw = String(formData.get("valor") ?? "").trim();
  let valor: number | null = null;
  if (valorRaw) {
    const parsed = parseValor(valorRaw);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    valor = Math.round(parsed * 100) / 100;
  }

  const db = await readDb();
  const cx = db.caixinhas.find((c) => c.id === id);
  if (!cx) return;
  const rendimentos = { ...(cx.rendimentos ?? {}) };
  if (valor === null) delete rendimentos[mes];
  else rendimentos[mes] = valor;
  cx.rendimentos = rendimentos;
  await writeDb(db);
  revalidateAll();
}

export async function updateCaixinha(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return;
  const fields = parseCaixinhaFields(formData);
  if (!fields) return;
  const db = await readDb();
  const i = db.caixinhas.findIndex((c) => c.id === id);
  if (i === -1) return;
  db.caixinhas[i] = { ...db.caixinhas[i], ...fields };
  await writeDb(db);
  revalidateAll();
}

// Exclui a caixinha: trunca aportes recorrentes vinculados (para não gerar
// ocorrências futuras) e, se houver saldo, lança um resgate do total hoje.
export async function deleteCaixinha(formData: FormData): Promise<void> {
  const id = String(formData.get("id") ?? "").trim();
  if (!id) return;
  const db = await readDb();
  if (!db.caixinhas.some((c) => c.id === id)) return;

  const hoje = todayISO();
  const ontem = shiftISO(hoje, -1);
  // só o que passou pelo caixa (aportes − resgates): valor inicial e rendimentos
  // nunca foram debitados/creditados no fluxo diário, então não viram resgate.
  let saldoAtual = 0;
  for (const e of db.entries) {
    if (e.tipo !== "economia" || e.caixinhaId !== id) continue;
    for (const oc of occurrencesOf(e, "0000-01-01", hoje)) {
      saldoAtual += oc.sentido === "resgate" ? -oc.valor : oc.valor;
    }
  }

  // corta recorrências futuras de aporte vinculadas à caixinha
  db.entries = db.entries.flatMap((e): Entry[] => {
    if (e.tipo !== "economia" || e.caixinhaId !== id) return [e];
    if (e.recorrencia.tipo === "unica") return [e]; // histórico (resgates/aportes avulsos)
    if (e.recorrencia.inicio > ontem) return []; // nada ocorreu ainda: remove
    return [{ ...e, recorrencia: { ...e.recorrencia, fim: { tipo: "data", data: ontem } } }];
  });

  // saldo remanescente vira um resgate "resgate total" no dia de hoje (histórico)
  if (saldoAtual > 0) {
    db.entries.push({
      id: `lanc_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      descricao: "resgate total",
      valor: saldoAtual,
      tipo: "economia",
      caixinhaId: id,
      sentido: "resgate",
      recorrencia: { tipo: "unica", intervalo: 1, inicio: hoje, fim: { tipo: "infinita" } },
    });
  }

  db.caixinhas = db.caixinhas.filter((c) => c.id !== id);
  await writeDb(db);
  revalidateAll();
}
