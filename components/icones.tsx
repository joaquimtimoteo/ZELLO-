// Ícones de linha, monocromáticos, no estilo da marca.

type P = { className?: string };

const base = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.5,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

// Proprietário: pessoa com a casa ao lado
export function IconeProprietario({ className = "" }: P) {
  return (
    <svg {...base} className={className}>
      <circle cx="8" cy="8" r="3" />
      <path d="M2.5 20v-1.5A4.5 4.5 0 0 1 7 14h2a4.5 4.5 0 0 1 3 1.15" />
      <path d="M14 20v-5l4-3.2 4 3.2v5z" />
      <path d="M17 20v-2.5h2V20" />
    </svg>
  );
}

// Profissional: pessoa com a ferramenta ao lado
export function IconeProfissional({ className = "" }: P) {
  return (
    <svg {...base} className={className}>
      <circle cx="8" cy="8" r="3" />
      <path d="M2.5 20v-1.5A4.5 4.5 0 0 1 7 14h2a4.5 4.5 0 0 1 3.2 1.3" />
      <path d="M20.5 13.2a2.8 2.8 0 0 1-3.6 3.6L14.3 19.4a1.1 1.1 0 0 1-1.6-1.6l2.6-2.6a2.8 2.8 0 0 1 3.6-3.6l-1.7 1.7.6 1.1 1.1.6z" />
    </svg>
  );
}

export function IconeVoltar({ className = "" }: P) {
  return (
    <svg {...base} className={className}>
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}

export function IconeSeta({ className = "" }: P) {
  return (
    <svg {...base} className={className}>
      <path d="M9 18l6-6-6-6" />
    </svg>
  );
}

/* ---------- Ícones dos serviços ---------- */

export function IconeCasa({ className = "" }: P) {
  return (
    <svg {...base} className={className}>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9v11h14V9" />
      <path d="M10 20v-5h4v5" />
    </svg>
  );
}

export function IconeFolha({ className = "" }: P) {
  return (
    <svg {...base} className={className}>
      <path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15" />
      <path d="M5 19l8-8" />
    </svg>
  );
}

export function IconeCaixa({ className = "" }: P) {
  return (
    <svg {...base} className={className}>
      <path d="M3 8l9-4 9 4-9 4z" />
      <path d="M3 8v8l9 4 9-4V8" />
      <path d="M12 12v8" />
    </svg>
  );
}

export function IconeCarro({ className = "" }: P) {
  return (
    <svg {...base} className={className}>
      <path d="M5 16h14v-4l-2-5H7l-2 5z" />
      <path d="M5 12h14" />
      <circle cx="8" cy="16.5" r="1.5" />
      <circle cx="16" cy="16.5" r="1.5" />
    </svg>
  );
}

export function IconePata({ className = "" }: P) {
  return (
    <svg {...base} className={className}>
      <circle cx="7" cy="9" r="1.6" />
      <circle cx="10.5" cy="5.5" r="1.6" />
      <circle cx="14.5" cy="5.5" r="1.6" />
      <circle cx="18" cy="9" r="1.6" />
      <path d="M12.5 11c-2.5 0-4.5 3-4.5 5.2 0 1.6 1.3 2.8 2.8 2.8.7 0 1.2-.3 1.7-.3s1 .3 1.7.3c1.5 0 2.8-1.2 2.8-2.8 0-2.2-2-5.2-4.5-5.2z" />
    </svg>
  );
}

export function IconeFerramenta({ className = "" }: P) {
  return (
    <svg {...base} className={className}>
      <path d="M14.5 6.5a4 4 0 0 0 5 5l-8.8 8.8a2 2 0 0 1-2.8-2.8z" />
      <path d="M14.5 6.5 17 4l3 3-2.5 2.5" />
    </svg>
  );
}

export function IconeBalde({ className = "" }: P) {
  return (
    <svg {...base} className={className}>
      <path d="M5 9h14l-1.5 11h-11z" />
      <path d="M7 9a5 5 0 0 1 10 0" />
    </svg>
  );
}

export const ICONES_SERVICOS: Record<string, (p: P) => React.ReactElement> = {
  acompanhamento: IconeCasa,
  jardinagem: IconeFolha,
  organizacao: IconeCaixa,
  veiculos: IconeCarro,
  pets: IconePata,
  reparos: IconeFerramenta,
  limpeza: IconeBalde,
};
