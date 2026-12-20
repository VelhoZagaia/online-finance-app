"use client";

import { useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MESES } from "@/lib/data";
import TipoIcon from "./TipoIcon";

const YM = /^\d{4}-(0[1-9]|1[0-2])$/;

function mesAtual(): { ano: number; mes: number } {
  const d = new Date();
  return { ano: d.getFullYear(), mes: d.getMonth() + 1 };
}

function shift(ano: number, mes: number, n: number): { ano: number; mes: number } {
  const total = ano * 12 + (mes - 1) + n;
  return { ano: Math.floor(total / 12), mes: (((total % 12) + 12) % 12) + 1 };
}

function label(ano: number, mes: number) {
  return `${MESES[mes - 1]}/${String(ano).slice(2)}`;
}

export default function MobileAppBar() {
  const pathname = usePathname();
  const search = useSearchParams();
  const router = useRouter();
  const [pendente, startTransition] = useTransition();

  // escondido onde a página tem cabeçalho próprio
  if (pathname === "/horizonte" || pathname.startsWith("/menu")) return null;

  // a raiz "/" também renderiza a página de saldos
  const isSaldos = pathname === "/saldos" || pathname === "/";
  const isMes = pathname === "/totais" || pathname === "/tags" || pathname === "/caixinhas";

  const hoje = new Date();
  const atual = mesAtual();

  // mês exibido: para /saldos usa o fim da faixa (ate); para os demais, ?mes
  let ano = atual.ano;
  let mes = atual.mes;
  if (isSaldos) {
    const ate = search.get("ate");
    if (ate && YM.test(ate)) {
      const [a, m] = ate.split("-").map(Number);
      ano = a;
      mes = m;
    }
  } else if (isMes) {
    const m = search.get("mes");
    if (m && YM.test(m)) {
      const [a, mm] = m.split("-").map(Number);
      ano = a;
      mes = mm;
    }
  }

  const navegar = (n: number) => {
    const dest = shift(ano, mes, n);
    const ym = `${dest.ano}-${String(dest.mes).padStart(2, "0")}`;
    const url = isSaldos ? `/saldos?de=${ym}&ate=${ym}` : isMes ? `${pathname}?mes=${ym}` : null;
    if (url) startTransition(() => router.push(url));
  };

  const mostrarMes = isSaldos || isMes;

  return (
    <header className="mobile-appbar">
      {isSaldos ? (
        <Link href="/caixinhas" className="mab-btn" aria-label="caixinhas" title="caixinhas">
          <TipoIcon tipo="economia" size={32} />
        </Link>
      ) : (
        <Link href="/saldos?hoje=1" className="mab-btn" aria-label="ir para hoje" title="hoje">
          <svg width="34" height="34" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="4" y="6" width="32" height="30" rx="5" fill="#EAEAEA" />
            <path d="M4 11C4 8.23858 6.23858 6 9 6H31C33.7614 6 36 8.23858 36 11V13.5H4V11Z" fill="#FF6B35" />
            <rect x="11" y="3" width="3" height="6" rx="1.5" fill="#222222" />
            <rect x="26" y="3" width="3" height="6" rx="1.5" fill="#222222" />
            <text x="20" y="29.5" textAnchor="middle" fill="#222222" fontFamily="Inter, sans-serif" fontSize="15.5" fontWeight="700">{hoje.getDate()}</text>
          </svg>
        </Link>
      )}

      {mostrarMes ? (
        <div className={`mab-month${pendente ? " pendente" : ""}`}>
          <button type="button" className="mab-arrow" onClick={() => navegar(-1)} aria-label="mês anterior" disabled={pendente}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
          <span className="mab-month-label">{label(ano, mes)}</span>
          <button type="button" className="mab-arrow" onClick={() => navegar(1)} aria-label="próximo mês" disabled={pendente}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>
      ) : (
        <span className="mab-month-label">{pathname.replace(/^\//, "").split("/")[0]}</span>
      )}

      <Link href="/horizonte" className="mab-btn" aria-label="horizonte de saldos" title="horizonte">
        <svg width="36" height="36" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="2" y="2" width="9.5" height="9.5" rx="2.2" fill="#95DF7E" />
          <rect x="13.25" y="2" width="9.5" height="9.5" rx="2.2" fill="#95DF7E" />
          <rect x="24.5" y="2" width="9.5" height="9.5" rx="2.2" fill="#95DF7E" />
          <rect x="2" y="13.25" width="9.5" height="9.5" rx="2.2" fill="#95DF7E" />
          <rect x="13.25" y="13.25" width="9.5" height="9.5" rx="2.2" fill="#95DF7E" />
          <rect x="24.5" y="13.25" width="9.5" height="9.5" rx="2.2" fill="#95DF7E" />
          <rect x="2" y="24.5" width="9.5" height="9.5" rx="2.2" fill="#95DF7E" />
          <rect x="13.25" y="24.5" width="9.5" height="9.5" rx="2.2" fill="#95DF7E" />
          <rect x="24.5" y="24.5" width="9.5" height="9.5" rx="2.2" fill="#95DF7E" />
        </svg>
      </Link>
    </header>
  );
}
