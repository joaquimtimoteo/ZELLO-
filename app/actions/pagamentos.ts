"use server";

// Pagamentos reais pela Stripe Checkout: pagar um pedido e depositar saldo na carteira.
import { consulta, mensagemDeErro } from "@/lib/db";
import { exigirUsuario } from "@/lib/auth/sessao";
import { checkoutEmCurso, criarCheckout, processarSessao } from "@/lib/cobrancas";

type Resposta = { url?: string; pendente?: boolean; erro?: string };

const ERRO_STRIPE = "Não foi possível abrir o pagamento. Tente de novo em instantes.";

export async function pagarPedidoNaStripe(pedidoId: string): Promise<Resposta> {
  const u = await exigirUsuario();
  try {
    const [pedido] = await consulta<{ total: string; inicio: string; fim: string }>(
      `select p.total, p.inicio::text, p.fim::text from public.pedidos p
        where p.id = $1 and p.proprietario_id = $2 and p.estado in ('aguardando', 'confirmado')
          and not exists (select 1 from public.pagamentos g where g.pedido_id = p.id)`,
      [pedidoId, u.id],
    );
    if (!pedido) return { erro: "Este pedido não pode ser pago." };

    const emCurso = await checkoutEmCurso(pedidoId, u.id);
    if (emCurso && "url" in emCurso) return { url: emCurso.url };
    if (emCurso) return { pendente: true };

    const url = await criarCheckout({
      usuario: u,
      tipo: "pedido",
      valor: Number(pedido.total),
      descricao: `ZELLO · Cuidados de ${pedido.inicio.split("-").reverse().join("/")} a ${pedido.fim.split("-").reverse().join("/")}`,
      pedidoId,
      voltarPara: `/painel/pagamento?pedido=${pedidoId}`,
    });
    return { url };
  } catch (e) {
    console.error("[stripe] checkout do pedido:", mensagemDeErro(e));
    return { erro: ERRO_STRIPE };
  }
}

export async function depositarNaCarteira(valor: number): Promise<Resposta> {
  const u = await exigirUsuario();
  if (!Number.isFinite(valor) || valor < 10 || valor > 20000) {
    return { erro: "O valor do depósito deve estar entre R$ 10 e R$ 20.000." };
  }
  try {
    const url = await criarCheckout({
      usuario: u,
      tipo: "carga",
      valor: Math.round(valor * 100) / 100,
      descricao: "ZELLO · Depósito na carteira",
      voltarPara: "/painel/carteira",
    });
    return { url };
  } catch (e) {
    console.error("[stripe] checkout do depósito:", mensagemDeErro(e));
    return { erro: ERRO_STRIPE };
  }
}

// Chamado quando o cliente volta da Stripe: confirma já, sem esperar pelo webhook.
// Pix pode demorar alguns segundos a compensar; nesse caso devolve "pendente".
// Um erro do servidor devolve "erro" (e não "pendente"), para a página não ficar à espera para sempre.
export async function confirmarRetorno(
  sessaoId: string,
): Promise<{ estado: "pago" | "pendente" | "invalido" | "erro" }> {
  const u = await exigirUsuario();
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessaoId)) return { estado: "invalido" };
  const dono = await consulta("select 1 from public.cobrancas where sessao_id = $1 and usuario_id = $2", [
    sessaoId,
    u.id,
  ]);
  if (!dono.length) return { estado: "invalido" };
  try {
    const r = await processarSessao(sessaoId);
    return { estado: r === "pendente" ? "pendente" : "pago" };
  } catch (e) {
    console.error("[stripe] confirmar retorno:", sessaoId, mensagemDeErro(e));
    return { estado: "erro" };
  }
}
