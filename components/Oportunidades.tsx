"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { catalogo } from "@/lib/catalogo";
import { COMISSAO_TEXTO, dividirValor } from "@/lib/financeiro";
import {
  formatarPeriodo,
  formatarReais,
  pedidosDoProfissional,
  responderPedido,
  situacao,
  type Pedido,
} from "@/lib/pedidos";
import type { Conta } from "@/lib/sessao";

const nomeServico = (slug: string) => catalogo.find((s) => s.slug === slug)?.nome ?? slug;

// Pedidos enviados a este profissional: aceitar, recusar e registar visitas.
export function Oportunidades({ conta }: { conta: Conta }) {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const aprovado = conta.verificacao?.estado === "aprovado";
  const comPrecos = Boolean(conta.precos && Object.keys(conta.precos).length);

  const [ocupado, setOcupado] = useState<string | null>(null);

  useEffect(() => {
    pedidosDoProfissional(conta.id).then(setPedidos);
  }, [conta.id]);

  async function responder(id: string, aceitar: boolean) {
    setOcupado(id);
    const resultado = await responderPedido(id, aceitar);
    if (resultado.erro) alert(resultado.erro);
    setPedidos(await pedidosDoProfissional(conta.id));
    setOcupado(null);
  }

  // Só chegam ao profissional os pedidos já pagos pelo proprietário
  const novos = pedidos.filter((p) => p.estado === "aguardando" && p.pagamento);
  const aceitos = pedidos.filter((p) => p.estado === "confirmado");

  let vazio = "Nenhum pedido no momento. Os pedidos de proprietários aparecem aqui.";
  if (!aprovado) vazio = "Disponível após a aprovação do perfil.";
  else if (!comPrecos) vazio = "Defina os seus preços para começar a receber pedidos.";

  return (
    <section className="space-y-10">
      <div>
        <h2 className="mb-5 text-lg">Novos pedidos</h2>
        {novos.length === 0 ? (
          <div className="rounded-lg border border-dashed border-white/15 px-6 py-10 text-center">
            <p className="text-sm text-white/80">{vazio}</p>
            {aprovado && !comPrecos && (
              <Link
                href="/painel/perfil"
                className="mt-5 inline-flex h-10 items-center rounded-full bg-white px-5 text-sm font-medium text-ink transition-colors hover:bg-neutral-200"
              >
                Definir preços
              </Link>
            )}
          </div>
        ) : (
          <ul className="space-y-4">
            {novos.map((p) => (
              <li key={p.id} className="rounded-xl border border-white/40 p-5">
                <Resumo p={p} />
                <div className="mt-5 flex gap-3">
                  <button
                    type="button"
                    disabled={ocupado === p.id}
                    onClick={() => responder(p.id, true)}
                    className="h-10 rounded-full bg-white px-5 text-sm font-medium text-ink transition-colors hover:bg-neutral-200"
                  >
                    Aceitar pedido
                  </button>
                  <button
                    type="button"
                    disabled={ocupado === p.id}
                    onClick={() => responder(p.id, false)}
                    className="h-10 rounded-full border border-line px-5 text-sm text-white/80 transition-colors hover:border-white/40"
                  >
                    Recusar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {aceitos.length > 0 && (
        <div>
          <h2 className="mb-5 text-lg">Trabalhos aceitos</h2>
          <ul className="space-y-4">
            {aceitos.map((p) => (
              <li key={p.id} className="rounded-xl border border-line p-5">
                <Resumo p={p} />
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-muted">
                    {situacao(p)} · {p.visitas?.length ?? 0} de{" "}
                    {Math.max(...p.itens.map((i) => i.visitas))} visitas registradas
                  </p>
                  <Link
                    href={`/painel/visita?pedido=${p.id}`}
                    className="inline-flex h-10 items-center rounded-full bg-white px-5 text-sm font-medium text-ink transition-colors hover:bg-neutral-200"
                  >
                    Registrar visita
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Resumo({ p }: { p: Pedido }) {
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-lg">{formatarPeriodo(p.inicio, p.fim)}</p>
        <p className="text-right">
          <span className="block text-lg">{formatarReais(dividirValor(p.total).liquido)}</span>
          <span className="block text-xs text-muted">
            você recebe · {formatarReais(p.total)} − {COMISSAO_TEXTO} ZELLO
          </span>
        </p>
      </div>
      <p className="mt-1 text-sm text-muted">
        {p.proprietarioNome ?? "Proprietário"} · {p.casa.tipo === "casa" ? "Casa" : "Apartamento"} ·{" "}
        {p.bairro ?? "Belo Horizonte"}
      </p>
      <p className="mt-3 text-sm text-white/80">
        {p.cuidados.map((c) => nomeServico(c.slug)).join(" · ")}
      </p>
      {p.casa.animais && <p className="mt-2 text-xs text-muted">Animais: {p.casa.animais}</p>}
    </>
  );
}
