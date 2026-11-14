// Estrelas de avaliação (ícone de linha, sem emoji).

function Estrela({ cheia, className = "" }: { cheia: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <path
        d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"
        fill={cheia ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Estrelas({ nota, tamanho = "h-4 w-4" }: { nota: number; tamanho?: string }) {
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`Nota ${nota.toLocaleString("pt-BR")} de 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Estrela key={n} cheia={n <= Math.round(nota)} className={tamanho} />
      ))}
    </span>
  );
}

const ROTULOS = ["", "Muito insatisfeito", "Insatisfeito", "Razoável", "Satisfeito", "Excelente"];

export function EscolherEstrelas({ valor, onChange }: { valor: number; onChange: (n: number) => void }) {
  return (
    <div>
      <div role="radiogroup" aria-label="Nota de 1 a 5" className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={valor === n}
            aria-label={`${n} de 5: ${ROTULOS[n]}`}
            onClick={() => onChange(n)}
            className="rounded p-1 text-white transition-opacity hover:opacity-80"
          >
            <Estrela cheia={n <= valor} className="h-8 w-8" />
          </button>
        ))}
      </div>
      <p className="mt-2 h-5 text-sm text-muted">{ROTULOS[valor]}</p>
    </div>
  );
}
