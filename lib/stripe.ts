import Stripe from "stripe";

let cliente: Stripe | null = null;

export function stripe(): Stripe {
  const chave = process.env.STRIPE_SECRET_KEY;
  if (!chave) throw new Error("STRIPE_SECRET_KEY ausente");
  return (cliente ??= new Stripe(chave));
}

export function urlBase(): string {
  return process.env.APP_URL ?? "http://localhost:3000";
}
