// Secção de lançamento com o mapa de Belo Horizonte (OpenStreetMap, sem chave de API).

import Link from "next/link";

const MAPA =
  "https://www.openstreetmap.org/export/embed.html?bbox=-44.063%2C-20.059%2C-43.857%2C-19.776&layer=mapnik&marker=-19.9191%2C-43.9386";

const MAPA_GRANDE = "https://www.openstreetmap.org/?mlat=-19.9191&mlon=-43.9386#map=12/-19.9191/-43.9386";

export function Lancamento() {
  return (
    <section id="comecar" className="scroll-mt-16 border-t border-line">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-6 py-24 lg:grid-cols-[1fr_1.3fr]">
        <div>
          <h2 className="text-4xl font-light sm:text-5xl">Começamos por Belo Horizonte.</h2>
          <p className="mt-6 max-w-md text-lg text-muted">
            Crie a sua conta para participar da operação-piloto na capital mineira.
          </p>
          <p className="mt-6 max-w-md text-sm text-muted">
            Os bairros atendidos no piloto serão anunciados após a validação comercial.
          </p>
          <div className="mt-10">
            <Link
              href="/cadastro"
              className="inline-flex h-12 items-center rounded-full bg-white px-6 font-medium text-ink transition-colors hover:bg-neutral-200"
            >
              Criar conta
            </Link>
          </div>
        </div>

        <figure>
          <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-panel">
            <iframe
              src={MAPA}
              title="Mapa de Belo Horizonte"
              loading="lazy"
              className="absolute inset-0 h-full w-full [filter:invert(90%)_hue-rotate(180deg)_grayscale(40%)]"
            />
          </div>
          <figcaption className="mt-3 flex justify-between text-xs text-muted">
            <span>
              Mapa ©{" "}
              <a
                href="https://www.openstreetmap.org/copyright"
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-white"
              >
                OpenStreetMap
              </a>
            </span>
            <a href={MAPA_GRANDE} target="_blank" rel="noreferrer" className="underline hover:text-white">
              Abrir mapa maior
            </a>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
