"use client";

import { useState } from "react";
import { brl, saldoClass } from "@/lib/data";
import type { TipoLancamento } from "@/lib/types";
import TipoIcon from "./TipoIcon";
import { useAddModal } from "./AddModalProvider";
import LaunchDrawer, { type CardData } from "./LaunchDrawer";

export type { CardData } from "./LaunchDrawer";

export interface SaldoRow {
  dia: number;
  iso: string;
  entradas: number;
  saidas: number;
  diarios: number;
  economias: number;
  resgateEconomias: number;
  cartao: number;
  saldo: number;
}

export interface GrupoData {
  key: string;
  mesLabel: string;
  rows: SaldoRow[];
  total: { entradas: number; saidas: number; diarios: number; economias: number; resgateEconomias: number; cartao: number; saldo: number };
}

// coluna da tabela -> tipo de lançamento
const COLUNAS: { campo: keyof Omit<SaldoRow, "dia" | "iso" | "saldo">; tipo: TipoLancamento; rotulo: string }[] = [
  { campo: "entradas", tipo: "entrada", rotulo: "entradas" },
  { campo: "saidas", tipo: "saida", rotulo: "saídas" },
  { campo: "diarios", tipo: "diario", rotulo: "diários" },
  { campo: "economias", tipo: "economia", rotulo: "economias" },
  { campo: "cartao", tipo: "cartao", rotulo: "cartão" },
];

const chaveDetalhe = (iso: string, tipo: TipoLancamento) => `${iso}|${tipo}`;

export default function SaldosTable({
  grupos,
  detalhes,
  limite,
  previsaoDiaria,
  hojeISO,
}: {
  grupos: GrupoData[];
  detalhes: Record<string, CardData[]>;
  limite: number;
  previsaoDiaria: number;
  hojeISO: string;
}) {
  const [celula, setCelula] = useState<{ iso: string; tipo: TipoLancamento } | null>(null);

  const cards = celula ? detalhes[chaveDetalhe(celula.iso, celula.tipo)] ?? [] : [];
  const totalCelula = cards.reduce((a, c) => a + c.valor, 0);
  const tipoRotulo = celula ? COLUNAS.find((c) => c.tipo === celula.tipo)?.rotulo ?? celula.tipo : "";

  // célula aberta é um dia futuro de diário sem lançamento real? (mostra a previsão)
  const ehCelulaPrevisao = celula
    ? celula.tipo === "diario" &&
      previsaoDiaria > 0 &&
      celula.iso > hojeISO &&
      (grupos
        .flatMap((g) => g.rows)
        .find((r) => r.iso === celula.iso)?.diarios ?? 0) === 0
    : false;

  return (
    <>
      {grupos.map((g) => (
        <BlocoMes
          key={g.key}
          grupo={g}
          limite={limite}
          previsaoDiaria={previsaoDiaria}
          hojeISO={hojeISO}
          onAbrir={(iso, tipo) => setCelula({ iso, tipo })}
        />
      ))}

      <LaunchDrawer
        aberto={celula !== null}
        iso={celula?.iso ?? ""}
        tipo={celula?.tipo ?? "entrada"}
        tipoRotulo={tipoRotulo}
        total={totalCelula}
        cards={cards}
        previsao={ehCelulaPrevisao}
        valorPrevisao={previsaoDiaria}
        onFechar={() => setCelula(null)}
      />
    </>
  );
}

function BlocoMes({
  grupo,
  limite,
  previsaoDiaria,
  hojeISO,
  onAbrir,
}: {
  grupo: GrupoData;
  limite: number;
  previsaoDiaria: number;
  hojeISO: string;
  onAbrir: (iso: string, tipo: TipoLancamento) => void;
}) {
  const { openAdd } = useAddModal();
  // mesmo critério da célula em cinza: dia futuro sem diário real conta a previsão
  const previsaoNoDia = (r: SaldoRow) => !r.diarios && r.iso > hojeISO && previsaoDiaria > 0;
  const diasPrevistos = grupo.rows.filter(previsaoNoDia).length;
  const totalDiarios = grupo.total.diarios + diasPrevistos * previsaoDiaria;

  return (
    <section className="month-block">
      <div className="month-title">{grupo.mesLabel}</div>
      <div className="table-shell">
        <table className="saldos">
          <thead className="saldos-sticky">
            <tr>
              <th>dia</th>
              {COLUNAS.map((c) => (
                <th key={c.campo} className="th-split">
                  <div className="th-split-inner">
                    <span className="th-icon-left"><TipoIcon tipo={c.tipo} size={14} /></span>
                    <span className="th-label-right">{c.rotulo}</span>
                  </div>
                </th>
              ))}
              <th>saldos</th>
            </tr>
          </thead>
          <tbody>
            {grupo.rows.map((r) => (
              <tr key={r.iso} id={r.iso === hojeISO ? "dia-hoje" : undefined}>
                <td className={`day-cell${r.iso === hojeISO ? " today" : ""}`}>{r.dia}</td>
                {COLUNAS.map((c) => {
                  const valor = r[c.campo];
                  const temResgate = c.campo === "economias" && r.resgateEconomias > 0;
                  const classe =
                    c.campo === "entradas" ? "pos" :
                    c.campo === "saidas" || c.campo === "diarios" ? "neg" :
                    temResgate ? "neg" :
                    "num";
                  // Dia futuro sem gasto real: mostra a previsão (guia de
                  // orçamento). Hoje/passado ficam zerados até serem lançados.
                  const ehPrevisao = c.tipo === "diario" && previsaoNoDia(r);
                  const vazio = !valor && !ehPrevisao;
                  return (
                    <td key={c.campo} className="cell-split">
                      <div className="cell-split-inner">
                        <button
                          type="button"
                          className={`cell-add ${vazio ? "empty" : ""}`}
                          onClick={() => openAdd({ iso: r.iso, tipo: c.tipo })}
                          title="adicionar lançamento"
                          aria-label={`adicionar ${c.rotulo} em ${r.iso}`}
                        >
                          <span className="icon-type">
                            {ehPrevisao ? (
                              <span className="cell-prev-icon">
                                <TipoIcon tipo="diario" size={16} />
                              </span>
                            ) : temResgate ? (
                              <TipoIcon tipo="economia" size={14} resgate />
                            ) : (
                              <TipoIcon tipo={c.tipo} size={14} />
                            )}
                          </span>
                          <img className="icon-add" src="/icons/adicon.svg" alt="" width={14} height={14} />
                        </button>
                        <button
                          type="button"
                          className={`cell-val ${classe} cell-click`}
                          onClick={() => onAbrir(r.iso, c.tipo)}
                          title="ver lançamentos"
                        >
                          {valor
                            ? brl(valor)
                            : ehPrevisao
                              ? <span className="forecast">{brl(previsaoDiaria)}</span>
                              : <span className="cell-zero">{brl(0)}</span>}
                        </button>
                      </div>
                    </td>
                  );
                })}
                <td className={`saldo-col ${saldoClass(r.saldo, limite)}`}>{brl(r.saldo)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="total-row">
            <tr>
              <td>total</td>
              <td className="pos">{brl(grupo.total.entradas)}</td>
              <td className="neg">{brl(grupo.total.saidas)}</td>
              <td>{brl(totalDiarios)}</td>
              <td>{brl(grupo.total.economias)}</td>
              <td>{brl(grupo.total.cartao)}</td>
              <td className={`saldo-col ${saldoClass(grupo.total.saldo, limite)}`}>{brl(grupo.total.saldo)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  );
}
