import Image from "next/image";

// Linha do tempo ilustrada: como a casa é cuidada durante uma ausência de 2 semanas.
// Os registros são de exemplo e estão rotulados como tal.

const diario = [
  {
    dia: "Dia 1",
    data: "12 dez.",
    foto: "/fotos/chaves.jpg",
    alt: "Chaves entregues na entrada da casa",
    titulo: "Chaves recebidas",
    texto: "Casa verificada, janelas fechadas e alarme ligado.",
  },
  {
    dia: "Dia 3",
    data: "14 dez.",
    foto: "/fotos/jardim.jpg",
    alt: "Jardim sendo regado com mangueira",
    titulo: "Jardim regado",
    texto: "Rega completa e correspondência recolhida.",
  },
  {
    dia: "Dia 7",
    data: "18 dez.",
    foto: "/fotos/pet.jpg",
    alt: "Cachorro descansando numa poltrona",
    titulo: "Rex bem cuidado",
    texto: "Alimentação, água fresca e passeio de 30 minutos.",
  },
  {
    dia: "Dia 14",
    data: "26 dez.",
    foto: "/fotos/sala.jpg",
    alt: "Sala de estar limpa e arrumada",
    titulo: "Pronta para a sua volta",
    texto: "Limpeza geral e casa arejada antes da sua chegada.",
  },
];

export function Acompanhamento() {
  return (
    <section className="border-t border-line">
      <div className="mx-auto max-w-6xl px-6 py-24">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <h2 className="max-w-xl text-4xl font-light sm:text-5xl">
            Você acompanha tudo de onde estiver.
          </h2>
          <p className="max-w-sm text-muted">
            Cada visita gera um registro com foto: o que foi feito, quando e por quem.
          </p>
        </div>

        <p className="mt-14 text-xs uppercase tracking-wider text-muted">
          Exemplo · duas semanas fora de casa
        </p>

        <ol className="-mx-6 mt-6 flex snap-x snap-mandatory gap-6 overflow-x-auto px-6 pb-4 md:mx-0 md:grid md:grid-cols-4 md:overflow-visible md:px-0">
          {diario.map((d) => (
            <li key={d.dia} className="w-[75%] shrink-0 snap-start md:w-auto">
              {/* Marcador na linha do tempo */}
              <div className="flex items-center gap-3">
                <span className="h-2 w-2 shrink-0 rounded-full bg-champagne" />
                <span className="h-px flex-1 bg-line" />
              </div>
              <p className="mt-4 text-sm">
                {d.dia} <span className="text-muted">· {d.data}</span>
              </p>

              <div className="relative mt-4 aspect-[3/4] overflow-hidden rounded-xl">
                <Image
                  src={d.foto}
                  alt={d.alt}
                  fill
                  sizes="(min-width: 768px) 25vw, 75vw"
                  className="object-cover"
                />
              </div>

              <h3 className="mt-5 text-lg">{d.titulo}</h3>
              <p className="mt-1 text-sm text-muted">{d.texto}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
