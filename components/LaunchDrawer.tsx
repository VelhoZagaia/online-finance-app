"use client";

import Link from "next/link";
import { brl } from "@/lib/data";
import type { Recorrencia, SentidoEconomia, TipoLancamento } from "@/lib/types";
import TipoIcon from "./TipoIcon";
import { useAddModal } from "./AddModalProvider";
import DeleteButton from "./DeleteButton";
import { TIPOS_FILTRO, alternarTipo, todosTipos } from "./tiposFiltro";

export interface CardData {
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

export function resumeRecorrencia(r: Recorrencia): string {
  const nome =
    r.tipo === "unica" ? "única" :
    r.tipo === "diaria" ? "diária" :
    r.tipo === "semanal" ? "semanal" :
    r.tipo === "mensal" ? "mensal" : "anual";
  const interv = r.intervalo > 1 ? ` a cada ${r.intervalo}` : "";
  const fim =
    r.fim.tipo === "parcelas" ? ` · ${r.fim.parcelas}x` :
    r.fim.tipo === "data" ? ` · até ${r.fim.data.split("-").reverse().join("/")}` : "";
  return `${nome}${interv}${fim} · desde ${r.inicio.split("-").reverse().join("/")}`;
}

export default function LaunchDrawer({
  aberto,
  iso,
  tipo,
  tipoRotulo,
  total,
  cards,
  previsao,
  valorPrevisao,
  onFechar,
  filtro,
  onFiltroChange,
}: {
  aberto: boolean;
  iso: string;
  tipo?: TipoLancamento;
  tipoRotulo: string;
  total: number;
  cards: CardData[];
  previsao: boolean;
  valorPrevisao: number;
  onFechar: () => void;
  // presentes só no mobile: mesmo estado do filtro da tabela
  filtro?: TipoLancamento[];
  onFiltroChange?: (f: TipoLancamento[]) => void;
}) {
  const { openAdd } = useAddModal();

  return (
    <>
      <div className={`drawer-backdrop ${aberto ? "show" : ""}`} onClick={onFechar} />
      <aside className={`drawer ${aberto ? "open" : ""}`} aria-hidden={!aberto}>
        <div className="drawer-head">
          <div>
            <div className="drawer-title">{iso.split("-").reverse().join("/")}</div>
            <div className="drawer-sub">
              {tipoRotulo} · {brl(previsao ? total + valorPrevisao : total)}
            </div>
          </div>
          <div className="drawer-head-actions">
            <button
              className="btn-add"
              onClick={() => openAdd(tipo ? { iso, tipo } : { iso })}
              aria-label="adicionar lançamento"
              title="adicionar lançamento"
            >
              +
            </button>
            <button className="btn-ghost" onClick={onFechar} aria-label="fechar">×</button>
          </div>
        </div>

        {onFiltroChange && filtro && (
          <div className="drawer-filtros" role="group" aria-label="filtrar lançamentos">
            <button
              type="button"
              className={`drawer-filtro-chip${todosTipos(filtro) ? " ativa" : ""}`}
              onClick={() => onFiltroChange([])}
            >
              todos
            </button>
            {TIPOS_FILTRO.map((t) => {
              const ativa = !todosTipos(filtro) && filtro.includes(t.tipo);
              return (
                <button
                  key={t.tipo}
                  type="button"
                  className={`drawer-filtro-chip${ativa ? " ativa" : ""}`}
                  aria-pressed={ativa}
                  onClick={() => onFiltroChange(alternarTipo(filtro, t.tipo))}
                >
                  <span className="drawer-filtro-dot" style={{ background: t.cor }} />
                  {t.rotulo}
                </button>
              );
            })}
          </div>
        )}

        <div className="drawer-list">
          {previsao && <PrevisaoCard valor={valorPrevisao} />}
          {cards.length === 0 && !previsao && (
            <p className="muted">sem movimentações por aqui. toque no + para adicionar.</p>
          )}
          {cards.map((c) => (
            <LaunchCard key={`${c.id}_${c.data}`} card={c} />
          ))}
        </div>
      </aside>
    </>
  );
}

// Card do diário projetado (círculo tracejado fúcsia), exibido nas células
// futuras de diário que ainda não têm lançamento real.
function PrevisaoCard({ valor }: { valor: number }) {
  return (
    <div className="launch-card previsao-card">
      <div className="launch-card-head">
        <div className="launch-main">
          <div className="launch-desc">
            <span className="cell-prev-icon cell-prev-icon-lg">
              <TipoIcon tipo="diario" size={22} />
            </span>
            <span>previsão de diário</span>
          </div>
          <div className="launch-meta">valor projetado até o dia chegar</div>
        </div>
        <div className="launch-val previsao-val">{brl(valor)}</div>
      </div>

      <ul className="previsao-notes">
        <li>este valor é uma previsão do diário já cadastrado por você.</li>
        <li>ele zera automaticamente todos os dias à meia-noite.</li>
        <li>
          para editar o valor,{" "}
          <Link className="btn-link" href="/orcamento">toque aqui para alterar a previsão mensal</Link>.
        </li>
      </ul>
    </div>
  );
}

function LaunchCard({ card }: { card: CardData }) {
  const { openEdit } = useAddModal();
  const sinal = card.tipo === "entrada" ? 1 : -1;
  const recorrente = card.recorrencia.tipo !== "unica";

  return (
    <div className="launch-card">
      <div className="launch-card-head">
        <div className="launch-main">
          <div className="launch-desc">
            <TipoIcon tipo={card.tipo} size={15} />
            <span>{card.descricao}</span>
          </div>
          <div className="launch-meta">
            {card.tipo}{card.tag ? ` · ${card.tag}` : ""} · {resumeRecorrencia(card.recorrencia)}
          </div>
        </div>
        <div className="launch-val" style={{ color: sinal > 0 ? "var(--green)" : "var(--red)" }}>
          {brl(sinal * card.valor)}
        </div>
      </div>

      <div className="launch-actions">
        <button type="button" className="btn-link" onClick={() => openEdit(card)}>editar</button>
        <DeleteButton alvo={{ kind: "serie", id: card.id, data: card.data, recorrente }} />
      </div>
    </div>
  );
}
