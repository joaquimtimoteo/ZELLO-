import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ICONES_SERVICOS, IconeSeta } from "@/components/icones";
import { catalogo, fotoServico } from "@/lib/catalogo";

export const metadata: Metadata = {
  title: "Serviços — ZELLO",
  description: "Todos os cuidados que a sua casa pode receber enquanto você está fora.",
};

export default function Servicos() {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-6xl px-6 py-20">
        <h1 className="max-w-3xl text-5xl font-light leading-tight">
          Tudo o que a sua casa precisa enquanto você está fora.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-muted">
          Escolha um ou mais cuidados. Cada serviço é feito por um profissional verificado, com
          registro de cada visita.
        </p>

        <ul className="mt-16 grid gap-4 md:grid-cols-2">
          {catalogo.map((s) => {
            const Icone = ICONES_SERVICOS[s.slug];
            return (
              <li key={s.slug} className={s.principal ? "md:col-span-2" : undefined}>
                <Link
                  href={`/servicos/${s.slug}`}
                  className={`group block h-full overflow-hidden rounded-xl border border-line transition-colors hover:border-white/40 ${
                    s.principal ? "md:grid md:grid-cols-2" : ""
                  }`}
                >
                  <div className={`relative overflow-hidden ${s.principal ? "aspect-[16/10] md:aspect-auto md:min-h-72" : "aspect-[16/10]"}`}>
                    <Image
                      src={fotoServico(s.slug)}
                      alt={s.nome}
                      fill
                      sizes="(min-width: 768px) 50vw, 100vw"
                      className="object-cover"
                    />
                  </div>
                  <div className="flex items-start gap-5 p-6">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-line text-white/80 transition-colors group-hover:text-white">
                      <Icone className="h-6 w-6" />
                    </span>
                    <span className="flex-1">
                      <span className="block text-lg">{s.nome}</span>
                      <span className="mt-1 block text-sm text-muted">{s.resumo}</span>
                      <span className="mt-4 block text-xs text-muted">Frequência: {s.frequencia}</span>
                    </span>
                    <IconeSeta className="mt-1 h-5 w-5 shrink-0 text-muted transition-colors group-hover:text-white" />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </main>
      <Footer />
    </>
  );
}
