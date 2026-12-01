// Cobranças pela Stripe Checkout (Pix e cartão). Usar APENAS no servidor.
// O dinheiro entra na conta da ZELLO; o pedido (ou o depósito na carteira) só é
// confirmado quando a Stripe diz que está pago — pelo webhook ou no regresso do cliente.
import type Stripe from "stripe";
import { consulta, mensagemDeErro } from "@/lib/db";
import { stripe, urlBase } from "@/lib/stripe";

export type TipoCobranca = "pedido" | "carga";

const MINUTOS_PARA_PAGAR = 60; // a Stripe exige pelo menos 30

// Cria a sessão de Checkout e regista a cobrança. Devolve o endereço para onde levar o cliente.
export async function criarCheckout(dados: {
  usuario: { id: string; email: string };
  tipo: TipoCobranca;
  valor: number; // em reais
  descricao: string;
  pedidoId?: string;
  voltarPara: string; // caminho da app, ex.: /painel/pagamento?pedido=...
}): Promise<string> {
  const centavos = Math.round(dados.valor * 100);
  const separador = dados.voltarPara.includes("?") ? "&" : "?";
  const metadata = { tipo: dados.tipo, usuario: dados.usuario.id, pedido: dados.pedidoId ?? "" };

  const sessao = await stripe().checkout.sessions.create({
    mode: "payment",
    locale: "pt-BR",
    currency: "brl",
    allowed_payment_method_types: ["card", "pix"],
    payment_method_options: { pix: { expires_after_seconds: MINUTOS_PARA_PAGAR * 60 } },
    line_items: [
      {
        quantity: 1,
        price_data: { currency: "brl", unit_amount: centavos, product_data: { name: dados.descricao } },
      },
    ],
    customer_email: dados.usuario.email || undefined,
    client_reference_id: dados.usuario.id,
    metadata,
    payment_intent_data: { metadata, description: dados.descricao },
    expires_at: Math.floor(Date.now() / 1000) + MINUTOS_PARA_PAGAR * 60,
    success_url: `${urlBase()}${dados.voltarPara}${separador}sessao={CHECKOUT_SESSION_ID}`,
    cancel_url: `${urlBase()}${dados.voltarPara}`,
  });

  await consulta(
    `insert into public.cobrancas (sessao_id, usuario_id, tipo, pedido_id, valor, url, expira_em)
     values ($1, $2, $3, $4, $5, $6, to_timestamp($7))`,
    [sessao.id, dados.usuario.id, dados.tipo, dados.pedidoId ?? null, centavos / 100, sessao.url, sessao.expires_at],
  );

  if (!sessao.url) throw new Error("A Stripe não devolveu o endereço do Checkout");
  return sessao.url;
}

// Se o pedido já tem um Checkout em curso, reaproveita-o (evita cobrar duas vezes)
export async function checkoutEmCurso(pedidoId: string, usuarioId: string): Promise<
  { url: string } | { pendente: true } | null
> {
  const abertas = await consulta<{ sessao_id: string }>(
    `select sessao_id from public.cobrancas
      where pedido_id = $1 and usuario_id = $2 and estado = 'aberta' and expira_em > now() + interval '5 minutes'
      order by criado_em desc limit 1`,
    [pedidoId, usuarioId],
  );
  if (!abertas.length) return null;
  const sessao = await stripe().checkout.sessions.retrieve(abertas[0].sessao_id);
  if (sessao.status === "open" && sessao.url) return { url: sessao.url };
  // Pix gerado e ainda por compensar: não abrir outra cobrança
  if (sessao.status === "complete" && sessao.payment_status === "unpaid") return { pendente: true };
  return null;
}

export type ResultadoSessao = "pedido" | "carga" | "credito" | "ja_processada" | "pendente" | "ignorada";

// Lê a sessão na Stripe e, se estiver paga, confirma a cobrança na base de dados.
// Pode ser chamada várias vezes para a mesma sessão (webhook repetido, cliente a recarregar a página).
export async function processarSessao(sessaoId: string): Promise<ResultadoSessao> {
  const [cob] = await consulta<{ estado: string }>("select estado from public.cobrancas where sessao_id = $1", [
    sessaoId,
  ]);
  if (!cob) return "ignorada"; // sessão que não foi criada por esta app
  if (cob.estado === "paga") return "ja_processada";

  const sessao = await stripe().checkout.sessions.retrieve(sessaoId, {
    expand: ["payment_intent.latest_charge"],
  });
  if (sessao.payment_status !== "paid") return "pendente";

  const intencao = sessao.payment_intent as Stripe.PaymentIntent | null;
  const cobranca = (intencao?.latest_charge ?? null) as Stripe.Charge | null;
  const detalhes = cobranca?.payment_method_details;
  const metodo = detalhes?.type === "pix" ? "pix" : "cartao";
  const cartaoFinal = detalhes?.card?.last4 ?? null;

  const [linha] = await consulta<{ resultado: ResultadoSessao }>(
    "select public.confirmar_cobranca($1, $2, $3, $4, $5) as resultado",
    [sessaoId, (sessao.amount_total ?? 0) / 100, metodo, cartaoFinal, intencao?.id ?? null],
  );
  return linha?.resultado ?? "pendente";
}

export async function expirarSessao(sessaoId: string) {
  await consulta("select public.expirar_cobranca($1)", [sessaoId]);
}

// Reembolsa na Stripe um pedido pago por Pix/cartão. Se a Stripe falhar, o valor vai para o saldo ZELLO.
export async function reembolsarPedido(pedidoId: string) {
  const [pag] = await consulta<{ payment_intent: string | null; usuario_id: string; valor: string }>(
    `select c.payment_intent, c.usuario_id, g.valor
       from public.pagamentos g join public.cobrancas c on c.sessao_id = g.cobranca
      where g.pedido_id = $1`,
    [pedidoId],
  );
  if (!pag?.payment_intent) return; // pago com saldo: a base de dados já devolveu à carteira

  try {
    await stripe().refunds.create({ payment_intent: pag.payment_intent }, { idempotencyKey: `reembolso-${pedidoId}` });
  } catch (e) {
    console.error("[stripe] reembolso falhou, valor creditado na carteira:", pedidoId, mensagemDeErro(e));
    await consulta(
      `insert into public.movimentos (usuario_id, tipo, valor, pedido_id, descricao)
       values ($1, 'reembolso', $2, $3, 'Reembolso de pedido recusado')`,
      [pag.usuario_id, pag.valor, pedidoId],
    );
  }
}
