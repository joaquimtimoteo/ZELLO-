"use server";

import { consulta, mensagemDeErro } from "@/lib/db";
import { exigirUsuario } from "@/lib/auth/sessao";
import type { Movimento, Saldo } from "@/lib/carteira";

/* eslint-disable @typescript-eslint/no-explicit-any */
const paraMovimento = (m: any): Movimento => ({
  id: m.id,
  tipo: m.tipo,
  valor: Number(m.valor),
  retido: m.retido,
  pedidoId: m.pedido_id ?? undefined,
  descricao: m.descricao,
  chavePix: m.chave_pix ?? undefined,
  saquePagoEm: m.saque_pago_em ?? undefined,
  criadoEm: m.criado_em,
  usuarioNome: m.usuario?.nome,
});
/* eslint-enable @typescript-eslint/no-explicit-any */

// Traduz os erros da base de dados para o usuário
function mensagem(e: unknown) {
  const m = mensagemDeErro(e);
  if (m.includes("Saldo insuficiente")) return "Saldo insuficiente.";
  if (m.includes("entre R$")) return "O valor da carga deve estar entre R$ 10 e R$ 20.000.";
  if (m.includes("saque mínimo")) return "O saque mínimo é de R$ 20.";
  if (m.includes("chave Pix")) return "Informe a chave Pix.";
  if (m.includes("já pago")) return "Este pedido já foi pago.";
  return "Não foi possível concluir. Tente de novo.";
}

export async function meuSaldo(): Promise<Saldo> {
  const u = await exigirUsuario();
  const [linha] = await consulta<{ disponivel: string; retido: string }>(
    "select disponivel, retido from public.saldo_de($1)",
    [u.id],
  );
  return { disponivel: Number(linha?.disponivel ?? 0), retido: Number(linha?.retido ?? 0) };
}

export async function meusMovimentos(): Promise<Movimento[]> {
  const u = await exigirUsuario();
  const linhas = await consulta<{ j: unknown }>(
    "select to_jsonb(m) as j from public.movimentos m where m.usuario_id = $1 order by m.criado_em desc limit 100",
    [u.id],
  );
  return linhas.map((l) => paraMovimento(l.j));
}

export async function carregarCarteira(valor: number, metodo: "pix" | "cartao") {
  const u = await exigirUsuario();
  try {
    await consulta("select public.carregar_carteira_demonstracao($1, $2, $3)", [u.id, valor, metodo]);
    return {};
  } catch (e) {
    return { erro: mensagem(e) };
  }
}

export async function pagarComSaldo(pedidoId: string) {
  const u = await exigirUsuario();
  try {
    await consulta("select public.pagar_pedido_com_saldo($1, $2)", [u.id, pedidoId]);
    return {};
  } catch (e) {
    return { erro: mensagem(e) };
  }
}

export async function solicitarSaque(valor: number, chavePix: string) {
  const u = await exigirUsuario();
  try {
    await consulta("select public.solicitar_saque($1, $2, $3)", [u.id, valor, chavePix]);
    return {};
  } catch (e) {
    return { erro: mensagem(e) };
  }
}

/* ---------- Administração ---------- */

export async function saquesPorPagar(): Promise<Movimento[]> {
  const u = await exigirUsuario();
  if (u.tipo !== "admin") return [];
  const linhas = await consulta<{ j: unknown }>(
    `select to_jsonb(m) || jsonb_build_object('usuario', jsonb_build_object('nome', p.nome)) as j
       from public.movimentos m join public.profiles p on p.id = m.usuario_id
      where m.tipo = 'saque' and m.saque_pago_em is null
      order by m.criado_em`,
    [],
  );
  return linhas.map((l) => paraMovimento(l.j));
}

export async function marcarSaquePago(id: string) {
  const u = await exigirUsuario();
  try {
    await consulta("select public.marcar_saque_pago($1, $2)", [u.id, id]);
    return {};
  } catch {
    return { erro: "Não foi possível marcar como pago." };
  }
}
