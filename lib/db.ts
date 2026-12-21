import "server-only";
import { cache } from "react";
import type { InStatement } from "@libsql/client";
import type { DB, Entry, Recorrencia } from "./types";
import { TAGS, corTag } from "./data";
import { ensureSchema, getClient } from "./turso";
import { usuarioDaSessao } from "./auth";
import { UnauthorizedError } from "./errors";

// Banco de dados online (Turso/libSQL). Cada usuário tem as próprias linhas,
// separadas pela coluna `user_id`. A sessão atual é resolvida aqui mesmo, então
// readDb/writeDb mantêm a mesma assinatura para o resto do app.

// Id do usuário da sessão. As páginas são protegidas pelo layout (requireUser);
// aqui o erro serve de salvaguarda e vira 401 nas rotas de API.
async function currentUserId(): Promise<string> {
  const user = await usuarioDaSessao();
  if (!user) throw new UnauthorizedError();
  return user.id;
}

// Seed inicial de uma conta nova: os mesmos números que estavam mockados.
// Saldo inicial de R$ 4.000 a partir de 01/01/2026.
const DEFAULT_DB: DB = {
  version: 1,
  settings: { saldoInicial: 4000, dataReferencia: "2026-01-01", fontSize: 14, fontSizeMobile: 14, limiteAmarelo: 600, diasPrevisao: 30 },
  entries: [
    {
      id: "seed_salario",
      descricao: "salário",
      valor: 6317.23,
      tipo: "entrada",
      tag: "salário",
      recorrencia: { tipo: "mensal", intervalo: 1, inicio: "2026-01-05", diaDoMes: 5, fim: { tipo: "infinita" } },
    },
    {
      id: "seed_fixa_1200",
      descricao: "despesa fixa",
      valor: 1200,
      tipo: "saida",
      tag: "boletos",
      recorrencia: { tipo: "mensal", intervalo: 1, inicio: "2026-01-06", diaDoMes: 6, fim: { tipo: "infinita" } },
    },
    {
      id: "seed_fixa_850",
      descricao: "despesa fixa",
      valor: 850.59,
      tipo: "saida",
      tag: "boletos",
      recorrencia: { tipo: "mensal", intervalo: 1, inicio: "2026-01-10", diaDoMes: 10, fim: { tipo: "infinita" } },
    },
    {
      id: "seed_fixa_845",
      descricao: "despesa fixa",
      valor: 845,
      tipo: "saida",
      tag: "boletos",
      recorrencia: { tipo: "mensal", intervalo: 1, inicio: "2026-01-15", diaDoMes: 15, fim: { tipo: "infinita" } },
    },
    {
      id: "seed_cartao",
      descricao: "fatura do cartão",
      valor: 1029.65,
      tipo: "cartao",
      tag: "cartão de crédito",
      recorrencia: { tipo: "mensal", intervalo: 1, inicio: "2026-01-08", diaDoMes: 8, fim: { tipo: "infinita" } },
    },
    {
      id: "seed_economia",
      descricao: "reserva mensal",
      valor: 500,
      tipo: "economia",
      tag: "reserva",
      caixinhaId: "cx_padrao",
      sentido: "aporte",
      recorrencia: { tipo: "mensal", intervalo: 1, inicio: "2026-01-25", diaDoMes: 25, fim: { tipo: "infinita" } },
    },
  ],
  gastosVariaveis: [
    { id: "gv_lazer", descricao: "lazer", valor: 200 },
    { id: "gv_mercado", descricao: "mercado", valor: 1000 },
    { id: "gv_gasolina", descricao: "gasolina", valor: 300 },
    { id: "gv_farmacia", descricao: "farmácia", valor: 100 },
    { id: "gv_unhas", descricao: "unhas", valor: 80 },
    { id: "gv_sobrancelha", descricao: "sobrancelha", valor: 80 },
    { id: "gv_cabelo", descricao: "cabelo", valor: 40 },
    { id: "gv_depilacao", descricao: "depilação", valor: 120 },
  ],
  tags: TAGS.map((t) => ({ nome: t.nome, cor: t.cor })),
  perfil: { nome: "Jean" },
  caixinhas: [{ id: "cx_padrao", nome: "economias" }],
};

function like(row: Record<string, unknown>, campo: string): unknown {
  return row[campo] ?? null;
}

