"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { brl, brlPlain } from "@/lib/data";
import { createCaixinha, editarRendimento, updateCaixinha } from "@/lib/actions";
import DeleteButton from "./DeleteButton";
import { useAddModal } from "./AddModalProvider";
import type { CardData } from "./LaunchDrawer";
import TipoIcon from "./TipoIcon";

export interface CaixinhaCard {
  id: string;
  nome: string;
  meta?: number;
  dataAlvo?: string;
  valorInicial?: number;
  taxaMensal?: number;
  taxaAnual?: number;
  saldoAtual: number; // líquido até hoje (base para validar resgates)
  saldoNoMes: number; // líquido até o fim do mês selecionado (exibição)
  netNoMes: number;
  aporteRecorrente: number;
  rendimentoMes: number; // rendimento do mês selecionado (manual ou projetado)
  rendimentoStatus: "manual" | "pendente" | "vigente" | "futuro" | null;
  rendimentoEditavel: boolean;
}

type Inicial = {
  id?: string;
  nome: string;
  meta?: number;
  dataAlvo?: string;
  valorInicial?: number;
  taxaMensal?: number;
  taxaAnual?: number;
};

// conversões entre taxa mensal e anual (juros compostos)
const mensalParaAnual = (m: number) => (Math.pow(1 + m / 100, 12) - 1) * 100;
const anualParaMensal = (a: number) => (Math.pow(1 + a / 100, 1 / 12) - 1) * 100;
const fmtPct = (v: number) => v.toFixed(2).replace(".", ",");
const taxaLabel = (m?: number, a?: number) =>
  m != null && m > 0 ? `rendimento ${fmtPct(m)}% a.m. · ${fmtPct(a ?? mensalParaAnual(m))}% a.a.` : "";

export interface ResumoCaixinhas {
  totalGuardado: number;
  somaMetas: number;
  guardadoNoMes: number;
}

type Edicao = null | { tipo: "form"; inicial: Inicial | null };

function metaLabel(c: CaixinhaCard): string {
  const alvo = c.dataAlvo
    ? `alvo: ${c.dataAlvo.slice(5, 7)}/${c.dataAlvo.slice(0, 4)}`
    : "sem data fixa";
  if (!c.meta) return alvo;
  const pct = Math.min(100, Math.round((c.saldoNoMes / c.meta) * 100));
  return `${alvo} · ${pct}%`;
}

