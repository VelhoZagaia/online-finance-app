"use client";

import { useRef, useState } from "react";
import { updateSettings } from "@/lib/actions";
import { brlPlain } from "@/lib/data";
import { useFontSize } from "./AppShell";
import DeleteButton from "./DeleteButton";

export default function SettingsPane({
  fontSize,
  fontSizeMobile,
  limiteAmarelo,
  saldoInicial,
  dataReferencia,
}: {
  fontSize: number;
  fontSizeMobile: number;
  limiteAmarelo: number;
  saldoInicial: number;
  dataReferencia: string;
}) {
  const [fs, setFs] = useState(fontSize);
  const [fsMobile, setFsMobile] = useState(fontSizeMobile);
  const [limite, setLimite] = useState(brlPlain(limiteAmarelo));
  const { isMobile, aplicar } = useFontSize();
  const fontePcRef = useRef<HTMLFormElement>(null);
  const fonteMobileRef = useRef<HTMLFormElement>(null);

  const mudarFonte = (v: number) => {
    setFs(v);
    if (!isMobile) aplicar(v, "pc"); // pré-visualização imediata só no dispositivo atual
  };
  const mudarFonteMobile = (v: number) => {
    setFsMobile(v);
    if (isMobile) aplicar(v, "mobile");
  };

  return (
    <div className="settings-wrap">
      <section className="settings-card">
        <h2>tamanho da fonte</h2>
        <p className="soft">
          ajusta o tamanho do texto em todo o aplicativo. cada dispositivo usa o seu próprio tamanho.
        </p>

        <form ref={fontePcRef} action={updateSettings} className="settings-control">
          <span className="settings-alvo">computador</span>
          <input
            type="range"
            name="fontSize"
            min={11}
            max={24}
            step={0.5}
            value={fs}
            onChange={(e) => mudarFonte(Number(e.target.value))}
            onPointerUp={() => fontePcRef.current?.requestSubmit()}
            onKeyUp={() => fontePcRef.current?.requestSubmit()}
            aria-label="tamanho da fonte no computador"
          />
          <span className="settings-value">{fs.toLocaleString("pt-BR")} px</span>
        </form>

        <form ref={fonteMobileRef} action={updateSettings} className="settings-control">
          <span className="settings-alvo">celular</span>
          <input
            type="range"
            name="fontSizeMobile"
            min={11}
            max={24}
            step={0.5}
            value={fsMobile}
            onChange={(e) => mudarFonteMobile(Number(e.target.value))}
            onPointerUp={() => fonteMobileRef.current?.requestSubmit()}
            onKeyUp={() => fonteMobileRef.current?.requestSubmit()}
            aria-label="tamanho da fonte no celular"
          />
          <span className="settings-value">{fsMobile.toLocaleString("pt-BR")} px</span>
        </form>
      </section>

      <section className="settings-card">
        <h2>cor dos saldos positivos</h2>
        <p className="soft">
          saldos positivos até este valor ficam <b style={{ color: "var(--yellow-text)" }}>amarelos</b>;
          acima dele, <b style={{ color: "var(--green)" }}>verdes</b>.
        </p>

        <form action={updateSettings} className="settings-control">
          <label className="form-field" style={{ maxWidth: 200 }}>
            <span>valor limite (R$)</span>
            <input
              name="limiteAmarelo"
              inputMode="decimal"
              value={limite}
              onChange={(e) => setLimite(e.target.value)}
            />
          </label>
          <button type="submit" className="btn-primary">salvar</button>
        </form>

        <div className="settings-preview">
          <span className="saldo-col pos-low" style={{ padding: "4px 10px", borderRadius: 8 }}>
            R$ 600,00
          </span>
          <span className="saldo-col pos" style={{ padding: "4px 10px", borderRadius: 8 }}>
            R$ 600,01
          </span>
        </div>
      </section>

      <section className="settings-card">
        <h2>saldo inicial</h2>
        <p className="soft">saldo válido na data de referência.</p>

        <form action={updateSettings} className="settings-control settings-saldo">
          <label className="form-field">
            <span>saldo (R$)</span>
            <input name="saldoInicial" inputMode="decimal" defaultValue={brlPlain(saldoInicial)} required />
          </label>
          <label className="form-field">
            <span>data de referência</span>
            <input name="dataReferencia" type="date" defaultValue={dataReferencia} required />
          </label>
          <button type="submit" className="btn-primary">salvar</button>
        </form>
      </section>

      <section className="settings-card">
        <h2>limpar banco de dados</h2>
        <p className="soft">
          apaga <b>todos os lançamentos</b> (entradas, saídas, diários, economias e cartão). configurações,
          gastos variáveis e perfil são mantidos. esta ação não pode ser desfeita.
        </p>

        <div className="settings-control">
          <DeleteButton alvo={{ kind: "banco" }} label="limpar banco de dados" />
        </div>
      </section>
    </div>
  );
}
