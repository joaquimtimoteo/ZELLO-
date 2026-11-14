// Pedidos, pagamentos, visitas e avaliações no Supabase.
// As regras (preços, totais, quem pode fazer o quê) estão na base de dados: supabase/schema.sql.

import { createClient } from "@/lib/supabase/client";

export type Frequencia = "diaria" | "2dias" | "semanal" | "unica";

export const FREQUENCIAS: { valor: Frequencia; rotulo: string }[] = [
  { valor: "diaria", rotulo: "Todos os dias" },
  { valor: "2dias", rotulo: "A cada 2 dias" },
  { valor: "semanal", rotulo: "Uma vez por semana" },
  { valor: "unica", rotulo: "Uma única vez" },
];

export type Cuidado = { slug: string; frequencia: Frequencia };

export type DadosCasa = {
  tipo: "casa" | "apartamento";
  acesso: string;
  animais: string;
  observacoes: string;
};

export type ItemOrcamento = { slug: string; visitas: number; precoVisita: number };

export type Visita = {
  id: string;
  data: string; // AAAA-MM-DD
  cuidados: string[];
  nota: string;
  foto?: string; // link temporário para ver a foto
  criadaEm: string;
};

export type Avaliacao = { nota: number; comentario: string; criadaEm: string };

export type Pagamento = {
  metodo: "pix" | "cartao" | "carteira";
  cartaoFinal?: string;
  valor: number;
  comissao: number;
  liquidoProfissional: number;
  pagoEm: string;
  reembolsadoEm?: string;
};

export type EstadoPedido = "aguardando" | "confirmado" | "recusado" | "cancelado";

export type Pedido = {
  id: string;
  proprietarioId: string;
  proprietarioNome?: string;
  bairro?: string;
  inicio: string;
  fim: string;
  cuidados: Cuidado[];
  casa: DadosCasa;
  profissionalId: string;
  profissionalNome: string;
  itens: ItemOrcamento[];
  total: number;
  estado: EstadoPedido;
  visitas?: Visita[];
  avaliacao?: Avaliacao;
  pagamento?: Pagamento;
  criadoEm: string;
};

/* ---------- Leitura ---------- */

// Pedido com tudo o que lhe pertence, numa só consulta
const CAMPOS = `
  *,
  pagamento:pagamentos(*),
  visitas(*),
  avaliacao:avaliacoes(*),
  profissional:profiles!pedidos_profissional_id_fkey(nome),
  proprietario:profiles!pedidos_proprietario_id_fkey(nome, bairro)
`;

/* eslint-disable @typescript-eslint/no-explicit-any */
const umSo = (x: any) => (Array.isArray(x) ? x[0] : x) ?? undefined;

