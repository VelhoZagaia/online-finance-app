"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAddModal } from "./AddModalProvider";
import TipoIcon from "./TipoIcon";

const NAV = [
  { href: "/saldos", label: "saldos", icon: "saldos" },
  { href: "/totais", label: "totais", icon: "totais" },
  { href: "/caixinhas", label: "caixinhas", icon: "caixinhas" },
  { href: "/tags", label: "tags", icon: "tags" },
  { href: "/menu", label: "menu", icon: "menu" },
];

const QUICK = [
  { href: "/saldos?hoje=1", label: "ir pra hoje", icon: "hoje" },
  { href: "/horizonte", label: "horizonte", icon: "horizonte" },
];

function NavIcon({ name, dia }: { name: string; dia?: number }) {
  switch (name) {
    case "saldos":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <line x1="3" y1="9.5" x2="21" y2="9.5" />
          <line x1="3" y1="14.5" x2="21" y2="14.5" />
          <line x1="9" y1="4" x2="9" y2="20" />
        </svg>
      );
    case "totais":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="4" y1="6.5" x2="9.5" y2="6.5" />
          <line x1="14.5" y1="4.2" x2="19.5" y2="9.2" />
          <line x1="19.5" y1="4.2" x2="14.5" y2="9.2" />
          <line x1="6.75" y1="14" x2="6.75" y2="19.5" />
          <line x1="4" y1="16.75" x2="9.5" y2="16.75" />
          <line x1="14.2" y1="15.2" x2="19.8" y2="15.2" />
          <line x1="14.2" y1="18.5" x2="19.8" y2="18.5" />
        </svg>
      );
    case "tags":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h8.38a1.5 1.5 0 0 1 1.12.5l3.75 4.25a1.5 1.5 0 0 1 0 2L14 17a1.5 1.5 0 0 1-1.12.5H4.5A1.5 1.5 0 0 1 3 16V7.5Z" />
          <path d="M17.5 6.5l3.2 3.7a1.5 1.5 0 0 1 0 1.9l-3.2 3.7" />
          <circle cx="7.5" cy="11.75" r="1.1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "caixinhas":
      return <TipoIcon tipo="economia" size={20} />;
    case "menu":
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <line x1="4" y1="7" x2="20" y2="7" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <line x1="4" y1="17" x2="20" y2="17" />
        </svg>
      );
    case "plus":
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <circle cx="12" cy="12" r="10.5" fill="#18181B" />
          <path d="M12 7.5V16.5M7.5 12H16.5" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case "hoje":
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="3" y="4.5" width="18" height="16.5" rx="3" fill="#F3F4F6" />
          <path d="M3 7.5C3 5.84315 4.34315 4.5 6 4.5H18C19.6569 4.5 21 5.84315 21 7.5V9H3V7.5Z" fill="#FF6D00" />
          <line x1="8" y1="3" x2="8" y2="6" stroke="#18181B" strokeWidth="2" strokeLinecap="round" />
          <line x1="16" y1="3" x2="16" y2="6" stroke="#18181B" strokeWidth="2" strokeLinecap="round" />
          <text x="12" y="17.5" textAnchor="middle" fill="#18181B" fontSize="9.5" fontWeight="700" fontFamily="Inter, sans-serif">{dia ?? ""}</text>
        </svg>
      );
    case "horizonte":
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="2.5" y="2.5" width="19" height="19" rx="5" fill="#9AE07E" />
          <line x1="4" y1="9" x2="20" y2="9" stroke="#FFFFFF" strokeWidth="1.6" />
          <line x1="4" y1="15" x2="20" y2="15" stroke="#FFFFFF" strokeWidth="1.6" />
        </svg>
      );
    default:
      return null;
  }
}

export default function Sidebar({ onLogout }: { onLogout: () => Promise<void> }) {
  const pathname = usePathname();
  const { openAdd } = useAddModal();
  const [collapsed, setCollapsed] = useState(false);
  const [diaHoje, setDiaHoje] = useState<number | undefined>(undefined);

  useEffect(() => {
    setDiaHoje(new Date().getDate());
  }, []);

  // "ir pra hoje" é uma ação rápida (abre /saldos), não uma aba própria
  const ativo = (href: string) =>
    href === "/menu"
      ? pathname.startsWith("/menu")
      : href.includes("?")
        ? false
        : pathname === href;

  return (
    <aside
      className={`sidebar${collapsed ? " collapsed" : ""}`}
      aria-label="Menu lateral principal"
    >
      <div className="sb-top">
        <div className="sb-logo" title="carteiras & finanças">
          <span className="icon-slot">
            <img
              className="sb-logo-img"
              src="/icons/logoAPP.svg"
              width={32}
              height={32}
              alt=""
            />
          </span>
        </div>

        <nav className="sb-nav" aria-label="Seção principal">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              title={n.label}
              className={`nav-item${ativo(n.href) ? " active" : ""}`}
            >
              <span className="icon-slot"><NavIcon name={n.icon} /></span>
              <span className="nav-label">{n.label}</span>
            </Link>
          ))}
        </nav>

        <div className="sb-divider" />

        <nav className="sb-nav" aria-label="Ações rápidas">
          <button
            type="button"
            className="nav-item"
            title="adicionar"
            onClick={() => openAdd()}
          >
            <span className="icon-slot"><NavIcon name="plus" /></span>
            <span className="nav-label">adicionar</span>
          </button>
          {QUICK.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              title={n.label}
              className={`nav-item${ativo(n.href) ? " active" : ""}`}
            >
              <span className="icon-slot">
                <NavIcon name={n.icon} dia={n.icon === "hoje" ? diaHoje : undefined} />
              </span>
              <span className="nav-label">{n.label}</span>
            </Link>
          ))}
        </nav>
      </div>

      <div className="sb-footer">
        <form action={onLogout} className="sb-logout-form">
          <button
            type="submit"
            className="nav-item sb-logout"
            title="sair"
            aria-label="Sair da conta"
          >
            <span className="icon-slot">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" />
                <polyline points="10 17 5 12 10 7" />
                <line x1="5" y1="12" x2="15" y2="12" />
              </svg>
            </span>
            <span className="nav-label">sair</span>
          </button>
        </form>
        <button
          type="button"
          className="toggle-btn"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? "Expandir barra lateral" : "Recolher barra lateral"}
          aria-expanded={!collapsed}
          title="Recolher ou expandir barra lateral"
        >
          <svg
            className="toggle-icon"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>
      </div>
    </aside>
  );
}
