import "server-only";
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cache } from "react";
import { cookies } from "next/headers";
import { ensureSchema, getClient } from "./turso";

const scrypt = promisify(scryptCb) as (senha: string, salt: Buffer, len: number) => Promise<Buffer>;

const SESSION_COOKIE = "session";
const SESSION_DAYS = 30;
const SCRYPT_KEYLEN = 64;

async function hashSenha(senha: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(senha, salt, SCRYPT_KEYLEN);
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

async function confereSenha(senha: string, armazenado: string): Promise<boolean> {
  const [alg, saltHex, hashHex] = armazenado.split("$");
  if (alg !== "scrypt" || !saltHex || !hashHex) return false;
  const hash = await scrypt(senha, Buffer.from(saltHex, "hex"), SCRYPT_KEYLEN);
  const esperado = Buffer.from(hashHex, "hex");
  return hash.length === esperado.length && timingSafeEqual(hash, esperado);
}

export interface UsuarioPublico {
  id: string;
  email: string;
  nome: string;
}

function normalizaEmail(email: string): string {
  return email.trim().toLowerCase();
}

function idUsuario(): string {
  return `usr_${Date.now()}_${randomBytes(4).toString("hex")}`;
}

// Cria a conta. Lança erro com mensagem amigável quando o e-mail já existe.
export async function criarUsuario(nome: string, email: string, senha: string): Promise<UsuarioPublico> {
  await ensureSchema();
  const client = getClient();
  const emailNorm = normalizaEmail(email);

  const existente = await client.execute({
    sql: "SELECT id FROM users WHERE lower(email) = ?",
    args: [emailNorm],
  });
  if (existente.rows.length > 0) {
    throw new Error("Já existe uma conta com este e-mail.");
  }

  const id = idUsuario();
  await client.execute({
    sql: "INSERT INTO users (id, email, nome, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
    args: [id, emailNorm, nome, await hashSenha(senha), Date.now()],
  });
  return { id, email: emailNorm, nome };
}

// Confere e-mail/senha. Retorna null quando as credenciais não batem.
export async function verificarCredenciais(email: string, senha: string): Promise<UsuarioPublico | null> {
  await ensureSchema();
  const client = getClient();
  const res = await client.execute({
    sql: "SELECT id, email, nome, password_hash FROM users WHERE lower(email) = ?",
    args: [normalizaEmail(email)],
  });
  const row = res.rows[0] as Record<string, unknown> | undefined;
  if (!row) return null;
  if (!(await confereSenha(senha, String(row.password_hash)))) return null;
  return { id: String(row.id), email: String(row.email), nome: String(row.nome) };
}

// Abre a sessão no banco e grava o cookie httpOnly.
export async function criarSessao(userId: string): Promise<void> {
  await ensureSchema();
  const client = getClient();
  const id = randomBytes(32).toString("hex");
  const expiresAt = Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;

  await client.execute({
    sql: "INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)",
    args: [id, userId, expiresAt],
  });

  const store = await cookies();
  store.set(SESSION_COOKIE, id, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    expires: new Date(expiresAt),
    path: "/",
  });
}

// Valida o cookie e devolve o usuário. Retorna null se não houver sessão válida.
// `cache` deduplica a query de sessão dentro do mesmo request (layout + página).
export const usuarioDaSessao = cache(async (): Promise<UsuarioPublico | null> => {
  let id: string | undefined;
  try {
    const store = await cookies();
    id = store.get(SESSION_COOKIE)?.value;
  } catch {
    // fora de um request (ex.: script/CLI) não há cookie store
    return null;
  }
  if (!id) return null;

  await ensureSchema();
  const client = getClient();
  const res = await client.execute({
    sql: `SELECT u.id, u.email, u.nome, s.expires_at
          FROM sessions s JOIN users u ON u.id = s.user_id
          WHERE s.id = ?`,
    args: [id],
  });
  const row = res.rows[0] as Record<string, unknown> | undefined;
  if (!row) return null;

  if (Number(row.expires_at) < Date.now()) {
    await client.execute({ sql: "DELETE FROM sessions WHERE id = ?", args: [id] });
    return null;
  }
  return { id: String(row.id), email: String(row.email), nome: String(row.nome) };
});

// Encerra a sessão atual (banco + cookie).
export async function encerrarSessao(): Promise<void> {
  const store = await cookies();
  const id = store.get(SESSION_COOKIE)?.value;
  if (id) {
    await ensureSchema();
    await getClient().execute({ sql: "DELETE FROM sessions WHERE id = ?", args: [id] });
  }
  store.delete(SESSION_COOKIE);
}

export { SESSION_COOKIE };