// Carrega o banco do usuário da sessão. Se ainda não existir, cria a partir do
// seed padrão e devolve o mesmo DB recém-gravado.
// `cache` deduplica a leitura dentro do mesmo request (layout + página).
export const readDb = cache(async (): Promise<DB> => {
  const userId = await currentUserId();
  await ensureSchema();
  const client = getClient();

  const [settingsRes, entriesRes, tagsRes, caixinhasRes, gastosRes, perfilRes] = await Promise.all([
    client.execute({ sql: "SELECT * FROM settings WHERE user_id = ?", args: [userId] }),
    client.execute({ sql: "SELECT * FROM entries WHERE user_id = ? ORDER BY ord", args: [userId] }),
    client.execute({ sql: "SELECT * FROM tags WHERE user_id = ? ORDER BY rowid", args: [userId] }),
    client.execute({ sql: "SELECT * FROM caixinhas WHERE user_id = ? ORDER BY ord", args: [userId] }),
    client.execute({ sql: "SELECT * FROM gastos_variaveis WHERE user_id = ? ORDER BY ord", args: [userId] }),
    client.execute({ sql: "SELECT * FROM perfil WHERE user_id = ?", args: [userId] }),
  ]);

  // Conta nova: grava o seed e devolve.
  if (settingsRes.rows.length === 0) {
    const seed = structuredClone(DEFAULT_DB);
    await gravarDb(userId, seed);
    return seed;
  }

  const s = settingsRes.rows[0] as Record<string, unknown>;
  const p = perfilRes.rows[0] as Record<string, unknown> | undefined;

  const db: DB = {
    version: 1,
    // preferências novas em bancos antigos ganham default
    settings: {
      saldoInicial: Number(s.saldo_inicial),
      dataReferencia: String(s.data_referencia),
      fontSize: Number(s.font_size),
      fontSizeMobile:
        s.font_size_mobile === null || s.font_size_mobile === undefined
          ? Number(s.font_size)
          : Number(s.font_size_mobile),
      limiteAmarelo: Number(s.limite_amarelo),
      diasPrevisao: Number(s.dias_previsao),
    },
    entries: entriesRes.rows.map((r) => {
      const row = r as Record<string, unknown>;
      let recorrencia: Recorrencia;
      try {
        recorrencia = JSON.parse(String(row.recorrencia)) as Recorrencia;
      } catch {
        recorrencia = { tipo: "unica", intervalo: 1, inicio: new Date().toISOString().slice(0, 10), fim: { tipo: "infinita" } };
      }
      const entry: Entry = {
        id: String(row.id),
        descricao: String(row.descricao),
        valor: Number(row.valor),
        tipo: String(row.tipo) as Entry["tipo"],
        tag: (like(row, "tag") as string | null) ?? undefined,
        recorrencia,
        caixinhaId: (like(row, "caixinha_id") as string | null) ?? undefined,
        sentido: (like(row, "sentido") as Entry["sentido"] | null) ?? undefined,
      };
      return entry;
    }),
    tags: tagsRes.rows.map((r) => {
      const row = r as Record<string, unknown>;
      return { nome: String(row.nome), cor: String(row.cor) };
    }),
    caixinhas: caixinhasRes.rows.map((r) => {
      const row = r as Record<string, unknown>;
      const cx: DB["caixinhas"][number] = { id: String(row.id), nome: String(row.nome) };
      if (row.meta !== null && row.meta !== undefined) cx.meta = Number(row.meta);
      if (row.data_alvo) cx.dataAlvo = String(row.data_alvo);
      if (row.valor_inicial !== null && row.valor_inicial !== undefined) cx.valorInicial = Number(row.valor_inicial);
      if (row.taxa_mensal !== null && row.taxa_mensal !== undefined) cx.taxaMensal = Number(row.taxa_mensal);
      if (row.taxa_anual !== null && row.taxa_anual !== undefined) cx.taxaAnual = Number(row.taxa_anual);
      if (row.rendimento_inicio) cx.rendimentoInicio = String(row.rendimento_inicio);
      if (row.rendimentos) {
        try {
          cx.rendimentos = JSON.parse(String(row.rendimentos)) as Record<string, number>;
        } catch {
          cx.rendimentos = {};
        }
      }
      return cx;
    }),
    gastosVariaveis: gastosRes.rows.map((r) => {
      const row = r as Record<string, unknown>;
      const g: DB["gastosVariaveis"][number] = {
        id: String(row.id),
        descricao: String(row.descricao),
        valor: Number(row.valor),
      };
      const tag = like(row, "tag") as string | null;
      if (tag) g.tag = tag;
      return g;
    }),
    perfil: p
      ? {
          nome: String(p.nome),
          bio: (like(p, "bio") as string | null) ?? undefined,
          objetivos: (like(p, "objetivos") as string | null) ?? undefined,
          avatar: (like(p, "avatar") as string | null) ?? undefined,
        }
      : { nome: "Jean" },
  };

  // migrações que antes rodavam no arquivo JSON
  if (db.tags.length === 0) {
    const nomes = new Set(TAGS.map((t) => t.nome));
    for (const e of db.entries) if (e.tag && !nomes.has(e.tag)) nomes.add(e.tag);
    db.tags = Array.from(nomes).map((nome) => {
      const padrao = TAGS.find((t) => t.nome === nome);
      return { nome, cor: padrao?.cor ?? corTag(nome) };
    });
  }
  let precisouPadrao = false;
  for (const e of db.entries) {
    if (e.tipo === "economia" && !e.caixinhaId) {
      e.caixinhaId = "cx_padrao";
      precisouPadrao = true;
    }
  }
  let precisaGravar = false;
  if (precisouPadrao && !db.caixinhas.some((c) => c.id === "cx_padrao")) {
    db.caixinhas.push({ id: "cx_padrao", nome: "economias" });
    precisaGravar = true;
  }

  if (precisaGravar) await gravarDb(userId, db);

  return db;
});

