// Elementos visuais reutilizados em todo o sistema.

export function NumberBadge({ n }: { n: number }) {
  return (
    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line text-lg font-light">
      {n}
    </span>
  );
}
