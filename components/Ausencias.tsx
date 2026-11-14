"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { catalogo } from "@/lib/catalogo";
import { formatarPeriodo, formatarReais, pedidosDe, situacao, type Pedido } from "@/lib/pedidos";

const nomeServico = (slug: string) => catalogo.find((s) => s.slug === slug)?.nome ?? slug;

// Lista das ausências contratadas pelo proprietário.
export function MinhasAusencias({ email }: { email: string }) {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);

  useEffect(() => {
    setPedidos(pedidosDe(email));
  }, [email]);

  return (
    <section>
      <div className="mb-5 flex items-center justify-between gap-4">
        <h2 className="text-lg">Suas ausências</h2>
        {pedidos.length > 0 && (
          <Link
            href="/painel/pedido/novo"
            className="inline-flex h-10 items-center rounded-full bg-white px-5 text-sm font-medium text-ink transition-colors hover:bg-neutral-200"
          >
            Nova ausência
          </Link>
        )}
      </div>

      {pedidos.length === 0 ? (
        <div className="rounded-lg border border-dashed border-white/15 px-6 py-12 text-center">
          <p className="text-white/80">Vai viajar? Deixe a sua casa em boas mãos.</p>
          <p className="mt-1 text-sm text-muted">
            Informe o período, escolha os cuidados e um profissional verificado.
          </p>
          <Link
            href="/painel/pedido/novo"
            className="mt-6 inline-flex h-11 items-center rounded-full bg-white px-6 text-sm font-medium text-ink transition-colors hover:bg-neutral-200"
          >
            Informar ausência
          </Link>
        </div>
      ) : (
        <ul className="space-y-4">
          {pedidos.map((p) => (
            <li key={p.id}>
              <Link
                href={
                  !p.pagamento && (p.estado === "aguardando" || p.estado === "confirmado")
                    ? `/painel/pagamento?pedido=${p.id}`
                    : `/painel/ausencia?id=${p.id}`
                }
                className="block rounded-xl border border-line p-5 transition-colors hover:border-white/40"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-lg">{formatarPeriodo(p.inicio, p.fim)}</p>
                  <span className="rounded-full border border-line px-3 py-1 text-xs text-white/80">
                    {situacao(p)}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted">
                  {p.profissionalNome} · {formatarReais(p.total)}
                </p>
                <p className="mt-3 text-sm text-white/80">
                  {p.cuidados.map((c) => nomeServico(c.slug)).join(" · ")}
                </p>
                <p className="mt-3 text-xs text-muted">
                  {!p.pagamento && (p.estado === "aguardando" || p.estado === "confirmado")
                    ? "Pagar agora"
                    : p.visitas?.length
                      ? `${p.visitas.length} ${p.visitas.length === 1 ? "visita registrada" : "visitas registradas"} · ver registros`
                      : "Ver detalhes"}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
