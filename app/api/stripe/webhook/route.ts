import type Stripe from "stripe";
import { consulta } from "@/lib/db";
import { stripe } from "@/lib/stripe";
import { sincronizarRecebimento } from "@/app/actions/recebimento";
import { expirarSessao, processarSessao } from "@/lib/cobrancas";

export async function POST(req: Request) {
  const assinatura = req.headers.get("stripe-signature");
  const segredo = process.env.STRIPE_WEBHOOK_SECRET;
  if (!assinatura || !segredo) return new Response("configuração ausente", { status: 400 });

  const corpo = await req.text();

  // Aceita vários segredos separados por vírgula (destino da conta + destino do Connect)
  let evento: Stripe.Event | null = null;
  for (const s of segredo.split(",").map((x) => x.trim()).filter(Boolean)) {
    try {
      evento = stripe().webhooks.constructEvent(corpo, assinatura, s);
      break;
    } catch {}
  }
  if (!evento) return new Response("assinatura inválida", { status: 400 });

  const novo = await consulta<{ id: string }>(
    "insert into eventos_stripe (id, tipo) values ($1, $2) on conflict do nothing returning id",
    [evento.id, evento.type],
  );
  if (novo.length === 0) return Response.json({ duplicado: true });

  try {
    switch (evento.type) {
      case "account.updated":
        await sincronizarRecebimento((evento.data.object as Stripe.Account).id);
        break;

      // Cartão: chega já pago. Pix: "completed" chega por pagar e o "async_payment_succeeded" confirma.
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const sessao = evento.data.object as Stripe.Checkout.Session;
        const resultado = await processarSessao(sessao.id);
        console.log("[stripe]", evento.type, sessao.id, resultado);
        break;
      }

      case "checkout.session.expired":
      case "checkout.session.async_payment_failed":
        await expirarSessao((evento.data.object as Stripe.Checkout.Session).id);
        break;
    }
  } catch (erro) {
    await consulta("delete from eventos_stripe where id = $1", [evento.id]);
    console.error("[stripe] erro no webhook:", evento.type, erro);
    return new Response("erro", { status: 500 });
  }

  return Response.json({ ok: true });
}
