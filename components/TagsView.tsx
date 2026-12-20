"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { brl, TAG_PALETA } from "@/lib/data";
import type { Recorrencia, SentidoEconomia, TipoLancamento } from "@/lib/types";
import { createTag, updateTag } from "@/lib/actions";
import TipoIcon from "./TipoIcon";
import { useAddModal } from "./AddModalProvider";
import DeleteButton from "./DeleteButton";

export interface TagMovimento {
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

export interface TagRow {
  nome: string; // "" = sem tag
  cor: string;
  total: number; // líquido (entradas − saídas)
  count: number;
}

export default function TagsView({
  mesLabel,
  mesAtual, // YYYY-MM
  rows,
  movimentos,
}: {
  mesLabel: string;
  mesAtual: string;
  rows: TagRow[];
  movimentos: Record<string, TagMovimento[]>;
}) {
  const router = useRouter();
  const { openAdd, openEdit } = useAddModal();
  const [filtro, setFiltro] = useState("");
  const [tagAberta, setTagAberta] = useState<string | null>(null);
  // null = modal fechado; { inicial: null } = nova tag; { inicial: {...} } = editando
  const [formTag, setFormTag] = useState<{ inicial: { nome: string; cor: string } | null } | null>(null);
  const [menuAberto, setMenuAberto] = useState<string | null>(null);

  const [ano, mes1] = mesAtual.split("-").map(Number);

  const navegarMes = (n: number) => {
    const i = ano * 12 + (mes1 - 1) + n;
    const a = Math.floor(i / 12);
    const m = (i % 12) + 1;
    router.push(`/tags?mes=${a}-${String(m).padStart(2, "0")}`);
  };

  const filtradas = useMemo(() => {
    const q = filtro.trim().toLowerCase();
    return q ? rows.filter((r) => r.nome.toLowerCase().includes(q)) : rows;
  }, [rows, filtro]);

  const cards = tagAberta !== null ? movimentos[tagAberta] ?? [] : [];
  const totalAberto = cards.reduce(
    (a, c) => a + (c.tipo === "entrada" ? c.valor : -c.valor),
    0,
  );

  return (
    <div className="tags-page">
      <header className="tags-topbar">
        <h1 className="tags-title">tags</h1>
        <div className="tags-month-switcher">
          <button type="button" className="tags-month-btn" onClick={() => navegarMes(-1)} aria-label="Mês anterior">
            ‹
          </button>
          <span className="tags-month-label">{mesLabel}</span>
          <button type="button" className="tags-month-btn" onClick={() => navegarMes(1)} aria-label="Próximo mês">
            ›
          </button>
        </div>
        <div className="tags-topbar-spacer" aria-hidden="true" />
      </header>

      <main className="tags-container">
        <div className="tags-filterbar">
          <span className="tags-filter-icon" aria-hidden="true">⌕</span>
          <input
            type="text"
            className="tags-filter-input"
            placeholder="filtrar tags"
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            autoComplete="off"
          />
          <button
            type="button"
            className="tags-new-btn"
            onClick={() => setFormTag({ inicial: null })}
            aria-label="nova tag"
            title="nova tag"
          >
            +
          </button>
        </div>

        <section className="tags-list-box" aria-label="Lista de tags">
          {filtradas.length === 0 && (
            <p className="tags-empty">
              {rows.length === 0 ? "nenhuma tag ainda. use o + para criar." : "nenhuma tag encontrada."}
            </p>
          )}

          {filtradas.map((t) => (
            <div className="tags-row" key={t.nome || "__sem_tag__"}>
              <button
                type="button"
                className="tags-row-main"
                onClick={() => setTagAberta(t.nome)}
                title="ver lançamentos"
              >
                <span className="tags-row-color" style={{ background: t.cor }} aria-hidden="true" />
                <span className="tags-row-name">{t.nome || "sem tag"}</span>
                {t.count > 0 && <span className="tags-row-count">{t.count}</span>}
              </button>

              <div className="tags-row-right">
                <span
                  className="tags-row-amount"
                  style={{ color: t.total < 0 ? "var(--red)" : undefined }}
                >
                  {t.count === 0 ? "—" : brlSigned(t.total)}
                </span>

                {t.nome && (
                  <>
                    <div className="mov-menu-wrap">
                      <button
                        type="button"
                        className="mov-menu-btn"
                        onClick={() => setMenuAberto((v) => (v === t.nome ? null : t.nome))}
                        aria-label={`opções de ${t.nome}`}
                      >
                        ⋮
                      </button>
                      {menuAberto === t.nome && (
                        <>
                          <div className="mov-menu-backdrop" onClick={() => setMenuAberto(null)} />
                          <div className="mov-menu">
                            <button
                              type="button"
                              onClick={() => {
                                setMenuAberto(null);
                                setFormTag({ inicial: { nome: t.nome, cor: t.cor } });
                              }}
                            >
                              editar tag
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                    <DeleteButton alvo={{ kind: "tag", nome: t.nome }} />
                  </>
                )}
              </div>
            </div>
          ))}
        </section>
      </main>

      {/* Drawer: lançamentos da tag no mês */}
      <div className={`drawer-backdrop ${tagAberta !== null ? "show" : ""}`} onClick={() => setTagAberta(null)} />
      <aside className={`drawer ${tagAberta !== null ? "open" : ""}`} aria-hidden={tagAberta === null}>
        <div className="drawer-head">
          <div>
            <div className="drawer-title">
              <span className="tags-row-color" style={{ background: corDaAberta(rows, tagAberta) }} aria-hidden="true" />
              {tagAberta || "sem tag"}
            </div>
            <div className="drawer-sub">
              {mesLabel} · {cards.length} lançamento{cards.length === 1 ? "" : "s"} · {brlSigned(totalAberto)}
            </div>
          </div>
          <div className="drawer-head-actions">
            {tagAberta && rows.some((r) => r.nome === tagAberta) && (
              <button
                className="btn-ghost"
                onClick={() => {
                  const r = rows.find((x) => x.nome === tagAberta);
                  if (!r) return;
                  setTagAberta(null); // fecha o drawer: o nome pode mudar no modal
                  setFormTag({ inicial: { nome: r.nome, cor: r.cor } });
                }}
                aria-label="editar tag"
                title="editar tag"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                </svg>
              </button>
            )}
            <button
              className="btn-add"
              onClick={() => openAdd({ iso: `${mesAtual}-01`, tag: tagAberta || undefined })}
              aria-label="adicionar lançamento"
              title="adicionar lançamento"
            >
              +
            </button>
            <button className="btn-ghost" onClick={() => setTagAberta(null)} aria-label="fechar">×</button>
          </div>
        </div>

        <div className="drawer-list">
          {cards.length === 0 && (
            <p className="muted">nenhum lançamento com esta tag neste mês.</p>
          )}
          {cards.map((c) => (
            <TagLaunchCard key={`${c.id}_${c.data}`} card={c} onEditar={() => openEdit(c)} />
          ))}
        </div>
      </aside>

      {/* Modal: nova tag / editar tag */}
      {formTag && (
        <TagFormModal
          key={formTag.inicial ? `edit:${formTag.inicial.nome}` : "nova"}
          inicial={formTag.inicial}
          onFechar={() => setFormTag(null)}
        />
      )}
    </div>
  );
}

function TagFormModal({
  inicial,
  onFechar,
}: {
  inicial: { nome: string; cor: string } | null;
  onFechar: () => void;
}) {
  const editando = inicial !== null;
  const corInicial = inicial?.cor ?? TAG_PALETA[0];

  return (
    <div className="modal-backdrop" onClick={onFechar}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">{editando ? "editar tag" : "nova tag"}</h2>
          <button className="modal-close" onClick={onFechar} aria-label="fechar">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
        <form
          className="modal-body"
          action={async (fd) => {
            if (editando) await updateTag(fd);
            else await createTag(fd);
            onFechar();
          }}
        >
          {editando && <input type="hidden" name="nomeOriginal" value={inicial.nome} />}
          <div className="modal-row">
            <div className="modal-row-left">
              <input
                type="text"
                name="nome"
                className="modal-input"
                placeholder="nome da tag"
                defaultValue={inicial?.nome ?? ""}
                required
                autoFocus
              />
            </div>
          </div>

          <fieldset className="tags-color-field">
            <legend className="tags-color-legend">cor</legend>
            {TAG_PALETA.map((cor) => (
              <label key={cor} className="tags-color-opt" style={{ background: cor }}>
                <input type="radio" name="cor" value={cor} defaultChecked={cor === corInicial} />
              </label>
            ))}
          </fieldset>

          <button type="submit" className="modal-submit">{editando ? "salvar" : "criar tag"}</button>
        </form>
      </div>
    </div>
  );
}

function corDaAberta(rows: TagRow[], nome: string | null): string {
  if (nome === null) return "#d4d4d4";
  return rows.find((r) => r.nome === nome)?.cor ?? "#d4d4d4";
}

function brlSigned(v: number): string {
  const s = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    signDisplay: "exceptZero",
  }).format(v);
  return s;
}

function resumeRecorrencia(r: Recorrencia): string {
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

function TagLaunchCard({ card, onEditar }: { card: TagMovimento; onEditar: () => void }) {
  const resgate = card.tipo === "economia" && card.sentido === "resgate";
  const sinal = card.tipo === "entrada" || resgate ? 1 : -1;
  const recorrente = card.recorrencia.tipo !== "unica";

  return (
    <div className="launch-card">
      <div className="launch-card-head">
        <div className="launch-main">
          <div className="launch-desc">
            <TipoIcon tipo={card.tipo} size={15} resgate={resgate} />
            <span>{card.descricao}</span>
          </div>
          <div className="launch-meta">
            {card.data.split("-").reverse().join("/")} · {card.tipo} · {resumeRecorrencia(card.recorrencia)}
          </div>
        </div>
        <div className="launch-val" style={{ color: sinal > 0 ? "var(--green)" : "var(--red)" }}>
          {brl(sinal * card.valor)}
        </div>
      </div>

      <div className="launch-actions">
        <button type="button" className="btn-link" onClick={onEditar}>editar</button>
        <DeleteButton alvo={{ kind: "serie", id: card.id, data: card.data, recorrente }} />
      </div>
    </div>
  );
}
