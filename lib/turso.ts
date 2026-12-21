import "server-only";
import { createClient, type Client } from "@libsql/client";

// Cliente único (por processo) do Turso/libSQL.
// Credenciais vêm de TURSO_DATABASE_URL e TURSO_AUTH_TOKEN (veja .env.example).
let client: Client | undefined;

export function getClient(): Client {
  if (client) return client;

  const url = process.env.TURSO_DATABASE_URL;
  if (!url) {
    throw new Error(
      "TURSO_DATABASE_URL não definida. Crie um arquivo .env.local com as credenciais do Turso (veja .env.example).",
    );
  }

  client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  return client;
}

let schemaReady: Promise<void> | undefined;

// Garante que o esquema exista (idempotente, roda uma vez por processo).
export function ensureSchema(): Promise<void> {
  schemaReady ??= initSchema();
  return schemaReady;
}

async function initSchema(): Promise<void> {
  await getClient().batch(
    [
      `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        nome TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        created_at INTEGER NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        expires_at INTEGER NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`,
      `CREATE TABLE IF NOT EXISTS settings (
        user_id TEXT PRIMARY KEY,
        saldo_inicial REAL NOT NULL,
        data_referencia TEXT NOT NULL,
        font_size REAL NOT NULL,
        font_size_mobile REAL,
        limite_amarelo REAL NOT NULL,
        dias_previsao INTEGER NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS entries (
        user_id TEXT NOT NULL,
        id TEXT NOT NULL,
        ord INTEGER NOT NULL,
        descricao TEXT NOT NULL,
        valor REAL NOT NULL,
        tipo TEXT NOT NULL,
        tag TEXT,
        recorrencia TEXT NOT NULL,
        caixinha_id TEXT,
        sentido TEXT,
        PRIMARY KEY (user_id, id)
      )`,
      `CREATE TABLE IF NOT EXISTS tags (
        user_id TEXT NOT NULL,
        nome TEXT NOT NULL,
        cor TEXT NOT NULL,
        PRIMARY KEY (user_id, nome)
      )`,
      `CREATE TABLE IF NOT EXISTS caixinhas (
        user_id TEXT NOT NULL,
        id TEXT NOT NULL,
        ord INTEGER NOT NULL,
        nome TEXT NOT NULL,
        meta REAL,
        data_alvo TEXT,
        valor_inicial REAL,
        taxa_mensal REAL,
        taxa_anual REAL,
        rendimento_inicio TEXT,
        rendimentos TEXT,
        PRIMARY KEY (user_id, id)
      )`,
      `CREATE TABLE IF NOT EXISTS gastos_variaveis (
        user_id TEXT NOT NULL,
        id TEXT NOT NULL,
        ord INTEGER NOT NULL,
        descricao TEXT NOT NULL,
        valor REAL NOT NULL,
        tag TEXT,
        PRIMARY KEY (user_id, id)
      )`,
      `CREATE TABLE IF NOT EXISTS perfil (
        user_id TEXT PRIMARY KEY,
        nome TEXT NOT NULL,
        bio TEXT,
        objetivos TEXT,
        avatar TEXT
      )`,
    ],
    "write",
  );

  // Bancos criados antes das colunas de rendimento: CREATE TABLE IF NOT EXISTS
  // não altera tabelas existentes, então adiciona as colunas que faltarem.
  const info = await getClient().execute("PRAGMA table_info(caixinhas)");
  const cols = new Set(info.rows.map((r) => String((r as Record<string, unknown>).name)));
  const novas: [string, string][] = [
    ["valor_inicial", "REAL"],
    ["taxa_mensal", "REAL"],
    ["taxa_anual", "REAL"],
    ["rendimento_inicio", "TEXT"],
    ["rendimentos", "TEXT"],
  ];
  const faltando = novas.filter(([c]) => !cols.has(c));
  if (faltando.length > 0) {
    await getClient().batch(
      faltando.map(([c, t]) => `ALTER TABLE caixinhas ADD COLUMN ${c} ${t}`),
      "write",
    );
  }

  // Bancos criados antes do zoom separado por dispositivo: cria a coluna no
  // celular herdando o tamanho de fonte atual do computador.
  const infoSettings = await getClient().execute("PRAGMA table_info(settings)");
  const colsSettings = new Set(
    infoSettings.rows.map((r) => String((r as Record<string, unknown>).name)),
  );
  if (!colsSettings.has("font_size_mobile")) {
    await getClient().batch(
      [
        "ALTER TABLE settings ADD COLUMN font_size_mobile REAL",
        "UPDATE settings SET font_size_mobile = font_size WHERE font_size_mobile IS NULL",
      ],
      "write",
    );
  }
}
