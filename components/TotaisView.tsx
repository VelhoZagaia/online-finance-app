"use client";

import { memo, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { brl, MESES_FULL } from "@/lib/data";
import type { Recorrencia, SentidoEconomia, TipoLancamento } from "@/lib/types";
import TipoIcon from "./TipoIcon";
import { useAddModal } from "./AddModalProvider";
import DeleteButton from "./DeleteButton";

export interface Movimento {
  id: string;
  data: string; // ISO
  tipo: TipoLancamento;
  descricao: string;
  valor: number;
  tag?: string;
  caixinhaId?: string;
  sentido?: SentidoEconomia;
  recorrencia: Recorrencia;
}

interface Totais {
  entradas: number;
  saidas: number;
  diarios: number;
  economias: number;
  cartao: number;
}

const IDEAL_SAVINGS_RATE = 20;

const TIPO_LABEL: Record<TipoLancamento, string> = {
  entrada: "entradas",
  saida: "saídas",
  diario: "diários",
  economia: "economias",
  cartao: "gastos com cartão",
};

// categoria visual -> tipo de lançamento
const CAT_TIPO = {
  in: "entrada",
  out: "saida",
  daily: "diario",
  save: "economia",
  card: "cartao",
} as const satisfies Record<string, TipoLancamento>;

// ícone de categoria; `prev` = diário projetado (círculo tracejado fúcsia)
function CatBadge({
  cat,
  size = "sm",
  prev = false,
}: {
  cat: keyof typeof CAT_TIPO;
  size?: "sm" | "md";
  prev?: boolean;
}) {
  return (
    <span className={`totais-badge ${size}${prev ? " prev" : ""}`}>
      <TipoIcon tipo={CAT_TIPO[cat]} size={size === "md" ? 26 : 18} className="totais-badge-img" />
    </span>
  );
}

function resumoRecorrencia(r: Recorrencia): string {
  const nome =
    r.tipo === "unica" ? "" :
    r.tipo === "diaria" ? "diariamente" :
    r.tipo === "semanal" ? "semanalmente" :
    r.tipo === "mensal" ? "mensalmente" : "anualmente";
  const interv = r.intervalo > 1 ? ` a cada ${r.intervalo}` : "";
  const base = `${nome}${interv}`.trim();
  if (r.fim.tipo === "parcelas" && r.tipo !== "unica") {
    return `${base || "mensalmente"} · ${r.fim.parcelas}x`;
  }
  return base;
}

export default function TotaisView({
  mesLabel,
  mesAtual,
  total,
  diasCorridos,
  diasNoMes,
  diasRestantes,
  valorDiario,
  previsto,
  movimentos,
}: {
  mesLabel: string;
  mesAtual: string; // YYYY-MM
  total: Totais;
  diasCorridos: number;
  diasNoMes: number;
  diasRestantes: number;
  valorDiario: number;
  previsto: number;
  movimentos: Movimento[];
}) {
  const router = useRouter();
  const { openAdd, openEdit } = useAddModal();
  const [drawer, setDrawer] = useState(false);
  const [jaAbriu, setJaAbriu] = useState(false);
  const [filtro, setFiltro] = useState<TipoLancamento | "todas">("todas");
  const [pendente, startTransition] = useTransition();

  const performance =
    total.entradas - total.saidas - total.diarios - total.economias - total.cartao - previsto;
  const custoDeVida = total.saidas + total.diarios + total.cartao + previsto;
  const economizadoPct = total.entradas > 0 ? (total.economias / total.entradas) * 100 : 0;
  const diarioMedio = diasCorridos > 0 ? total.diarios / diasCorridos : 0;
  const progressPct = Math.min(100, Math.max(6, (economizadoPct / IDEAL_SAVINGS_RATE) * 100));

  const [ano, mes1] = mesAtual.split("-").map(Number);

  const navegarMes = (n: number) => {
    const i = ano * 12 + (mes1 - 1) + n;
    const a = Math.floor(i / 12);
    const m = (i % 12) + 1;
    startTransition(() => {
      router.push(`/totais?mes=${a}-${String(m).padStart(2, "0")}`);
    });
  };

  const listaFiltrada = useMemo(
    () => (!jaAbriu ? [] : filtro === "todas" ? movimentos : movimentos.filter((m) => m.tipo === filtro)),
    [movimentos, filtro, jaAbriu],
  );

  return (
    <div className="totais-page">
      <header className="totais-topbar">
        <h1 className="totais-title">totais</h1>
        <div className="totais-month-switcher">
          <button type="button" className="totais-month-btn" onClick={() => navegarMes(-1)} aria-label="Mês anterior" disabled={pendente}>‹</button>
          <span className="totais-month-label">{mesLabel}</span>
          <button type="button" className="totais-month-btn" onClick={() => navegarMes(1)} aria-label="Próximo mês" disabled={pendente}>›</button>
        </div>
        <div className="totais-topbar-spacer" aria-hidden="true" />
      </header>

      <main className={`totais-container${pendente ? " totais-carregando" : ""}`}>
        {/* cálculos do mês */}
        <section className="totais-section">
          <h2 className="totais-section-title">cálculos do mês</h2>
          <div className="totais-cards">
            <article className="totais-card">
              <div>
                <h3 className="totais-card-heading">performance</h3>
                <div className="totais-formula">
                  <CatBadge cat="in" /><span>-</span>
                  <CatBadge cat="out" /><span>-</span>
                  <CatBadge cat="daily" /><span>-</span>
                  <CatBadge cat="save" /><span>-</span>
                  <CatBadge cat="card" /><span>-</span>
                  <CatBadge cat="daily" prev />
                </div>
              </div>
              <div>
                <div className="totais-card-value">{brl(performance)}</div>
                <div className="totais-card-sub">
                  {performance >= 0 ? "sobrou dinheiro" : "faltou dinheiro"}
                </div>
              </div>
            </article>

            <article className="totais-card">
              <div>
                <h3 className="totais-card-heading">economizado</h3>
                <div className="totais-formula">
                  <CatBadge cat="save" />
                  <div className="totais-progress-track">
                    <div className="totais-progress-fill" style={{ width: `${progressPct}%` }} />
                  </div>
                  <CatBadge cat="in" />
                </div>
              </div>
              <div>
                <div className="totais-card-value">
                  {economizadoPct.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%
                </div>
                <div className="totais-card-sub">
                  {economizadoPct >= IDEAL_SAVINGS_RATE ? "dentro do ideal" : "abaixo do ideal"}
                </div>
              </div>
            </article>

            <article className="totais-card">
              <div>
                <h3 className="totais-card-heading">custo de vida</h3>
                <div className="totais-formula">
                  <CatBadge cat="out" /><span>+</span>
                  <CatBadge cat="daily" /><span>+</span>
                  <CatBadge cat="card" /><span>+</span>
                  <CatBadge cat="daily" prev />
                </div>
              </div>
              <div>
                <div className="totais-card-value">{brl(custoDeVida)}</div>
                <div className="totais-card-sub">
                  {custoDeVida <= total.entradas ? "dentro da renda" : "acima da renda"}
                </div>
              </div>
            </article>

            <article className="totais-card">
              <div>
                <h3 className="totais-card-heading">diário médio</h3>
                <div className="totais-formula">
                  <CatBadge cat="daily" />
                  <span>/ {diasCorridos}</span>
                </div>
              </div>
              <div>
                <div className="totais-card-value">{brl(diarioMedio)}</div>
                <div className="totais-card-sub">
                  <CatBadge cat="daily" prev />
                  <span>{brl(valorDiario)}</span>
                </div>
              </div>
            </article>
          </div>
        </section>

        {/* movimentações do mês */}
        <section className="totais-section">
          <h2 className="totais-section-title">movimentações do mês</h2>
          <div className="totais-list-box">
            <div className="totais-list-row">
              <div className="totais-list-row-left">
                <CatBadge cat="in" size="md" />
                <span className="totais-list-label">entradas</span>
              </div>
              <span className="totais-list-amount">{brl(total.entradas)}</span>
            </div>
            <div className="totais-list-row">
              <div className="totais-list-row-left">
                <CatBadge cat="out" size="md" />
                <span className="totais-list-label">saídas</span>
              </div>
              <span className="totais-list-amount">{brl(total.saidas)}</span>
            </div>
            <div className="totais-list-row">
              <div className="totais-list-row-left">
                <CatBadge cat="daily" size="md" />
                <span className="totais-list-label">diários</span>
              </div>
              <span className="totais-list-amount">{brl(total.diarios)}</span>
            </div>
            <div className="totais-list-row">
              <div className="totais-list-row-left">
                <CatBadge cat="save" size="md" />
                <span className="totais-list-label">economias</span>
              </div>
              <span className="totais-list-amount">{brl(total.economias)}</span>
            </div>
            <div className="totais-list-row">
              <div className="totais-list-row-left">
                <CatBadge cat="card" size="md" />
                <span className="totais-list-label">gastos com cartão</span>
              </div>
              <span className="totais-list-amount">{brl(total.cartao)}</span>
            </div>

            <button type="button" className="totais-list-btn" onClick={() => { setJaAbriu(true); setDrawer(true); }}>
              <span className="totais-list-row-left">
                <span className="totais-all-icon" aria-hidden="true">❖</span>
                <span className="totais-list-label">ver todas</span>
              </span>
              <span className="totais-chev">›</span>
            </button>
          </div>
        </section>

        {/* previsão de diários do mês */}
        <section className="totais-section">
          <h2 className="totais-section-title">previsão de diários do mês</h2>
          <div className="totais-list-box">
            <div className="totais-list-row">
              <div className="totais-list-row-left">
                <CatBadge cat="daily" size="md" prev />
                <span className="totais-list-label">
                  previsão de diário <span className="totais-list-label-muted">x {diasRestantes}</span>
                </span>
              </div>
              <span className="totais-list-amount">{brl(previsto)}</span>
            </div>
          </div>
        </section>
      </main>

      {/* Drawer: movimentações detalhadas (montado só depois da primeira abertura) */}
      {(jaAbriu || drawer) && (
        <>
      <div className={`drawer-backdrop ${drawer ? "show" : ""}`} onClick={() => setDrawer(false)} />
      <aside className={`drawer ${drawer ? "open" : ""}`} aria-hidden={!drawer}>
        <div className="drawer-head">
          <div>
            <div className="drawer-title">
              <button type="button" className="totais-month-btn" onClick={() => navegarMes(-1)} aria-label="Mês anterior" disabled={pendente}>‹</button>
              <span>{MESES_FULL[mes1 - 1]} de {ano}</span>
              <button type="button" className="totais-month-btn" onClick={() => navegarMes(1)} aria-label="Próximo mês" disabled={pendente}>›</button>
            </div>
            <div className="drawer-sub">movimentações do mês</div>
          </div>
          <div className="drawer-head-actions">
            <button
              className="btn-add"
              onClick={() => openAdd({ iso: mesAtual + "-01" })}
              aria-label="adicionar lançamento"
              title="adicionar lançamento"
            >
              +
            </button>
            <button className="btn-ghost" onClick={() => setDrawer(false)} aria-label="fechar">×</button>
          </div>
        </div>

        <div className="drawer-filter">
          <span className="drawer-filter-label">filtrar:</span>
          <select
            className="drawer-filter-select"
            value={filtro}
            onChange={(e) => setFiltro(e.target.value as TipoLancamento | "todas")}
            aria-label="filtrar por categoria"
          >
            <option value="todas">todas</option>
            <option value="entrada">entradas</option>
            <option value="saida">saídas</option>
            <option value="diario">diários</option>
            <option value="economia">economias</option>
            <option value="cartao">cartão</option>
          </select>
        </div>

        <div className="drawer-list">
          {listaFiltrada.length === 0 && (
            <p className="muted">sem lançamentos neste mês.</p>
          )}
          {listaFiltrada.map((m) => (
            <MovimentoLinha
              key={`${m.id}_${m.data}`}
              mov={m}
              onEditar={openEdit}
            />
          ))}
        </div>
      </aside>
        </>
      )}
    </div>
  );
}

const MovimentoLinha = memo(function MovimentoLinha({ mov, onEditar }: { mov: Movimento; onEditar: (m: Movimento) => void }) {
  const resgate = mov.tipo === "economia" && mov.sentido === "resgate";
  const sinal = mov.tipo === "entrada" || resgate ? 1 : -1;
  const rec = resumoRecorrencia(mov.recorrencia);
  const recorrente = mov.recorrencia.tipo !== "unica";

  return (
    <div className="mov-linha">
      <div className="mov-info">
        <div className="mov-desc">
          <TipoIcon tipo={mov.tipo} size={15} resgate={resgate} />
          <span>{mov.descricao}</span>
        </div>
        <div className="mov-meta">
          {mov.data.split("-").reverse().join("/")} · {TIPO_LABEL[mov.tipo]}
          {rec ? ` · ${rec}` : ""}
          {mov.tag ? ` · ${mov.tag}` : ""}
        </div>
      </div>
      <div className="mov-right">
        <span className="mov-val" style={{ color: sinal > 0 ? "var(--green)" : "var(--red)" }}>
          {brl(sinal * mov.valor)}
        </span>
        <button type="button" className="btn-link" onClick={() => onEditar(mov)}>editar</button>
        <DeleteButton alvo={{ kind: "serie", id: mov.id, data: mov.data, recorrente }} />
      </div>
    </div>
  );
});
