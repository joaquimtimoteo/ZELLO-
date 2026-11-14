// Foto de perfil redonda; sem foto, mostra as iniciais.
import { iniciais } from "@/lib/formatar";

const TAMANHOS = {
  p: "h-10 w-10 text-sm",
  m: "h-12 w-12 text-base",
  g: "h-20 w-20 text-2xl",
};

export function Avatar({
  nome,
  fotoUrl,
  tamanho = "m",
}: {
  nome: string;
  fotoUrl?: string | null;
  tamanho?: keyof typeof TAMANHOS;
}) {
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-panel font-light ${TAMANHOS[tamanho]}`}
    >
      {fotoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={fotoUrl} alt={`Foto de ${nome}`} className="h-full w-full object-cover" />
      ) : (
        <span aria-hidden="true">{iniciais(nome)}</span>
      )}
    </span>
  );
}
