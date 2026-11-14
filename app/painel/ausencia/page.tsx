"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { IconeVoltar } from "@/components/icones";
import { PainelShell, useConta } from "@/components/painel";
import { catalogo } from "@/lib/catalogo";
import {
  buscarPedido,
  diasDeAusencia,
  formatarDia,
  formatarPeriodo,
  formatarReais,
  situacao,
  type Pedido,
} from "@/lib/pedidos";

const nomeServico = (slug: string) => catalogo.find((s) => s.slug === slug)?.nome ?? slug;

export default function DetalheAusencia() {
  const [conta] = useConta();
  const [pedido, setPedido] = useState<Pedido | null>();

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id") ?? "";
    setPedido(buscarPedido(id) ?? null);
  }, []);

  if (!conta || pedido === undefined) return null;

  if (!pedido || pedido.proprietarioEmail !== conta.email) {
    return (
      <PainelShell>
        <p className="text-muted">Esta ausência não foi encontrada na sua conta.</p>
        <Link href="/painel" className="mt-4 inline-block underline">
          Voltar ao painel
        </Link>
      </PainelShell>
    );
  }

  const registros = [...(pedido.visitas ?? [])].sort((a, b) =>
    (b.data + b.criadaEm).localeCompare(a.data + a.criadaEm),
  );

  return (
    <PainelShell>
      <Link
        href="/painel"
        className="inline-flex items-center gap-1 text-sm text-muted transition-colors hover:text-white"
      >
        <IconeVoltar className="h-4 w-4" />
        Voltar ao painel
      </Link>

      <div className="mt-10 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-4xl font-light">{formatarPeriodo(pedido.inicio, pedido.fim)}</h1>
          <p className="mt-2 text-muted">
            {diasDeAusencia(pedido.inicio, pedido.fim)} dias · {pedido.profissionalNome} ·{" "}
            {formatarReais(pedido.total)}
          </p>
        </div>
        <span className="rounded-full border border-line px-4 py-1.5 text-sm text-white/80">
          {situacao(pedido)}
        </span>
      </div>

      <div className="mt-12 grid gap-12 lg:grid-cols-[1fr_300px]">
        {/* Registros das visitas */}
        <section>
          <h2 className="text-lg">Registros das visitas</h2>
          {registros.length === 0 ? (
            <p className="mt-5 rounded-lg border border-dashed border-white/15 px-6 py-10 text-center text-sm text-white/80">
              {pedido.estado === "aguardando"
                ? "Aguardando o profissional aceitar o pedido."
                : "Ainda não há visitas registradas. Cada visita aparece aqui com nota e foto."}
            </p>
          ) : (
            <ol className="mt-5 space-y-8 border-l border-line pl-6">
              {registros.map((v) => (
                <li key={v.id} className="relative">
                  <span className="absolute -left-[29px] top-1.5 h-2 w-2 rounded-full bg-white" />
                  <p className="text-sm">{formatarDia(v.data)}</p>
                  <p className="mt-1 text-xs text-muted">{v.cuidados.map(nomeServico).join(" · ")}</p>
                  <p className="mt-3 text-white/80">{v.nota}</p>
                  {v.foto && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={v.foto}
                      alt={`Foto da visita de ${formatarDia(v.data)}`}
                      className="mt-4 max-h-96 w-full rounded-xl border border-line object-cover"
                    />
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>

        {/* Dados do pedido */}
        <aside className="space-y-8 text-sm">
          <div>
            <h2 className="text-lg">Cuidados</h2>
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {pedido.itens.map((i) => (
                <li key={i.slug} className="flex justify-between gap-3 py-3">
                  <span>{nomeServico(i.slug)}</span>
                  <span className="text-muted">{i.visitas} visitas</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-lg">Acesso à casa</h2>
            <p className="mt-3 whitespace-pre-line text-white/80">{pedido.casa.acesso}</p>
          </div>
        </aside>
      </div>
    </PainelShell>
  );
}
