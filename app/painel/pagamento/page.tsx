"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BotaoPrincipal, Campo } from "@/components/form";
import { meuSaldo, pagarComSaldo } from "@/lib/carteira";
import { IconeVoltar } from "@/components/icones";
import { PainelShell, useConta } from "@/components/painel";
import { catalogo } from "@/lib/catalogo";
import {
  cartaoValido,
  formatarCartao,
  formatarValidade,
  validadeValida,
} from "@/lib/financeiro";
import {
  buscarPedido,
  formatarPeriodo,
  formatarReais,
  pagarPedido,
  type Pedido,
} from "@/lib/pedidos";

const nomeServico = (slug: string) => catalogo.find((s) => s.slug === slug)?.nome ?? slug;

export default function PagamentoPedido() {
  const router = useRouter();
  const [conta] = useConta();
  const [pedido, setPedido] = useState<Pedido | null>();
  const [metodo, setMetodo] = useState<"carteira" | "pix" | "cartao">("carteira");
  const [saldo, setSaldo] = useState<number | null>(null);
  const [cartao, setCartao] = useState("");
  const [validade, setValidade] = useState("");
  const [erros, setErros] = useState<Record<string, string | undefined>>({});
  const [processando, setProcessando] = useState(false);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("pedido") ?? "";
    buscarPedido(id).then(setPedido);
    meuSaldo().then((s) => setSaldo(s.disponivel));
  }, []);

  if (!conta || pedido === undefined) return null;

  if (!pedido || pedido.proprietarioId !== conta.id) {
    return (
      <PainelShell>
        <p className="text-muted">Este pedido não foi encontrado na sua conta.</p>
        <Link href="/painel" className="mt-4 inline-block underline">
          Voltar ao painel
        </Link>
      </PainelShell>
    );
  }

  if (pedido.pagamento) {
    return (
      <PainelShell>
        <h1 className="text-4xl font-light">Pagamento confirmado</h1>
        <p className="mt-3 text-muted">
          {formatarReais(pedido.pagamento.valor)} pagos em{" "}
          {new Date(pedido.pagamento.pagoEm).toLocaleDateString("pt-BR")}.
        </p>
        <Link
          href={`/painel/ausencia?id=${pedido.id}`}
          className="mt-8 inline-flex h-11 items-center rounded-full bg-white px-6 text-sm font-medium text-ink"
        >
          Ver a ausência
        </Link>
      </PainelShell>
    );
  }

  async function concluir(final4?: string) {
    if (!pedido) return;
    setProcessando(true);
    // Demonstração: o pagamento é registado na base de dados sem cobrança real
    const resultado =
      metodo === "carteira" ? await pagarComSaldo(pedido.id) : await pagarPedido(pedido.id, metodo, final4);
    if (resultado.erro) {
      setProcessando(false);
      setErros({ pagamento: resultado.erro });
      return;
    }
    router.push(`/painel/ausencia?id=${pedido.id}`);
  }

  function pagarComCartao(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const novos = {
      cartao: cartaoValido(cartao) ? undefined : "Número de cartão inválido.",
      nome: String(f.get("nome") ?? "").trim().length >= 3 ? undefined : "Informe o nome impresso no cartão.",
      validade: validadeValida(validade) ? undefined : "Validade inválida ou vencida.",
      cvv: /^\d{3,4}$/.test(String(f.get("cvv") ?? "")) ? undefined : "CVV com 3 ou 4 dígitos.",
    };
    setErros(novos);
    if (Object.values(novos).some(Boolean)) return;
    concluir(cartao.replace(/\D/g, "").slice(-4));
  }

  return (
    <PainelShell>
      <Link
        href="/painel"
        className="inline-flex items-center gap-1 text-sm text-muted transition-colors hover:text-white"
      >
        <IconeVoltar className="h-4 w-4" />
        Pagar depois
      </Link>

      <h1 className="mt-10 text-4xl font-light">Pagamento</h1>
      <p className="mt-3 max-w-xl text-muted">
        O valor fica retido pela ZELLO e só é liberado ao profissional depois da sua ausência. Se o
        profissional recusar o pedido, o valor volta para você.
      </p>

      <div className="mt-12 grid gap-12 lg:grid-cols-[1fr_340px]">
        <div className="max-w-xl">
          {/* Método */}
          <div className="grid grid-cols-3 gap-2">
            {(["carteira", "pix", "cartao"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMetodo(m)}
                aria-pressed={metodo === m}
                className={`h-12 rounded-lg border text-sm transition-colors ${
                  metodo === m ? "border-white bg-white text-ink" : "border-line text-white/80 hover:border-white/40"
                }`}
              >
                {m === "carteira" ? "Saldo ZELLO" : m === "pix" ? "Pix" : "Cartão de crédito"}
              </button>
            ))}
          </div>

          {erros.pagamento && <p className="mt-6 text-sm text-red-300">{erros.pagamento}</p>}

          {metodo === "carteira" ? (
            <div className="mt-8">
              <div className="rounded-xl border border-line p-6">
                <p className="text-sm text-muted">Saldo disponível</p>
                <p className="mt-1 text-3xl font-light">{saldo === null ? "…" : formatarReais(saldo)}</p>
                {saldo !== null && saldo < pedido.total && (
                  <p className="mt-3 text-sm text-white/80">
                    Faltam {formatarReais(pedido.total - saldo)}.{" "}
                    <Link href="/painel/carteira" className="underline">
                      Adicionar saldo
                    </Link>
                  </p>
                )}
              </div>
              <div className="mt-6">
                <BotaoPrincipal
                  type="button"
                  onClick={() => concluir()}
                  disabled={processando || saldo === null || saldo < pedido.total}
                >
                  {processando ? "Confirmando pagamento…" : `Pagar ${formatarReais(pedido.total)} com saldo`}
                </BotaoPrincipal>
              </div>
            </div>
          ) : metodo === "pix" ? (
            <div className="mt-8">
              <div className="rounded-xl border border-dashed border-white/20 p-6">
                <p className="text-xs uppercase tracking-wider text-muted">Demonstração</p>
                <p className="mt-2 text-sm text-white/80">
                  Na versão final, aparece aqui o código Pix gerado pelo processador de pagamentos.
                  Nesta demonstração nenhum valor é cobrado.
                </p>
              </div>
              <div className="mt-6">
                <BotaoPrincipal type="button" onClick={() => concluir()} disabled={processando}>
                  {processando ? "Confirmando pagamento…" : `Simular pagamento Pix de ${formatarReais(pedido.total)}`}
                </BotaoPrincipal>
              </div>
            </div>
          ) : (
            <form onSubmit={pagarComCartao} noValidate className="mt-8 space-y-5">
              <p className="rounded-lg border border-dashed border-white/20 p-4 text-sm text-white/80">
                Demonstração: nenhum valor é cobrado e o número do cartão não é guardado. Use o
                cartão de teste <span className="whitespace-nowrap">4242 4242 4242 4242</span>.
              </p>
              <Campo
                rotulo="Número do cartão"
                inputMode="numeric"
                autoComplete="off"
                value={cartao}
                onChange={(e) => setCartao(formatarCartao(e.target.value))}
                erro={erros.cartao}
              />
              <Campo rotulo="Nome impresso no cartão" name="nome" autoComplete="off" erro={erros.nome} />
              <div className="grid grid-cols-2 gap-4">
                <Campo
                  rotulo="Validade"
                  placeholder="MM/AA"
                  inputMode="numeric"
                  autoComplete="off"
                  value={validade}
                  onChange={(e) => setValidade(formatarValidade(e.target.value))}
                  erro={erros.validade}
                />
                <Campo rotulo="CVV" name="cvv" inputMode="numeric" maxLength={4} autoComplete="off" erro={erros.cvv} />
              </div>
              <BotaoPrincipal type="submit" disabled={processando}>
                {processando ? "Confirmando pagamento…" : `Pagar ${formatarReais(pedido.total)}`}
              </BotaoPrincipal>
            </form>
          )}
        </div>

        {/* Resumo */}
        <aside className="h-fit rounded-xl border border-line p-6 text-sm">
          <p className="text-muted">{formatarPeriodo(pedido.inicio, pedido.fim)}</p>
          <p className="mt-1 text-lg">{pedido.profissionalNome}</p>
          <ul className="mt-5 divide-y divide-line border-y border-line">
            {pedido.itens.map((i) => (
              <li key={i.slug} className="flex justify-between gap-3 py-3">
                <span>
                  {nomeServico(i.slug)}
                  <span className="block text-xs text-muted">
                    {i.visitas} × {formatarReais(i.precoVisita)}
                  </span>
                </span>
                <span>{formatarReais(i.visitas * i.precoVisita)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex justify-between text-base">
            <span>Total</span>
            <span>{formatarReais(pedido.total)}</span>
          </div>
          <p className="mt-2 text-xs text-muted">Sem taxas adicionais para o proprietário.</p>
        </aside>
      </div>
    </PainelShell>
  );
}