function paraPedido(l: any): Pedido {
  const pg = umSo(l.pagamento);
  const av = umSo(l.avaliacao);
  return {
    id: l.id,
    proprietarioId: l.proprietario_id,
    proprietarioNome: umSo(l.proprietario)?.nome,
    bairro: umSo(l.proprietario)?.bairro,
    inicio: l.inicio,
    fim: l.fim,
    cuidados: l.cuidados ?? [],
    casa: l.casa ?? { tipo: "casa", acesso: "", animais: "", observacoes: "" },
    profissionalId: l.profissional_id,
    profissionalNome: umSo(l.profissional)?.nome ?? "Profissional",
    itens: (l.itens ?? []).map((i: any) => ({ ...i, precoVisita: Number(i.precoVisita) })),
    total: Number(l.total),
    estado: l.estado,
    criadoEm: l.criado_em,
    pagamento: pg
      ? {
          metodo: pg.metodo,
          cartaoFinal: pg.cartao_final ?? undefined,
          valor: Number(pg.valor),
          comissao: Number(pg.comissao),
          liquidoProfissional: Number(pg.liquido_profissional),
          pagoEm: pg.pago_em,
          reembolsadoEm: pg.reembolsado_em ?? undefined,
        }
      : undefined,
    avaliacao: av ? { nota: av.nota, comentario: av.comentario, criadaEm: av.criado_em } : undefined,
    visitas: (l.visitas ?? []).map((v: any) => ({
      id: v.id,
      data: v.data,
      cuidados: v.cuidados,
      nota: v.nota,
      foto: v.foto ?? undefined,
      criadaEm: v.criado_em,
    })),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// Troca o caminho de cada foto por um link temporário (1 hora)
async function assinarFotos(pedidos: Pedido[]): Promise<Pedido[]> {
  const caminhos = pedidos.flatMap((p) => (p.visitas ?? []).map((v) => v.foto).filter(Boolean)) as string[];
  if (!caminhos.length) return pedidos;
  const { data } = await createClient().storage.from("visitas").createSignedUrls(caminhos, 3600);
  const links = new Map<string, string>(
    ((data ?? []) as { path: string | null; signedUrl: string }[]).map((d) => [d.path ?? "", d.signedUrl]),
  );
  return pedidos.map((p) => ({
    ...p,
    visitas: p.visitas?.map((v) => ({ ...v, foto: v.foto ? links.get(v.foto) ?? undefined : undefined })),
  }));
}

async function consultar(filtro?: { coluna: string; valor: string }): Promise<Pedido[]> {
  let q = createClient().from("pedidos").select(CAMPOS).order("inicio");
  if (filtro) q = q.eq(filtro.coluna, filtro.valor);
  const { data } = await q;
  return (data ?? []).map(paraPedido);
}

export const pedidosDe = (proprietarioId: string) =>
  consultar({ coluna: "proprietario_id", valor: proprietarioId });

export const pedidosDoProfissional = (profissionalId: string) =>
  consultar({ coluna: "profissional_id", valor: profissionalId });

// Administração (a base de dados só devolve tudo a contas admin)
export const todosOsPedidos = () => consultar();

export async function buscarPedido(id: string): Promise<Pedido | null> {
  const { data } = await createClient().from("pedidos").select(CAMPOS).eq("id", id).maybeSingle();
  if (!data) return null;
  const [pedido] = await assinarFotos([paraPedido(data)]);
  return pedido;
}

/* ---------- Escrita ---------- */

// O total e os valores por visita são calculados pela base de dados
export async function salvarPedido(dados: {
  proprietarioId: string;
  profissionalId: string;
  inicio: string;
  fim: string;
  cuidados: Cuidado[];
  casa: DadosCasa;
}): Promise<{ pedido?: Pedido; erro?: string }> {
  const { data, error } = await createClient()
    .from("pedidos")
    .insert({
      proprietario_id: dados.proprietarioId,
      profissional_id: dados.profissionalId,
      inicio: dados.inicio,
      fim: dados.fim,
      cuidados: dados.cuidados,
      casa: dados.casa,
    })
    .select(CAMPOS)
    .single();
  if (error || !data) return { erro: error?.message.includes("indisponível") ? "Este profissional não está disponível." : "Não foi possível criar o pedido." };
  return { pedido: paraPedido(data) };
}

export async function pagarPedido(id: string, metodo: "pix" | "cartao", cartaoFinal?: string) {
  const { error } = await createClient().rpc("pagar_pedido_demonstracao", {
    p_pedido: id,
    p_metodo: metodo,
    p_cartao_final: cartaoFinal ?? null,
  });
  return error ? { erro: "Não foi possível confirmar o pagamento." } : {};
}

// O profissional aceita ou recusa; recusar reembolsa (na base de dados)
export async function responderPedido(id: string, aceitar: boolean) {
  const { error } = await createClient().rpc("responder_pedido", { p_pedido: id, p_aceitar: aceitar });
  return error ? { erro: "Não foi possível responder ao pedido." } : {};
}

function dataUrlParaBlob(dataUrl: string): Blob {
  const [cabecalho, base64] = dataUrl.split(",");
  const tipo = cabecalho.match(/data:(.*?);/)?.[1] ?? "image/jpeg";
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  return new Blob([bytes], { type: tipo });
}

export async function adicionarVisita(
  pedidoId: string,
  visita: { data: string; cuidados: string[]; nota: string; foto?: string },
): Promise<{ erro?: string }> {
  const supabase = createClient();
  let caminho: string | null = null;

  if (visita.foto) {
    caminho = `${pedidoId}/${Date.now()}.jpg`;
    const { error } = await supabase.storage
      .from("visitas")
      .upload(caminho, dataUrlParaBlob(visita.foto), { contentType: "image/jpeg" });
    if (error) return { erro: "Não foi possível enviar a foto." };
  }

  const { error } = await supabase.from("visitas").insert({
    pedido_id: pedidoId,
    data: visita.data,
    cuidados: visita.cuidados,
    nota: visita.nota,
    foto: caminho,
  });
  return error ? { erro: "Não foi possível registrar a visita." } : {};
}

/* ---------- Avaliações ---------- */

// O proprietário pode avaliar depois da primeira visita registrada, uma vez por pedido
export function podeAvaliar(p: Pedido): boolean {
  return p.estado === "confirmado" && !p.avaliacao && (p.visitas?.length ?? 0) > 0;
}

export async function avaliarPedido(p: Pedido, nota: number, comentario: string) {
  const { error } = await createClient().from("avaliacoes").insert({
    pedido_id: p.id,
    profissional_id: p.profissionalId,
    nota,
    comentario: comentario.trim(),
  });
  return error ? { erro: "Não foi possível enviar a avaliação." } : {};
}

export type ResumoAvaliacoes = {
  media: number;
  total: number;
  recentes: (Avaliacao & { proprietarioNome?: string })[];
};

export async function resumoAvaliacoes(profissionalId: string): Promise<ResumoAvaliacoes> {
  const { data } = await createClient()
    .from("avaliacoes")
    .select("nota, comentario, criado_em, pedido:pedidos(proprietario:profiles!pedidos_proprietario_id_fkey(nome))")
    .eq("profissional_id", profissionalId)
    .order("criado_em", { ascending: false });

  /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
  const lista = (data ?? []) as any[];
  const total = lista.length;
  const media = total ? lista.reduce((s, a) => s + a.nota, 0) / total : 0;
  return {
    media: Math.round(media * 10) / 10,
    total,
    recentes: lista.map((a) => ({
      nota: a.nota,
      comentario: a.comentario,
      criadaEm: a.criado_em,
      proprietarioNome: umSo(umSo(a.pedido)?.proprietario)?.nome,
    })),
  };
}

/* ---------- Situação ---------- */

export function estadoPagamento(p: Pedido): "pendente" | "retido" | "liberado" | "reembolsado" {
  if (!p.pagamento) return "pendente";
  if (p.pagamento.reembolsadoEm) return "reembolsado";
  if (p.estado === "confirmado" && hojeISO() > p.fim) return "liberado";
  return "retido";
}

export function situacao(p: Pedido): string {
  if (!p.pagamento && (p.estado === "aguardando" || p.estado === "confirmado")) return "Pagamento pendente";
  if (p.estado === "aguardando") return "Aguardando resposta";
  if (p.estado === "recusado") return p.pagamento ? "Recusado · valor reembolsado" : "Recusado pelo profissional";
  if (p.estado === "cancelado") return "Cancelado";
  const hoje = hojeISO();
  if (hoje < p.inicio) return "Agendado";
  if (hoje <= p.fim) return "Em andamento";
  return "Concluído";
}

/* ---------- Datas e cálculos ---------- */

function paraData(iso: string) {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(a, m - 1, d);
}

export function hojeISO() {
  const h = new Date();
  return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, "0")}-${String(h.getDate()).padStart(2, "0")}`;
}

export function diasDeAusencia(inicio: string, fim: string) {
  const ms = paraData(fim).getTime() - paraData(inicio).getTime();
  return Math.round(ms / 86_400_000) + 1;
}

// Usado só para a estimativa no ecrã; o valor final é calculado pela base de dados
export function visitas(frequencia: Frequencia, dias: number) {
  switch (frequencia) {
    case "diaria":
      return dias;
    case "2dias":
      return Math.ceil(dias / 2);
    case "semanal":
      return Math.ceil(dias / 7);
    case "unica":
      return 1;
  }
}

export function formatarPeriodo(inicio: string, fim: string) {
  const f = (iso: string) => paraData(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
  return `${f(inicio)} a ${f(fim)}`;
}

export function formatarDia(iso: string) {
  return paraData(iso).toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" });
}

export function formatarReais(valor: number) {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
