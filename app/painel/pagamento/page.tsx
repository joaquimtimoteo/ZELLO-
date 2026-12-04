"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BotaoPrincipal, Campo } from "@/components/form";
import { meuSaldo, pagarComSaldo } from "@/lib/carteira";
import { IconeVoltar } from "@/components/icones";
import { PainelShell, useConta } from "@/components/painel";
import { catalogo } from "@/lib/catalogo";
import {
  buscarPedido,
  formatarPeriodo,
  formatarReais,
  confirmarRetorno,
  pagarPedidoNaStripe,
  type Pedido,
} from "@/lib/pedidos";

const nomeServico = (slug: string) => catalogo.find((s) => s.slug === slug)?.nome ?? slug;

export default function PagamentoPedido() {
  const router = useRouter();
  const [conta] = useConta();
  const [pedido, setPedido] = useState<Pedido | null>();
  const [metodo, setMetodo] = useState<"carteira" | "stripe">("stripe");
  const [saldo, setSaldo] = useState<number | null>(null);
  const [erro, setErro] = useState<string>();
  const [processando, setProcessando] = useState(false);
  // Regresso da Stripe: "confirmando" enquanto o Pix compensa; "demorado" se passar de ~1 minuto
  const [retorno, setRetorno] = useState<"confirmando" | "demorado" | "erro" | null>(null);
  const iniciado = useRef(false);

  useEffect(() => {
    if (iniciado.current) return;
    iniciado.current = true;
    const params = new URLSearchParams(window.location.search);
    const id = params.get("pedido") ?? "";
    const sessao = params.get("sessao");
    meuSaldo().then((s) => setSaldo(s.disponivel));

    if (!sessao) {
      buscarPedido(id).then(setPedido);
      return;
    }

    // Confirma na Stripe sem esperar pelo webhook; repete durante 1 minuto (Pix)
    setRetorno("confirmando");
    let tentativas = 0;
    let erros = 0;
    const verificar = async () => {
      const r = await confirmarRetorno(sessao).catch(() => ({ estado: "erro" as const }));
      const p = await buscarPedido(id).catch(() => undefined);
      if (p !== undefined) setPedido(p);
      // Erro do servidor: tenta mais 2 vezes e depois mostra o erro em vez de esperar 1 minuto
      if (r.estado === "erro" && !p?.pagamento) {
        if (++erros >= 3) return setRetorno("erro");
        return setTimeout(verificar, 3000);
      }
      if (r.estado !== "pendente" || p?.pagamento) {
        setRetorno(null);
        window.history.replaceState(null, "", `/painel/pagamento?pedido=${id}`);
        return;
      }
      if (++tentativas >= 20) return setRetorno("demorado");
      setTimeout(verificar, 3000);
    };
    verificar();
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

  if (retorno && !pedido.pagamento) {
    return (
      <PainelShell>
        <h1 className="text-4xl font-light">
          {retorno === "confirmando"
            ? "Confirmando o pagamento"
            : retorno === "erro"
              ? "Não foi possível confirmar o pagamento"
              : "O pagamento ainda não foi confirmado"}
        </h1>
        <p className="mt-3 max-w-xl text-muted">
          {retorno === "erro"
            ? "Não conseguimos confirmar o pagamento agora. Se já pagou, não pague de novo: a confirmação chega sozinha e o pedido aparece como pago no painel. Se não aparecer em alguns minutos, fale com o suporte."
            : retorno === "confirmando"
            ? "Estamos à espera da confirmação da Stripe. Com Pix, isto leva alguns segundos depois de pagar."
            : "Se já pagou, a confirmação chega sozinha e o pedido aparece como pago no painel. Pode fechar esta página."}
        </p>
        <Link href="/painel" className="mt-8 inline-block underline">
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
          className="mt-8 inline-flex h-11 items-center rounded-full bg-champagne px-6 text-sm font-medium text-ink"
        >
          Ver a ausência
        </Link>
      </PainelShell>
    );
  }

  async function concluir() {
    if (!pedido) return;
    setProcessando(true);
    setErro(undefined);
    if (metodo === "carteira") {
      const r = await pagarComSaldo(pedido.id);
      if (r.erro) {
        setProcessando(false);
        return setErro(r.erro);
      }
      return router.push(`/painel/ausencia?id=${pedido.id}`);
    }
    // Pix ou cartão: o cliente paga na página segura da Stripe e volta para aqui
    const r = await pagarPedidoNaStripe(pedido.id);
    if (r.url) return window.location.assign(r.url);
    setProcessando(false);
    setErro(
      r.pendente
        ? "Já existe um Pix gerado para este pedido, à espera de compensação. Assim que for pago, o pedido fica confirmado."
        : (r.erro ?? "Não foi possível abrir o pagamento."),
    );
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
          <div className="grid grid-cols-2 gap-2">
            {(["stripe", "carteira"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMetodo(m)}
                aria-pressed={metodo === m}
                className={`h-12 rounded-lg border text-sm transition-colors ${
                  metodo === m ? "border-white bg-white text-ink" : "border-line text-white/80 hover:border-white/40"
                }`}
              >
                {m === "carteira" ? "Saldo ZELLO" : "Pix ou cartão"}
              </button>
            ))}
          </div>

          {erro && <p className="mt-6 text-sm text-red-300">{erro}</p>}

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
          ) : (
            <div className="mt-8">
              <div className="rounded-xl border border-line p-6 text-sm text-white/80">
                <p>
                  O pagamento é feito na página segura da Stripe, com Pix ou cartão de crédito. A ZELLO
                  não vê nem guarda os dados do seu cartão.
                </p>
                <p className="mt-3 text-muted">Com Pix, o código vale por 1 hora.</p>
              </div>
              <div className="mt-6">
                <BotaoPrincipal type="button" onClick={() => concluir()} disabled={processando}>
                  {processando ? "Abrindo o pagamento…" : `Pagar ${formatarReais(pedido.total)}`}
                </BotaoPrincipal>
              </div>
            </div>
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
