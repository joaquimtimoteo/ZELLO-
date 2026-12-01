"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EscolherEstrelas, Estrelas } from "@/components/Estrelas";
import { IconeVoltar } from "@/components/icones";
import { PainelShell, useConta } from "@/components/painel";
import { catalogo } from "@/lib/catalogo";
import {
  avaliarPedido,
  buscarPedido,
  estadoPagamento,
  podeAvaliar,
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
    buscarPedido(id).then(setPedido);
  }, []);

  if (!conta || pedido === undefined) return null;

  if (!pedido || pedido.proprietarioId !== conta.id) {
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

      <Avaliacao pedido={pedido} aoAvaliar={() => buscarPedido(pedido.id).then(setPedido)} />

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
                  <span className="absolute -left-[29px] top-1.5 h-2 w-2 rounded-full bg-champagne" />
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
            <h2 className="text-lg">Pagamento</h2>
            {pedido.pagamento ? (
              <dl className="mt-3 divide-y divide-line border-y border-line">
                <div className="flex justify-between gap-3 py-3">
                  <dt className="text-muted">Valor</dt>
                  <dd>{formatarReais(pedido.pagamento.valor)}</dd>
                </div>
                <div className="flex justify-between gap-3 py-3">
                  <dt className="text-muted">Método</dt>
                  <dd>
                    {pedido.pagamento.metodo === "carteira"
                      ? "Saldo ZELLO"
                      : pedido.pagamento.metodo === "pix"
                      ? "Pix"
                      : `Cartão final ${pedido.pagamento.cartaoFinal}`}
                  </dd>
                </div>
                <div className="flex justify-between gap-3 py-3">
                  <dt className="text-muted">Situação</dt>
                  <dd>
                    {{
                      pendente: "Pendente",
                      retido: "Retido até o fim da ausência",
                      liberado: "Liberado ao profissional",
                      reembolsado: "Reembolsado",
                    }[estadoPagamento(pedido)]}
                  </dd>
                </div>
              </dl>
            ) : (
              <div className="mt-3">
                <p className="text-muted">O pagamento ainda não foi feito.</p>
                <Link
                  href={`/painel/pagamento?pedido=${pedido.id}`}
                  className="mt-3 inline-flex h-10 items-center rounded-full bg-champagne px-5 font-medium text-ink"
                >
                  Pagar agora
                </Link>
              </div>
            )}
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

function Avaliacao({ pedido, aoAvaliar }: { pedido: Pedido; aoAvaliar: () => void }) {
  const [nota, setNota] = useState(0);
  const [comentario, setComentario] = useState("");
  const [erro, setErro] = useState<string>();

  // Já avaliado: mostra a avaliação feita
  if (pedido.avaliacao) {
    return (
      <section className="mt-10 rounded-xl border border-line p-6">
        <p className="text-sm text-muted">A sua avaliação de {pedido.profissionalNome}</p>
        <div className="mt-3">
          <Estrelas nota={pedido.avaliacao.nota} tamanho="h-5 w-5" />
        </div>
        {pedido.avaliacao.comentario && (
          <p className="mt-3 text-white/80">{pedido.avaliacao.comentario}</p>
        )}
      </section>
    );
  }

  if (!podeAvaliar(pedido)) return null;

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!nota) return setErro("Escolha uma nota de 1 a 5.");
    if (nota <= 2 && comentario.trim().length < 10)
      return setErro("Conte-nos em poucas palavras o que deu errado.");
    const resultado = await avaliarPedido(pedido, nota, comentario);
    if (resultado.erro) return setErro(resultado.erro);
    aoAvaliar();
  }

  return (
    <section className="mt-10 rounded-xl border border-white/40 p-6">
      <h2 className="text-lg">Como foi o trabalho de {pedido.profissionalNome}?</h2>
      <p className="mt-1 text-sm text-muted">
        A sua avaliação aparece no perfil do profissional e ajuda outros proprietários a escolher.
      </p>
      <form onSubmit={enviar} noValidate className="mt-6 space-y-5">
        <EscolherEstrelas valor={nota} onChange={setNota} />
        <textarea
          rows={3}
          value={comentario}
          onChange={(e) => setComentario(e.target.value)}
          placeholder="Comentário (opcional). Ex.: muito cuidadoso com as plantas e sempre enviou fotos."
          className="w-full rounded-lg border border-line bg-transparent px-4 py-3 outline-none placeholder:text-muted/60 focus:border-white/60"
        />
        {erro && <p className="text-sm text-red-300">{erro}</p>}
        <button
          type="submit"
          className="h-11 rounded-full bg-champagne px-6 text-sm font-medium text-ink transition-colors hover:bg-paper"
        >
          Enviar avaliação
        </button>
      </form>
    </section>
  );
}
