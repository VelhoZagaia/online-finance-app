// helpers de formatação e constantes em português brasileiro.
// (Os dados vêm do banco Turso; nada aqui acessa o banco.)

// Instâncias de Intl criadas uma vez e reutilizadas (criar por chamada é caro
// quando a tela formata muitas linhas por render).
const fmtBRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const fmtBRLSigned = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  signDisplay: "always",
});
const fmtPlain = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const brl = (n: number) => fmtBRL.format(n);

export const brlSigned = (n: number) => {
  const s = fmtBRLSigned.format(n);
  // coloca o sinal antes do R$
  return s.replace(/^(.*)R\$/, (m, p) => `${p.trim()} R$`).replace(/\s+/g, " ");
};

export const brlPlain = (n: number) => fmtPlain.format(n);

// saldo positivo/zero/negativo -> classe de cor.
// Positivo até `limite` fica amarelo; acima, verde.
export function saldoClass(v: number, limite = 600): string {
  if (v > limite) return "pos";
  if (v > 0) return "pos-low";
  if (v < 0) return "neg";
  return "num";
}

// valor "k" para a tabela horizonte (3,61K)
export const k = (v: number) => {
  if (v === 0) return "0";
  const r = (v / 1000).toFixed(2).replace(".", ",");
  return `${r}K`;
};

// Paleta usada ao criar tags novas (e cor determinística para tags antigas).
export const TAG_PALETA = [
  "#ec4899",
  "#8b5cf6",
  "#f59e0b",
  "#06b6d4",
  "#3b82f6",
  "#ef4444",
  "#16a34a",
  "#a855f7",
  "#10b981",
  "#f97316",
];

// Cor estável para uma tag que ainda não tem cor salva no banco.
export function corTag(nome: string): string {
  let h = 0;
  for (let i = 0; i < nome.length; i++) h = (h * 31 + nome.charCodeAt(i)) | 0;
  return TAG_PALETA[Math.abs(h) % TAG_PALETA.length];
}

export const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const MESES_FULL = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

// Tags
export const TAGS: { nome: string; cor: string }[] = [
  { nome: "salário",          cor: "#16a34a" },
  { nome: "aluguel",          cor: "#dc2626" },
  { nome: "mercado",          cor: "#ec4899" },
  { nome: "transporte",       cor: "#8b5cf6" },
  { nome: "lazer",            cor: "#f59e0b" },
  { nome: "saúde",            cor: "#06b6d4" },
  { nome: "educação",         cor: "#3b82f6" },
  { nome: "restaurante",      cor: "#ef4444" },
  { nome: "assinaturas",      cor: "#a855f7" },
  { nome: "investimento",     cor: "#10b981" },
  { nome: "reserva",          cor: "#22c55e" },
  { nome: "cartão de crédito",cor: "#8b5cf6" },
  { nome: "boletos",          cor: "#f97316" },
  { nome: "comissão",         cor: "#16a34a" },
  { nome: "vales",            cor: "#65a30d" },
];