// Grava o banco do usuário da sessão por inteiro: apaga as linhas dele e insere
// de novo num único batch atômico. Simples e seguro para o volume deste app.
export async function writeDb(db: DB): Promise<void> {
  const userId = await currentUserId();
  await gravarDb(userId, db);
}

async function gravarDb(userId: string, db: DB): Promise<void> {
  await ensureSchema();
  const client = getClient();

  const stmts: InStatement[] = [
    { sql: "DELETE FROM entries WHERE user_id = ?", args: [userId] },
    { sql: "DELETE FROM tags WHERE user_id = ?", args: [userId] },
    { sql: "DELETE FROM caixinhas WHERE user_id = ?", args: [userId] },
    { sql: "DELETE FROM gastos_variaveis WHERE user_id = ?", args: [userId] },
    {
      sql: `INSERT INTO settings (user_id, saldo_inicial, data_referencia, font_size, font_size_mobile, limite_amarelo, dias_previsao)
            VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
              saldo_inicial = excluded.saldo_inicial,
              data_referencia = excluded.data_referencia,
              font_size = excluded.font_size,
              font_size_mobile = excluded.font_size_mobile,
              limite_amarelo = excluded.limite_amarelo,
              dias_previsao = excluded.dias_previsao`,
      args: [
        userId,
        db.settings.saldoInicial,
        db.settings.dataReferencia,
        db.settings.fontSize,
        db.settings.fontSizeMobile,
        db.settings.limiteAmarelo,
        db.settings.diasPrevisao,
      ],
    },
    {
      sql: `INSERT INTO perfil (user_id, nome, bio, objetivos, avatar)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(user_id) DO UPDATE SET
              nome = excluded.nome,
              bio = excluded.bio,
              objetivos = excluded.objetivos,
              avatar = excluded.avatar`,
      args: [userId, db.perfil.nome, db.perfil.bio ?? null, db.perfil.objetivos ?? null, db.perfil.avatar ?? null],
    },
  ];

  db.entries.forEach((e, i) => {
    stmts.push({
      sql: `INSERT INTO entries (user_id, id, ord, descricao, valor, tipo, tag, recorrencia, caixinha_id, sentido)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [userId, e.id, i, e.descricao, e.valor, e.tipo, e.tag ?? null, JSON.stringify(e.recorrencia), e.caixinhaId ?? null, e.sentido ?? null],
    });
  });

  db.tags.forEach((t) => {
    stmts.push({
      sql: "INSERT INTO tags (user_id, nome, cor) VALUES (?, ?, ?)",
      args: [userId, t.nome, t.cor],
    });
  });

  db.caixinhas.forEach((c, i) => {
    stmts.push({
      sql: `INSERT INTO caixinhas
              (user_id, id, ord, nome, meta, data_alvo, valor_inicial, taxa_mensal, taxa_anual, rendimento_inicio, rendimentos)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [
        userId,
        c.id,
        i,
        c.nome,
        c.meta ?? null,
        c.dataAlvo ?? null,
        c.valorInicial ?? null,
        c.taxaMensal ?? null,
        c.taxaAnual ?? null,
        c.rendimentoInicio ?? null,
        c.rendimentos && Object.keys(c.rendimentos).length > 0 ? JSON.stringify(c.rendimentos) : null,
      ],
    });
  });

  db.gastosVariaveis.forEach((g, i) => {
    stmts.push({
      sql: "INSERT INTO gastos_variaveis (user_id, id, ord, descricao, valor, tag) VALUES (?, ?, ?, ?, ?, ?)",
      args: [userId, g.id, i, g.descricao, g.valor, g.tag ?? null],
    });
  });

  await client.batch(stmts, "write");
}
