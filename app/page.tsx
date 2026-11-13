import Image from "next/image";
import Link from "next/link";
import { Acompanhamento } from "@/components/Acompanhamento";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { Lancamento } from "@/components/Lancamento";
import { NumberBadge } from "@/components/ui";
import {
  oportunidade,
  passosProfissional,
  passosProprietario,
  pilares,
  servicos,
} from "@/lib/data";
import { fotoServico } from "@/lib/catalogo";

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <Hero />

        <Acompanhamento />

        {/* A oportunidade */}
        <section className="bg-paper text-ink">
          <div className="mx-auto grid max-w-6xl gap-12 px-6 py-24 lg:grid-cols-2">
            <div>
              <h2 className="text-4xl font-light sm:text-5xl">
                Quem cuida da sua casa quando você viaja?
              </h2>
              <p className="mt-6 max-w-md text-lg text-neutral-700">
                Imagine viajar por alguns dias ou semanas sabendo que a sua casa continua sendo
                cuidada durante a sua ausência.
              </p>
            </div>
            <ul className="divide-y divide-neutral-300 border-y border-neutral-300">
              {oportunidade.map((t) => (
                <li key={t} className="py-6 text-neutral-800">
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Como funciona */}
        <section id="como-funciona" className="scroll-mt-16">
          <div className="mx-auto max-w-6xl px-6 py-24">
            <h2 className="max-w-3xl text-4xl font-light sm:text-5xl">
              Você informa a ausência. Um profissional verificado cuida do resto.
            </h2>
            <div className="mt-14 grid gap-6 md:grid-cols-2">
              <StepsCard titulo="Proprietário" passos={passosProprietario} />
              <StepsCard titulo="Profissional" passos={passosProfissional} />
            </div>
          </div>
        </section>

        {/* Serviços */}
        <section id="servicos" className="scroll-mt-16 border-t border-line">
          <div className="mx-auto max-w-6xl px-6 py-24">
            <h2 className="max-w-3xl text-4xl font-light sm:text-5xl">
              Do jardim ao cachorro, tudo contratado no mesmo lugar.
            </h2>
            <div className="mt-14 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
              {servicos.map((s) => (
                <Link
                  key={s.slug}
                  href={`/servicos/${s.slug}`}
                  className="group block bg-ink transition-colors hover:bg-panel"
                >
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <Image
                      src={fotoServico(s.slug)}
                      alt={s.nome}
                      fill
                      sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                      className="object-cover"
                    />
                  </div>
                  <div className="p-6">
                    <h3 className="text-lg">{s.nome}</h3>
                    <p className="mt-2 text-sm text-muted">{s.descricao}</p>
                  </div>
                </Link>
              ))}
              <Link
                href="/servicos"
                className="flex min-h-48 items-end bg-ink p-6 text-lg underline-offset-4 transition-colors hover:bg-panel hover:underline"
              >
                Ver todos os serviços
              </Link>
            </div>
          </div>
        </section>

        {/* Diferenciais */}
        <section id="diferenciais" className="scroll-mt-16 border-t border-line">
          <div className="mx-auto grid max-w-6xl gap-14 px-6 py-24 lg:grid-cols-[1fr_1.4fr]">
            <h2 className="text-4xl font-light sm:text-5xl">Por que deixar a chave com a ZELLO</h2>
            <ul className="divide-y divide-line border-y border-line">
              {pilares.map((p) => (
                <li key={p.titulo} className="py-5">
                  <p className="text-white/80">
                    <span className="text-white">{p.titulo}.</span> {p.texto}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <Lancamento />
      </main>
      <Footer />
    </>
  );
}

function StepsCard({ titulo, passos }: { titulo: string; passos: string[] }) {
  return (
    <div className="rounded-xl border border-line p-8">
      <h3 className="text-2xl font-light">{titulo}</h3>
      <ol className="mt-8 space-y-5">
        {passos.map((p, i) => (
          <li key={p} className="flex items-center gap-4">
            <NumberBadge n={i + 1} />
            <span className="text-white/80">{p}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
