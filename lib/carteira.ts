// Carteira ZELLO: saldo e movimentos de cada usuário (regras em supabase/carteira.sql).
import { createClient } from "@/lib/supabase/client";

export type TipoMovimento = "carga" | "pagamento" | "recebimento" | "reembolso" | "saque";

export type Movimento = {
  id: string;
  tipo: TipoMovimento;
  valor: number;
  retido: boolean;
  pedidoId?: string;
  descricao: string;
  chavePix?: string;
  saquePagoEm?: string;
  criadoEm: string;
  usuarioNome?: string; // só na administração
};

export type Saldo = { disponivel: number; retido: number };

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
  usuarioNome: (Array.isArray(m.usuario) ? m.usuario[0] : m.usuario)?.nome,
});
/* eslint-enable @typescript-eslint/no-explicit-any */

// Traduz os erros da base de dados para o usuário
function mensagem(erro: { message: string }) {
  const m = erro.message;
  if (m.includes("Saldo insuficiente")) return "Saldo insuficiente.";
  if (m.includes("entre R$")) return "O valor da carga deve estar entre R$ 10 e R$ 20.000.";
  if (m.includes("saque mínimo")) return "O saque mínimo é de R$ 20.";
  if (m.includes("chave Pix")) return "Informe a chave Pix.";
  if (m.includes("já pago")) return "Este pedido já foi pago.";
  return "Não foi possível concluir. Tente de novo.";
}

export async function meuSaldo(): Promise<Saldo> {
  const { data } = await createClient().rpc("meu_saldo");
  const linha = Array.isArray(data) ? data[0] : data;
  return { disponivel: Number(linha?.disponivel ?? 0), retido: Number(linha?.retido ?? 0) };
}

export async function meusMovimentos(): Promise<Movimento[]> {
  const supabase = createClient();
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return [];
  const { data } = await supabase
    .from("movimentos")
    .select("*")
    .eq("usuario_id", u.user.id)
    .order("criado_em", { ascending: false })
    .limit(100);
  return (data ?? []).map(paraMovimento);
}

export async function carregarCarteira(valor: number, metodo: "pix" | "cartao") {
  const { error } = await createClient().rpc("carregar_carteira_demonstracao", {
    p_valor: valor,
    p_metodo: metodo,
  });
  return error ? { erro: mensagem(error) } : {};
}

export async function pagarComSaldo(pedidoId: string) {
  const { error } = await createClient().rpc("pagar_pedido_com_saldo", { p_pedido: pedidoId });
  return error ? { erro: mensagem(error) } : {};
}

export async function solicitarSaque(valor: number, chavePix: string) {
  const { error } = await createClient().rpc("solicitar_saque", { p_valor: valor, p_chave_pix: chavePix });
  return error ? { erro: mensagem(error) } : {};
}

/* ---------- Administração ---------- */

export async function saquesPorPagar(): Promise<Movimento[]> {
  const { data } = await createClient()
    .from("movimentos")
    .select("*, usuario:profiles(nome)")
    .eq("tipo", "saque")
    .is("saque_pago_em", null)
    .order("criado_em");
  return (data ?? []).map(paraMovimento);
}

export async function marcarSaquePago(id: string) {
  const { error } = await createClient().rpc("marcar_saque_pago", { p_movimento: id });
  return error ? { erro: "Não foi possível marcar como pago." } : {};
}