export default function CaixinhasView({
  caixinhas,
  economiasNoMes,
  resumo,
  mesLabel,
  mesAtual,
  hojeISO,
}: {
  caixinhas: CaixinhaCard[];
  economiasNoMes: CardData[];
  resumo: ResumoCaixinhas;
  mesLabel: string;
  mesAtual: string;
  hojeISO: string;
}) {
  const router = useRouter();
  const { openAdd } = useAddModal();
  const [edicao, setEdicao] = useState<Edicao>(null);
  const [editRend, setEditRend] = useState<CaixinhaCard | null>(null);
  const [economiasAberto, setEconomiasAberto] = useState(false);
  const [filtroCaixinha, setFiltroCaixinha] = useState<string>(""); // vazio = todas

  const [ano, mes1] = mesAtual.split("-").map(Number);
  const navegarMes = (n: number) => {
    const i = ano * 12 + (mes1 - 1) + n;
    const a = Math.floor(i / 12);
    const m = (i % 12) + 1;
    router.push(`/caixinhas?mes=${a}-${String(m).padStart(2, "0")}`);
  };

  return (
    <div className="tags-page">
      <header className="tags-topbar">
        <h1 className="tags-title">caixinhas</h1>
        <div className="tags-month-switcher">
          <button type="button" className="tags-month-btn" onClick={() => navegarMes(-1)} aria-label="Mês anterior">‹</button>
          <span className="tags-month-label">{mesLabel}</span>
          <button type="button" className="tags-month-btn" onClick={() => navegarMes(1)} aria-label="Próximo mês">›</button>
        </div>
        <div className="tags-topbar-spacer" aria-hidden="true" />
      </header>

      <div className="cx-container">
        <p className="cx-subtitle">
          aportes/resgates refletem na coluna <strong>economias</strong> do fluxo diário
        </p>

        <section className="cx-summary-grid">
          <div className="cx-summary-card highlight">
            <div className="cx-summary-label">total guardado até {mesLabel}</div>
            <div className="cx-summary-value">{brl(resumo.totalGuardado)}</div>
          </div>
          <div className="cx-summary-card">
            <div className="cx-summary-label">soma das metas</div>
            <div className="cx-summary-value">{brl(resumo.somaMetas)}</div>
          </div>
          <button
            type="button"
            className="cx-summary-card cx-summary-clickable"
            onClick={() => setEconomiasAberto(true)}
            aria-haspopup="dialog"
          >
            <div className="cx-summary-label">guardado em {mesLabel.split("/")[0]}</div>
            <div className="cx-summary-value">{brl(resumo.guardadoNoMes)}</div>
            <div className="cx-summary-hint">ver economias do mês</div>
          </button>
        </section>

        <div className="cx-actions">
          <button
            type="button"
            className="btn-primary cx-new-btn"
            onClick={() => setEdicao({ tipo: "form", inicial: null })}
          >
            + nova caixinha
          </button>
        </div>

        <section className="cx-grid">
          {caixinhas.length === 0 && (
            <p className="muted">nenhuma caixinha ainda. use “nova caixinha” para começar.</p>
          )}

          {caixinhas.map((c) => {
            const pct = c.meta ? Math.min(100, (c.saldoNoMes / c.meta) * 100) : null;
            const faltam = c.meta ? Math.max(0, c.meta - c.saldoNoMes) : 0;
            return (
              <article className="cx-card" key={c.id}>
                <div className="cx-card-top">
                  <div className="cx-card-identity">
                    <span className="cx-icon">
                      <TipoIcon tipo="economia" size={22} />
                    </span>
                    <div>
                      <h2 className="cx-name">{c.nome}</h2>
                      <div className="cx-meta">{metaLabel(c)}</div>
                      {taxaLabel(c.taxaMensal, c.taxaAnual) && (
                        <div className="cx-meta">{taxaLabel(c.taxaMensal, c.taxaAnual)}</div>
                      )}
                    </div>
                  </div>
                  {c.aporteRecorrente > 0 && (
                    <span className="cx-pill">mensal: {brl(c.aporteRecorrente)}</span>
                  )}
                </div>

                <div className="cx-values">
                  <span className="cx-current">{brl(c.saldoNoMes)}</span>
                  {c.meta ? <span className="cx-target">de {brl(c.meta)}</span> : null}
                </div>

                {(c.valorInicial ?? 0) !== 0 && (
                  <div className="cx-meta">valor inicial: {brl(c.valorInicial ?? 0)}</div>
                )}

                {c.rendimentoStatus === "manual" && (
                  <div className="cx-rendimento">
                    <span>
                      Em {mesLabel} rendeu <strong>{brl(c.rendimentoMes)}</strong>
                    </span>
                    {c.rendimentoEditavel && (
                      <button
                        type="button"
                        className="cx-edit-rendimento"
                        onClick={() => setEditRend(c)}
                        aria-label="editar rendimento do mês"
                        title="editar rendimento do mês"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M12 20h9" />
                          <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                        </svg>
                      </button>
                    )}
                  </div>
                )}

                {c.rendimentoStatus === "pendente" && (
                  <div className="cx-rendimento cx-rendimento-pendente">
                    <span>informe o rendimento real de {mesLabel}</span>
                    <button
                      type="button"
                      className="cx-edit-rendimento"
                      onClick={() => setEditRend(c)}
                      aria-label="informar rendimento do mês"
                      title="informar rendimento do mês"
                    >
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 20h9" />
                        <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
                      </svg>
                    </button>
                  </div>
                )}

                {c.rendimentoStatus === "vigente" && (
                  <div className="cx-rendimento cx-rendimento-previsao">
                    <span>
                      Este mês <strong>pode ter rendido até agora {brl(c.rendimentoMes)}</strong>
                    </span>
                  </div>
                )}

                {c.rendimentoStatus === "futuro" && (
                  <div className="cx-rendimento cx-rendimento-previsao">
                    <span>
                      Em {mesLabel} <strong>pode render {brl(c.rendimentoMes)}</strong>
                    </span>
                  </div>
                )}

                {pct !== null && (
                  <div className="cx-progress-track">
                    <div className="cx-progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                )}

                <div className="cx-footer">
                  <span className="cx-pace">
                    {c.meta ? <>faltam <strong>{brl(faltam)}</strong></> : <span className="soft">sem meta definida</span>}
                  </span>
                  <div className="cx-card-actions">
                    <button
                      type="button"
                      className="cx-btn-sm cx-btn-aporte"
                      onClick={() =>
                        openAdd({
                          tipo: "economia",
                          caixinhaId: c.id,
                          sentido: "aporte",
                          saldoDisponivel: c.saldoAtual,
                        })
                      }
                    >
                      + guardar
                    </button>
                    <button
                      type="button"
                      className="cx-btn-sm"
                      onClick={() =>
                        openAdd({
                          tipo: "economia",
                          caixinhaId: c.id,
                          sentido: "resgate",
                          saldoDisponivel: c.saldoAtual,
                        })
                      }
                    >
                      ⇄ resgatar
                    </button>
                    <button
                      type="button"
                      className="cx-btn-sm"
                      onClick={() =>
                        setEdicao({
                          tipo: "form",
                          inicial: {
                            id: c.id,
                            nome: c.nome,
                            meta: c.meta,
                            dataAlvo: c.dataAlvo,
                            valorInicial: c.valorInicial,
                            taxaMensal: c.taxaMensal,
                            taxaAnual: c.taxaAnual,
                          },
                        })
                      }
                    >
                      editar
                    </button>
                    <DeleteButton alvo={{ kind: "caixinha", id: c.id, nome: c.nome, saldo: c.saldoAtual }} />
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      </div>

      {edicao?.tipo === "form" && (
        <CaixinhaFormModal
          key={edicao.inicial?.id ?? "nova"}
          inicial={edicao.inicial}
          onFechar={() => setEdicao(null)}
        />
      )}

      {editRend && (
        <RendimentoFormModal
          caixinha={editRend}
          mes={mesAtual}
          mesLabel={mesLabel}
          onFechar={() => setEditRend(null)}
        />
      )}

      {economiasAberto && (
        <EconomiasDrawer
          aberto
          mesLabel={mesLabel}
          caixinhas={caixinhas}
          cards={economiasNoMes}
          filtro={filtroCaixinha}
          onFiltro={setFiltroCaixinha}
          onFechar={() => setEconomiasAberto(false)}
        />
      )}
    </div>
  );
}

function EconomiasDrawer({
  aberto,
  mesLabel,
  caixinhas,
  cards,
  filtro,
  onFiltro,
  onFechar,
}: {
  aberto: boolean;
  mesLabel: string;
  caixinhas: CaixinhaCard[];
  cards: CardData[];
  filtro: string;
  onFiltro: (id: string) => void;
  onFechar: () => void;
}) {
  const [menu, setMenu] = useState(false);
  const nomeCaixinha = (id?: string) => caixinhas.find((c) => c.id === id)?.nome ?? "sem caixinha";
  const visiveis = filtro ? cards.filter((c) => c.caixinhaId === filtro) : cards;
  const total = visiveis.reduce((a, c) => a + (c.sentido === "resgate" ? -c.valor : c.valor), 0);
  const pillLabel = filtro ? nomeCaixinha(filtro) : "todas as caixinhas";

  return (
    <>
      <div className={`drawer-backdrop ${aberto ? "show" : ""}`} onClick={onFechar} />
      <aside className={`drawer ${aberto ? "open" : ""}`} aria-hidden={!aberto}>
        <div className="drawer-head">
          <div>
            <div className="drawer-title">economias de {mesLabel}</div>
            <div className="drawer-sub">
              {visiveis.length} movimento{visiveis.length === 1 ? "" : "s"} · {brl(total)}
            </div>
          </div>
          <div className="drawer-head-actions">
            <button className="btn-ghost" onClick={onFechar} aria-label="fechar">×</button>
          </div>
        </div>

        <div className="cx-drawer-filtro">
          <div className="cx-filter-wrap">
            <button
              type="button"
              className="cx-filter-pill"
              onClick={() => setMenu((v) => !v)}
              aria-haspopup="listbox"
              aria-expanded={menu}
            >
              <span className="cx-filter-dot" />
              <span className="cx-filter-label">{pillLabel}</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>
            {menu && (
              <div className="cx-filter-menu" role="listbox">
                <button
                  type="button"
                  className={`cx-filter-opt${filtro === "" ? " ativa" : ""}`}
                  onClick={() => {
                    onFiltro("");
                    setMenu(false);
                  }}
                >
                  <span>todas as caixinhas</span>
                  <span className="cx-filter-check">{filtro === "" ? "✓" : ""}</span>
                </button>
                {caixinhas.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`cx-filter-opt${filtro === c.id ? " ativa" : ""}`}
                    onClick={() => {
                      onFiltro(c.id);
                      setMenu(false);
                    }}
                  >
                    <span>{c.nome}</span>
                    <span className="cx-filter-check">{filtro === c.id ? "✓" : ""}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="drawer-list">
          <p className="cx-drawer-note">
            rendimentos foram contabilizados, mas não aparecerão aqui.
          </p>
          {visiveis.length === 0 && (
            <p className="muted">nenhuma economia neste mês.</p>
          )}
          {visiveis.map((c) => {
            const sinal = c.sentido === "resgate" ? -1 : 1;
            return (
              <div className="launch-card" key={`${c.id}_${c.data}`}>
                <div className="launch-card-head">
                  <div className="launch-main">
                    <div className="launch-desc">
                      <TipoIcon tipo="economia" size={15} />
                      <span>{nomeCaixinha(c.caixinhaId)}</span>
                    </div>
                    <div className="launch-meta">
                      {c.data.split("-").reverse().join("/")} · {c.sentido ?? "aporte"}
                      {c.descricao ? ` · ${c.descricao}` : ""}
                    </div>
                  </div>
                  <div className="launch-val" style={{ color: sinal > 0 ? "var(--green)" : "var(--red)" }}>
                    {brl(sinal * c.valor)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </aside>
    </>
  );
}

function FecharBtn({ onFechar }: { onFechar: () => void }) {
  return (
    <button className="modal-close" onClick={onFechar} aria-label="fechar">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    </button>
  );
}

function CaixinhaFormModal({
  inicial,
  onFechar,
}: {
  inicial: Inicial | null;
  onFechar: () => void;
}) {
  const editando = !!(inicial && inicial.id);
  const [taxaMensal, setTaxaMensal] = useState(
    inicial?.taxaMensal != null ? fmtPct(inicial.taxaMensal) : "",
  );
  const [taxaAnual, setTaxaAnual] = useState(
    inicial?.taxaAnual != null
      ? fmtPct(inicial.taxaAnual)
      : inicial?.taxaMensal != null
        ? fmtPct(mensalParaAnual(inicial.taxaMensal))
        : "",
  );

  const mudarMensal = (raw: string) => {
    setTaxaMensal(raw);
    const n = Number(raw.replace(",", "."));
    if (raw.trim() && Number.isFinite(n) && n >= 0) setTaxaAnual(fmtPct(mensalParaAnual(n)));
  };
  const mudarAnual = (raw: string) => {
    setTaxaAnual(raw);
    const n = Number(raw.replace(",", "."));
    if (raw.trim() && Number.isFinite(n) && n >= 0) setTaxaMensal(fmtPct(anualParaMensal(n)));
  };

  return (
    <div className="modal-backdrop" onClick={onFechar}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">{editando ? "editar caixinha" : "nova caixinha"}</h2>
          <FecharBtn onFechar={onFechar} />
        </div>
        <form
          className="modal-body"
          action={async (fd) => {
            if (editando) await updateCaixinha(fd);
            else await createCaixinha(fd);
            onFechar();
          }}
        >
          {editando && <input type="hidden" name="id" value={inicial!.id} />}

          <div className="modal-row">
            <div className="modal-row-left">
              <input
                type="text"
                name="nome"
                className="modal-input"
                placeholder="nome da caixinha"
                defaultValue={inicial?.nome ?? ""}
                required
                autoFocus
              />
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-row-left">
              <span className="modal-prefix">R$</span>
              <input
                type="text"
                name="valorInicial"
                className="modal-input"
                placeholder="valor inicial (opcional)"
                inputMode="decimal"
                defaultValue={inicial?.valorInicial != null ? brlPlain(inicial.valorInicial) : ""}
              />
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-row-left">
              <span className="modal-prefix">R$</span>
              <input
                type="text"
                name="meta"
                className="modal-input"
                placeholder="meta (opcional)"
                inputMode="decimal"
                defaultValue={inicial?.meta != null ? brlPlain(inicial.meta) : ""}
              />
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-row-left">
              <input
                type="text"
                name="taxaMensal"
                className="modal-input"
                placeholder="rendimento a.m. %"
                inputMode="decimal"
                value={taxaMensal}
                onChange={(e) => mudarMensal(e.target.value)}
              />
              <span className="modal-prefix">% a.m.</span>
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-row-left">
              <input
                type="text"
                name="taxaAnual"
                className="modal-input"
                placeholder="rendimento a.a. %"
                inputMode="decimal"
                value={taxaAnual}
                onChange={(e) => mudarAnual(e.target.value)}
              />
              <span className="modal-prefix">% a.a.</span>
            </div>
          </div>

          <div className="modal-row">
            <div className="modal-row-left">
              <span className="modal-label">data-alvo</span>
            </div>
            <div className="modal-row-right">
              <input
                type="date"
                name="dataAlvo"
                className="modal-date"
                defaultValue={inicial?.dataAlvo ?? ""}
              />
            </div>
          </div>

          <button type="submit" className="modal-submit">{editando ? "salvar" : "criar"}</button>
        </form>
      </div>
    </div>
  );
}

function RendimentoFormModal({
  caixinha,
  mes,
  mesLabel,
  onFechar,
}: {
  caixinha: CaixinhaCard;
  mes: string;
  mesLabel: string;
  onFechar: () => void;
}) {
  return (
    <div className="modal-backdrop" onClick={onFechar}>
      <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">rendimento de {mesLabel}</h2>
          <FecharBtn onFechar={onFechar} />
        </div>
        <form
          className="modal-body"
          action={async (fd) => {
            await editarRendimento(fd);
            onFechar();
          }}
        >
          <input type="hidden" name="caixinhaId" value={caixinha.id} />
          <input type="hidden" name="mes" value={mes} />
          <p className="muted" style={{ marginBottom: 12 }}>
            {caixinha.nome} · rendimento real do mês (nunca sobrescrito automaticamente). deixe em branco para manter sem informar.
          </p>
          <div className="modal-row">
            <div className="modal-row-left">
              <span className="modal-prefix">R$</span>
              <input
                type="text"
                name="valor"
                className="modal-input"
                placeholder="rendimento do mês"
                inputMode="decimal"
                defaultValue={
                  caixinha.rendimentoStatus === "manual" ? brlPlain(caixinha.rendimentoMes) : ""
                }
                autoFocus
              />
            </div>
          </div>
          <button type="submit" className="modal-submit">salvar</button>
        </form>
      </div>
    </div>
  );
}

