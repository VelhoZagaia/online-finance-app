"use client";

import { createContext, useContext, useEffect, useState } from "react";

type Alvo = "pc" | "mobile";

const FontContext = createContext<{
  isMobile: boolean;
  aplicar: (px: number, alvo: Alvo) => void;
}>({ isMobile: false, aplicar: () => {} });

export const useFontSize = () => useContext(FontContext);

// mesmo breakpoint do CSS (globais mobile)
const MOBILE_QUERY = "(max-width: 768px)";

export default function AppShell({
  fontSize,
  fontSizeMobile,
  children,
}: {
  fontSize: number;
  fontSizeMobile: number;
  children: React.ReactNode;
}) {
  const [fsPc, setFsPc] = useState(fontSize);
  const [fsMobile, setFsMobile] = useState(fontSizeMobile);
  const [isMobile, setIsMobile] = useState(false);

  // acompanha o tipo de dispositivo (e redimensionamento/rotação da janela)
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY);
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // sincroniza quando o servidor manda valores novos (após salvar configurações)
  useEffect(() => setFsPc(fontSize), [fontSize]);
  useEffect(() => setFsMobile(fontSizeMobile), [fontSizeMobile]);

  const aplicar = (px: number, alvo: Alvo) => {
    if (alvo === "pc") setFsPc(px);
    else setFsMobile(px);
  };

  const fs = isMobile ? fsMobile : fsPc;
  const zoom = fs / 14;
  return (
    <FontContext.Provider value={{ isMobile, aplicar }}>
      <div className="zoom-wrap">
        <div style={{ zoom, "--zoom": zoom } as React.CSSProperties}>{children}</div>
      </div>
    </FontContext.Provider>
  );
}
