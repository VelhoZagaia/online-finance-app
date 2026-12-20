import type { TipoLancamento } from "@/lib/types";

export default function TipoIcon({
  tipo,
  size = 16,
  resgate = false,
  className,
}: {
  tipo: TipoLancamento;
  size?: number;
  resgate?: boolean;
  className?: string;
}) {
  const pigBase = resgate ? "#FA0000" : "#00FA00";
  const pigShade = resgate ? "#9B0000" : "#007A00";

  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      style={{ flexShrink: 0, display: "block" }}
    >
      {tipo === "entrada" && (
        <>
          <circle cx="12" cy="12" r="12" fill="#005500" />
          <path
            d="M16.5 7.5L8.2 15.8M8.2 15.8H13.8M8.2 15.8V10.2"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {tipo === "saida" && (
        <>
          <circle cx="12" cy="12" r="12" fill="#FA0000" />
          <path
            d="M7.5 16.5L15.8 8.2M15.8 8.2H10.2M15.8 8.2V13.8"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {tipo === "diario" && (
        <>
          <circle cx="12" cy="12" r="12" fill="#FF00FF" />
          <path
            fillRule="evenodd"
            fill="#FFFFFF"
            d="M8.5 6.5H12.4C15.6 6.5 17.2 8.7 17.2 12C17.2 15.3 15.6 17.5 12.4 17.5H8.5V6.5ZM11 8.8V15.2H12.3C13.9 15.2 14.6 14 14.6 12C14.6 10 13.9 8.8 12.3 8.8H11Z"
          />
        </>
      )}
      {tipo === "cartao" && (
        <>
          <circle cx="12" cy="12" r="12" fill="#0000FF" />
          <path
            d="M15.68 8.32A5.2 5.2 0 1 0 15.68 15.68"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </>
      )}
      {tipo === "economia" && (
        <>
          <path
            d="M19.9 11.3c1.5-.4 1.9-1.7 1.1-2.6"
            fill="none"
            stroke={pigShade}
            strokeWidth="1.2"
            strokeLinecap="round"
          />
          <rect x="6.6" y="16.6" width="2.6" height="3.4" rx="1.1" fill={pigBase} />
          <rect x="13.8" y="16.6" width="2.6" height="3.4" rx="1.1" fill={pigBase} />
          <ellipse cx="12.4" cy="12.8" rx="7.6" ry="5.4" fill={pigBase} />
          <path d="M8.2 7.9L9.6 4.4L11.8 7.9Z" fill={pigBase} />
          <ellipse cx="4.6" cy="14.2" rx="2.4" ry="1.9" fill={pigBase} />
          <circle cx="4" cy="14" r="0.55" fill={pigShade} />
          <circle cx="5.2" cy="14.4" r="0.55" fill={pigShade} />
          <rect
            x="10.6"
            y="9.3"
            width="3.8"
            height="1.2"
            rx="0.6"
            fill={pigShade}
            transform="rotate(-10 12.5 9.9)"
          />
          <circle cx="9.4" cy="11.3" r="0.85" fill={pigShade} />
        </>
      )}
    </svg>
  );
}
