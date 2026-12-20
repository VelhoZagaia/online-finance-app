"use client";

import { useEffect, useRef, useState } from "react";
import { brl, saldoClass } from "@/lib/data";
import type { TipoLancamento } from "@/lib/types";
import { useAddModal } from "./AddModalProvider";
import TipoIcon from "./TipoIcon";
import LaunchDrawer, { type CardData } from "./LaunchDrawer";
import { TIPOS_FILTRO, alternarTipo, rotuloFiltro, todosTipos } from "./tiposFiltro";
import type { GrupoData, SaldoRow } from "./SaldosTable";

const chave = (iso: string, tipo: TipoLancamento) => `${iso}|${tipo}`;

export default function MobileSaldos({
  grupo,
  detalhes,
  limite,
  previsaoDiaria,
  hojeISO,
}: {
  grupo: GrupoData;
  detalhes: Record<string, CardData[]>;
  limite: number;
  previsaoDiaria: number;
  hojeISO: string;
}) {
  const { openAdd } = useAddModal();
  // lista vazia = todos os tipos (ver todosTipos em tiposFiltro)
  const [filtro, setFiltro] = useState<TipoLancamento[]>([]);
  const [menuFiltro, setMenuFiltro] = useState(false);
  const [diaAberto, setDiaAberto] = useState<string | null>(null);
  const filtroRef = useRef<HTMLDivElement>(null);

  // fecha o dropdown ao tocar fora (sem backdrop: o zoom do AppShell desalinha)
  useEffect(() => {
    if (!menuFiltro) return;
    const onDown = (e: PointerEvent) => {
      if (filtroRef.current && !filtroRef.current.contains(e.target as Node)) setMenuFiltro(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [menuFiltro]);

  const tiposVisiveis = todosTipos(filtro)
    ? TIPOS_FILTRO
    : TIPOS_FILTRO.filter((t) => filtro.includes(t.tipo));
  const pillLabel = rotuloFiltro(filtro);

  const previsaoNoDia = (r: SaldoRow) => !r.diarios && r.iso > hojeISO && previsaoDiaria > 0;

  // drawer do dia: todos os cards, respeitando o filtro escolhido
  const cardsDoDia: CardData[] = diaAberto
    ? TIPOS_FILTRO.flatMap((t) => detalhes[chave(diaAberto, t.tipo)] ?? []).filter(
        (c) => todosTipos(filtro) || filtro.includes(c.tipo),
      )
    : [];
  const totalDia = cardsDoDia.reduce((a, c) => a + c.valor, 0);

  const rowAberto = diaAberto ? grupo.rows.find((r) => r.iso === diaAberto) : undefined;
  const previsaoAberta =
    !!rowAberto && previsaoNoDia(rowAberto) && (todosTipos(filtro) || filtro.includes("diario"));

  return (
    <>
      <section className="mob-month">
        <div className="mob-cols-head">
          <span className="mob-cols-label">dia</span>

          <div className="mob-filter-wrap" ref={filtroRef}>
            <button
              type="button"
              className="mob-filter-pill"
              onClick={() => setMenuFiltro((v) => !v)}
              aria-haspopup="listbox"
              aria-expanded={menuFiltro}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <line x1="12" y1="6" x2="18" y2="12" stroke="#9A9A9A" strokeWidth="1.3" />
                <line x1="18" y1="12" x2="12" y2="18" stroke="#9A9A9A" strokeWidth="1.3" />
                <line x1="12" y1="18" x2="6" y2="12" stroke="#9A9A9A" strokeWidth="1.3" />
                <line x1="6" y1="12" x2="12" y2="6" stroke="#9A9A9A" strokeWidth="1.3" />
                <circle cx="12" cy="5.5" r="2.3" fill="#6E6E6E" />
                <circle cx="18.5" cy="12" r="2.3" fill="#6E6E6E" />
                <circle cx="12" cy="18.5" r="2.3" fill="#6E6E6E" />
                <circle cx="5.5" cy="12" r="2.3" fill="#6E6E6E" />
              </svg>
              <span className="mob-filter-label">{pillLabel}</span>
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#6E6E6E"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>

            {menuFiltro && (
              <div className="mob-filter-menu" role="listbox" aria-multiselectable="true">
                <button
                  type="button"
                  className={`mob-filter-opt${todosTipos(filtro) ? " ativa" : ""}`}
                  onClick={() => {
                    setFiltro([]);
                    setMenuFiltro(false);
                  }}
                >
                  <span className="mob-filter-dot" style={{ background: "#69A84F" }} />
                  <span>todos</span>
                  <span className="mob-filter-check">{todosTipos(filtro) ? "✓" : ""}</span>
                </button>
                {TIPOS_FILTRO.map((t) => {
                  const ativa = !todosTipos(filtro) && filtro.includes(t.tipo);
                  return (
                    <button
                      key={t.tipo}
                      type="button"
                      className={`mob-filter-opt${ativa ? " ativa" : ""}`}
                      aria-pressed={ativa}
                      onClick={() => setFiltro((f) => alternarTipo(f, t.tipo))}
                    >
                      <span className="mob-filter-dot" style={{ background: t.cor }} />
                      <span>{t.rotulo}</span>
                      <span className="mob-filter-check">{ativa ? "✓" : ""}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <span className="mob-cols-label mob-cols-saldos">saldos</span>
        </div>

        <div className="mob-ledger">
          {grupo.rows.map((r) => {
            const ehPrevisao = previsaoNoDia(r);
            const resgate = r.resgateEconomias > 0;
            return (
              <div className="mob-row" key={r.iso} id={r.iso === hojeISO ? "dia-hoje" : undefined}>
                <div className={`mob-day${r.iso === hojeISO ? " today" : ""}`}>{r.dia}</div>
                <div className="mob-items">
                  {tiposVisiveis.map((t) => {
                    const valor = r[t.campo];
                    const prev = t.tipo === "diario" && ehPrevisao;
                    return (
                      <div className="mob-item" key={t.tipo}>
                        <button
                          type="button"
                          className={`mob-icon${!valor && !prev ? " empty" : ""}`}
                          onClick={() => openAdd({ iso: r.iso, tipo: t.tipo })}
                          aria-label={`adicionar ${t.rotulo} em ${r.iso}`}
                          title={`adicionar ${t.rotulo}`}
                        >
                          {prev ? (
                            <span className="cell-prev-icon">
                              <TipoIcon tipo="diario" size={16} />
                            </span>
                          ) : (
                            <TipoIcon tipo={t.tipo} size={16} resgate={resgate && t.tipo === "economia"} />
                          )}
                        </button>
                        <button
                          type="button"
                          className={`mob-item-val${!valor && !prev ? " zero" : ""}${
                            prev ? " previsto" : ""
                          }${resgate && t.tipo === "economia" ? " resgate" : ""}`}
                          onClick={() => setDiaAberto(r.iso)}
                          title="ver lançamentos do dia"
                        >
                          {valor ? brl(valor) : prev ? brl(previsaoDiaria) : brl(0)}
                        </button>
                      </div>
                    );
                  })}
                </div>
                <div className={`mob-saldo ${saldoClass(r.saldo, limite)}`}>{brl(r.saldo)}</div>
              </div>
            );
          })}
        </div>
      </section>

      <LaunchDrawer
        aberto={diaAberto !== null}
        iso={diaAberto ?? ""}
        tipo={filtro.length === 1 ? filtro[0] : undefined}
        tipoRotulo={pillLabel}
        total={totalDia}
        cards={cardsDoDia}
        previsao={previsaoAberta}
        valorPrevisao={previsaoDiaria}
        onFechar={() => setDiaAberto(null)}
        filtro={filtro}
        onFiltroChange={setFiltro}
      />
    </>
  );
}
