"use client";

import { useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { createEntry, updateEntry } from "@/lib/actions";
import { brl, brlPlain } from "@/lib/data";
import TipoIcon from "./TipoIcon";
import type { EditCard } from "./AddModalProvider";
import type { Caixinha, FimRecorrencia, SentidoEconomia, TipoLancamento, TipoRecorrencia } from "@/lib/types";

const TIPOS: { value: TipoLancamento; label: string }[] = [
  { value: "entrada", label: "entrada" },
  { value: "saida", label: "saída" },
  { value: "diario", label: "diário" },
  { value: "economia", label: "economia" },
  { value: "cartao", label: "cartão" },
];

const RECORRENCIAS: { value: TipoRecorrencia; label: string }[] = [
  { value: "unica", label: "não repete" },
  { value: "diaria", label: "diária" },
  { value: "semanal", label: "semanal" },
  { value: "mensal", label: "mensal" },
  { value: "anual", label: "anual" },
];

const FINS: { value: FimRecorrencia["tipo"]; label: string }[] = [
  { value: "infinita", label: "sem fim" },
  { value: "data", label: "até uma data" },
  { value: "parcelas", label: "por número de repetições" },
];

function hojeISO(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${dia}`;
}

function Chevron() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

function IconeLinha({ children }: { children: React.ReactNode }) {
  return <div className="modal-row-icon">{children}</div>;
}

// Desabilita o envio enquanto a action está em andamento, evitando duplicar
// o lançamento quando o usuário clica mais de uma vez.
function SubmitButton({ edit, bloqueado }: { edit?: EditCard; bloqueado: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="modal-submit" disabled={bloqueado || pending}>
      {pending ? (edit ? "salvando…" : "adicionando…") : edit ? "salvar" : "adicionar"}
    </button>
  );
}

const svgProps = {
  width: 20,
  height: 20,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export default function AddModal({
  prefill,
  edit,
  caixinhas = [],
  onFechar,
}: {
  prefill?: {
    iso?: string;
    tipo?: TipoLancamento;
    tag?: string;
    caixinhaId?: string;
    sentido?: SentidoEconomia;
    saldoDisponivel?: number;
  };
  edit?: EditCard;
  caixinhas?: Caixinha[];
  onFechar: () => void;
}) {
  const rec = edit?.recorrencia;
  const [tipo, setTipo] = useState<TipoLancamento>(edit?.tipo ?? prefill?.tipo ?? "saida");
  const [recTipo, setRecTipo] = useState<TipoRecorrencia>(rec?.tipo ?? "unica");
  const [sentido, setSentido] = useState<SentidoEconomia>(edit?.sentido ?? prefill?.sentido ?? "aporte");
  const [fimTipo, setFimTipo] = useState<FimRecorrencia["tipo"]>(rec?.fim.tipo ?? "infinita");
  const [valorRaw, setValorRaw] = useState(edit ? brlPlain(edit.valor) : "");
  // trava de reentrada: um clique duplo não deve chamar a action duas vezes
  const enviando = useRef(false);

  // resgate: valida contra o saldo disponível no cliente (o servidor valida de novo)
  const disponivel = prefill?.saldoDisponivel;
  const valorNum = Number((valorRaw || "").replace(/\./g, "").replace(",", "."));
  const resgateExcede =
    tipo === "economia" &&
    sentido === "resgate" &&
    disponivel != null &&
    Number.isFinite(valorNum) &&
    valorNum > disponivel + 1e-9;

  const labelTipo = TIPOS.find((t) => t.value === tipo)?.label ?? tipo;
  const labelRec = RECORRENCIAS.find((r) => r.value === recTipo)?.label ?? recTipo;
  const labelFim = FINS.find((f) => f.value === fimTipo)?.label ?? fimTipo;
  const titulo = edit ? "editar" : "adicionar";

  return (
    <div className="modal-backdrop" onClick={onFechar}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modalTitle"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 className="modal-title" id="modalTitle">{titulo}</h2>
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
            if (enviando.current) return;
            enviando.current = true;
            try {
              if (edit) await updateEntry(fd);
              else await createEntry(fd);
              onFechar();
            } finally {
              enviando.current = false;
            }
          }}
        >
          {edit && <input type="hidden" name="id" value={edit.id} />}
          {/* recorrência: mantém o intervalo/dia originais (sem UI dedicada) */}
          {rec && recTipo !== "unica" && (
            <input type="hidden" name="intervalo" value={Math.max(1, rec.intervalo || 1)} />
          )}
          {rec?.diaDoMes != null && recTipo === "mensal" && (
            <input type="hidden" name="diaDoMes" value={rec.diaDoMes} />
          )}

          {/* valor */}
          <div className="modal-row">
            <div className="modal-row-left">
              <IconeLinha>
                <svg {...svgProps}>
                  <rect x="2" y="5" width="16" height="11" rx="2" />
                  <circle cx="10" cy="10.5" r="2" fill="currentColor" stroke="none" />
                  <path d="M6 19h14a2 2 0 0 0 2-2V9" />
                </svg>
              </IconeLinha>
              <span className="modal-prefix">R$</span>
              <input
                type="text"
                name="valor"
                className="modal-input"
                placeholder="0,00"
                inputMode="decimal"
                value={valorRaw}
                onChange={(e) => setValorRaw(e.target.value)}
                required
                autoFocus
              />
            </div>
          </div>

          {/* tipo — linha inteira abre o seletor */}
          <div className="modal-row modal-select-row">
            <div className="modal-row-left">
              <IconeLinha>
                <TipoIcon tipo={tipo} size={20} />
              </IconeLinha>
              <span className="modal-select-label">{labelTipo}</span>
            </div>
            <div className="modal-chev"><Chevron /></div>
            <select
              name="tipo"
              className="modal-select-overlay"
              value={tipo}
              onChange={(e) => setTipo(e.target.value as TipoLancamento)}
              aria-label="tipo do lançamento"
            >
              {TIPOS.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>

          {/* descrição */}
          <div className="modal-row">
            <div className="modal-row-left">
              <IconeLinha>
                <svg {...svgProps} width={19} height={19}>
                  <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                </svg>
              </IconeLinha>
              <input
                type="text"
                name="descricao"
                className="modal-input"
                placeholder="descrição"
                defaultValue={edit?.descricao ?? ""}
                required
              />
            </div>
          </div>

          {/* data */}
          <div className="modal-row">
            <div className="modal-row-left">
              <IconeLinha>
                <svg {...svgProps} width={19} height={19}>
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                  <rect x="7" y="14" width="3" height="3" fill="currentColor" stroke="none" />
                </svg>
              </IconeLinha>
              <span className="modal-label">data</span>
            </div>
            <div className="modal-row-right">
              <input
                type="date"
                name="inicio"
                className="modal-date"
                defaultValue={edit ? rec?.inicio : prefill?.iso ?? hojeISO()}
                required
              />
            </div>
          </div>

          {/* repetição — linha inteira abre o seletor */}
          <div className="modal-row modal-select-row">
            <div className="modal-row-left">
              <IconeLinha>
                <svg {...svgProps}>
                  <path d="M21 12V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h7" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                  <path d="M16 19a3 3 0 1 0 3-3" />
                  <polyline points="19 13 19 16 16 16" />
                </svg>
              </IconeLinha>
              <span className="modal-select-label">{labelRec}</span>
            </div>
            <div className="modal-chev"><Chevron /></div>
            <select
              name="recTipo"
              className="modal-select-overlay"
              value={recTipo}
              onChange={(e) => setRecTipo(e.target.value as TipoRecorrencia)}
              aria-label="recorrência"
            >
              {RECORRENCIAS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </div>

          {/* término da recorrência — só quando repete */}
          {recTipo !== "unica" && (
            <>
              <div className="modal-row modal-select-row">
                <div className="modal-row-left">
                  <IconeLinha>
                    <svg {...svgProps}>
                      <path d="M21 12a9 9 0 1 1-3-6.7" />
                      <polyline points="21 3 21 9 15 9" />
                    </svg>
                  </IconeLinha>
                  <span className="modal-select-label">{labelFim}</span>
                </div>
                <div className="modal-chev"><Chevron /></div>
                <select
                  name="fimTipo"
                  className="modal-select-overlay"
                  value={fimTipo}
                  onChange={(e) => setFimTipo(e.target.value as FimRecorrencia["tipo"])}
                  aria-label="fim da recorrência"
                >
                  {FINS.map((f) => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>

              {fimTipo === "data" && (
                <div className="modal-row">
                  <div className="modal-row-left">
                    <IconeLinha>
                      <svg {...svgProps} width={19} height={19}>
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                    </IconeLinha>
                    <span className="modal-label">até</span>
                  </div>
                  <div className="modal-row-right">
                    <input
                      type="date"
                      name="fimData"
                      className="modal-date"
                      defaultValue={rec?.fim.tipo === "data" ? rec.fim.data : ""}
                      required
                    />
                  </div>
                </div>
              )}

              {fimTipo === "parcelas" && (
                <div className="modal-row">
                  <div className="modal-row-left">
                    <IconeLinha>
                      <svg {...svgProps} width={19} height={19}>
                        <line x1="4" y1="9" x2="20" y2="9" />
                        <line x1="4" y1="15" x2="20" y2="15" />
                        <line x1="10" y1="3" x2="8" y2="21" />
                        <line x1="16" y1="3" x2="14" y2="21" />
                      </svg>
                    </IconeLinha>
                    <span className="modal-label">nº de ocorrências</span>
                  </div>
                  <div className="modal-row-right">
                    <input
                      type="number"
                      name="parcelas"
                      className="modal-date"
                      min={1}
                      step={1}
                      placeholder="ex.: 12"
                      defaultValue={rec?.fim.tipo === "parcelas" ? rec.fim.parcelas : ""}
                      required
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {/* economia: caixinha + aporte/resgate */}
          {tipo === "economia" && (
            <>
              <div className="modal-row modal-select-row">
                <div className="modal-row-left">
                  <IconeLinha>
                    <TipoIcon tipo="economia" size={20} />
                  </IconeLinha>
                  <span className="modal-label">caixinha</span>
                </div>
                <div className="modal-row-right">
                  <select
                    name="caixinhaId"
                    className="modal-date"
                    defaultValue={edit?.caixinhaId ?? prefill?.caixinhaId ?? caixinhas[0]?.id ?? ""}
                    required
                    aria-label="caixinha"
                  >
                    {caixinhas.length === 0 && <option value="">crie uma caixinha antes</option>}
                    {caixinhas.map((c) => (
                      <option key={c.id} value={c.id}>{c.nome}</option>
                    ))}
                  </select>
                </div>
              </div>

              {sentido === "resgate" && disponivel != null && (
                <p
                  className="soft"
                  style={{ fontSize: 12, margin: "2px 0 0", color: resgateExcede ? "var(--red)" : undefined }}
                >
                  disponível para resgate: {brl(disponivel)}
                  {resgateExcede ? " — valor acima do disponível" : ""}
                </p>
              )}

              <div className="modal-row modal-select-row">
                <div className="modal-row-left">
                  <IconeLinha>
                    <svg {...svgProps}>
                      <path d="M17 1l4 4-4 4" />
                      <path d="M3 11V9a4 4 0 0 1 4-4h14" />
                      <path d="M7 23l-4-4 4-4" />
                      <path d="M21 13v2a4 4 0 0 1-4 4H3" />
                    </svg>
                  </IconeLinha>
                  <span className="modal-select-label">{sentido === "resgate" ? "resgate" : "aporte"}</span>
                </div>
                <div className="modal-chev"><Chevron /></div>
                <select
                  name="sentido"
                  className="modal-select-overlay"
                  value={sentido}
                  onChange={(e) => setSentido(e.target.value as SentidoEconomia)}
                  aria-label="sentido"
                >
                  <option value="aporte">aporte</option>
                  <option value="resgate">resgate</option>
                </select>
              </div>
            </>
          )}

          {/* tags */}
          <div className="modal-row">
            <div className="modal-row-left">
              <IconeLinha>
                <svg {...svgProps} width={19} height={19}>
                  <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                  <line x1="7" y1="7" x2="7.01" y2="7" />
                </svg>
              </IconeLinha>
              <input
                type="text"
                name="tag"
                className="modal-input"
                placeholder="tags"
                defaultValue={edit?.tag ?? prefill?.tag ?? ""}
              />
            </div>
          </div>

          <SubmitButton edit={edit} bloqueado={resgateExcede} />
        </form>
      </div>
    </div>
  );
}
