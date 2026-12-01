"use server";

import { redirect } from "next/navigation";
import { consulta } from "@/lib/db";
import { exigirUsuario } from "@/lib/auth/sessao";
import { stripe, urlBase } from "@/lib/stripe";

export async function iniciarRecebimento() {
  const usuario = await exigirUsuario();

  const existente = await consulta<{ stripe_account_id: string }>(
    "select stripe_account_id from contas_recebimento where profissional = $1",
    [usuario.id],
  );

  let contaId = existente[0]?.stripe_account_id;

  if (!contaId) {
    const conta = await stripe().accounts.create({
      type: "express",
      country: "BR",
      email: usuario.email,
      capabilities: { transfers: { requested: true } },
      metadata: { profissional: usuario.id },
    });
    contaId = conta.id;
    await consulta(
      "insert into contas_recebimento (profissional, stripe_account_id) values ($1, $2)",
      [usuario.id, contaId],
    );
  }

  const link = await stripe().accountLinks.create({
    account: contaId,
    type: "account_onboarding",
    refresh_url: `${urlBase()}/painel/perfil?recebimento=refazer`,
    return_url: `${urlBase()}/painel/perfil?recebimento=ok`,
  });

  redirect(link.url);
}

export async function sincronizarRecebimento(contaId: string) {
  const conta = await stripe().accounts.retrieve(contaId);
  const ativo = conta.details_submitted && conta.payouts_enabled;
  await consulta(
    "update contas_recebimento set estado = $2, atualizado_em = now() where stripe_account_id = $1",
    [contaId, ativo ? "ativo" : "pendente"],
  );
}
