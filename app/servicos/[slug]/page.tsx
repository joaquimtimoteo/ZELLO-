import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ICONES_SERVICOS, IconeVoltar } from "@/components/icones";
import { buscarServico, catalogo, fotoServico } from "@/lib/catalogo";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return catalogo.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const servico = buscarServico((await params).slug);
  return servico
    ? { title: `${servico.nome} — ZELLO`, description: servico.resumo }
    : { title: "Serviço não encontrado — ZELLO" };
}

export default async function DetalheServico({ params }: Props) {
  const servico = buscarServico((await params).slug);
  if (!servico) notFound();

  const Icone = ICONES_SERVICOS[servico.slug];
  const outros = catalogo.filter((s) => s.slug !== servico.slug);

  return (
    <>
      <Header />
      <main className="mx-auto max-w-6xl px-6 py-16">
        <Link
          href="/servicos"
          className="inline-flex items-center gap-1 text-sm text-muted transition-colors hover:text-white"
        >
          <IconeVoltar className="h-4 w-4" />
          Todos os serviços
        </Link>

        <div className="relative mt-10 aspect-[16/9] overflow-hidden rounded-xl border border-line sm:aspect-[21/9]">
          <Image
            src={fotoServico(servico.slug)}
            alt={servico.nome}
            fill
            sizes="(min-width: 1152px) 1152px, 100vw"
            loading="eager"
            className="object-cover"
          />
        </div>

        <div className="mt-12 grid gap-14 lg:grid-cols-[1fr_340px]">
          <div>
            <span className="grid h-14 w-14 place-items-center rounded-full border border-line text-white/80">
              <Icone className="h-7 w-7" />
            </span>
            <h1 className="mt-6 text-5xl font-light">{servico.nome}</h1>
            <p className="mt-6 max-w-2xl text-lg text-white/80">{servico.descricao}</p>

            <h2 className="mt-14 text-lg">O que está incluído</h2>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {servico.incluido.map((item) => (
                <li key={item} className="py-4 text-white/80">
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <aside className="h-fit rounded-xl border border-line p-6">
            <dl className="divide-y divide-line text-sm">
              <div className="pb-4">
                <dt className="text-xs text-muted">Frequência</dt>
                <dd className="mt-1">{servico.frequencia}</dd>
              </div>
              <div className="py-4">
                <dt className="text-xs text-muted">Valor</dt>
                <dd className="mt-1">Definido pelo profissional e mostrado antes de contratar.</dd>
              </div>
              <div className="pt-4">
                <dt className="text-xs text-muted">Quem faz</dt>
                <dd className="mt-1">Profissionais com identidade e antecedentes verificados.</dd>
              </div>
            </dl>
            <Link
              href={`/painel/pedido/novo?servico=${servico.slug}`}
              className="mt-6 flex h-12 items-center justify-center rounded-full bg-white font-medium text-ink transition-colors hover:bg-neutral-200"
            >
              Contratar este serviço
            </Link>
            <p className="mt-3 text-center text-xs text-muted">
              Já tem conta?{" "}
              <Link href="/entrar" className="underline hover:text-white">
                Entrar
              </Link>
            </p>
          </aside>
        </div>

        <section className="mt-24 border-t border-line pt-12">
          <h2 className="text-lg">Combine com outros cuidados</h2>
          <ul className="mt-6 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
            {outros.map((s) => (
              <li key={s.slug}>
                <Link
                  href={`/servicos/${s.slug}`}
                  className="block h-full bg-ink p-5 transition-colors hover:bg-panel"
                >
                  <span className="block">{s.nome}</span>
                  <span className="mt-1 block text-sm text-muted">{s.resumo}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <Footer />
    </>
  );
}
