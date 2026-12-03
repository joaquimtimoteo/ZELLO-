"use server";

import { consulta, mensagemDeErro } from "@/lib/db";
import { exigirUsuario } from "@/lib/auth/sessao";
import { enviarObjeto, urlLeitura } from "@/lib/armazenamento";
import { reembolsarPedido } from "@/lib/cobrancas";
import type { Cuidado, DadosCasa, Pedido, ResumoAvaliacoes } from "@/lib/pedidos";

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
    // "acesso" só vem da base de dados para quem o pode ver (ver selecionar)
    casa: { tipo: "casa", acesso: "", animais: "", observacoes: "", ...(l.casa ?? {}) },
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

// Cada pedido sai do Postgres já montado em JSON (datas e números chegam certos).
// casa.acesso (onde está a chave, alarme…) é sensível: a base de dados só o devolve ao proprietário
// do pedido e ao profissional depois de o pedido estar pago (sem reembolso) e aceite. Os outros
// recebem a casa sem esse campo, por isso nunca chega ao navegador.
function selecionar(leitor: string) {
  return `
select to_jsonb(p) || jsonb_build_object(
  'casa', case
    when p.proprietario_id = ${leitor}
      or (p.profissional_id = ${leitor} and p.estado = 'confirmado'
          and exists (select 1 from public.pagamentos g where g.pedido_id = p.id and g.reembolsado_em is null))
    then p.casa
    else p.casa - 'acesso'
  end,
  'pagamento', (select to_jsonb(g) from public.pagamentos g where g.pedido_id = p.id),
  'visitas', coalesce((select jsonb_agg(to_jsonb(v) order by v.data, v.criado_em)
                         from public.visitas v where v.pedido_id = p.id), '[]'::jsonb),
  'avaliacao', (select to_jsonb(a) from public.avaliacoes a where a.pedido_id = p.id),
  'profissional', (select jsonb_build_object('nome', x.nome) from public.profiles x where x.id = p.profissional_id),
  'proprietario', (select jsonb_build_object('nome', x.nome, 'bairro', x.bairro)
                     from public.profiles x where x.id = p.proprietario_id)
) as j
from public.pedidos p`;
}

// leitorId: quem está a ver (vem sempre da sessão); decide se casa.acesso é devolvido
async function consultar(onde: string, params: unknown[], leitorId: string): Promise<Pedido[]> {
  const leitor = `$${params.length + 1}::uuid`;
  const linhas = await consulta<{ j: unknown }>(`${selecionar(leitor)} where ${onde} order by p.inicio`, [
    ...params,
    leitorId,
  ]);
  return linhas.map((l) => paraPedido(l.j));
}

// Troca a chave de cada foto por um link temporário (1 hora)
async function assinarFotos(pedidos: Pedido[]): Promise<Pedido[]> {
  return Promise.all(
    pedidos.map(async (p) => ({
      ...p,
      visitas: await Promise.all(
        (p.visitas ?? []).map(async (v) => ({
          ...v,
          foto: v.foto ? await urlLeitura("visitas", v.foto, 3600).catch(() => undefined) : undefined,
        })),
      ),
    })),
  );
}

/* ---------- Leitura (o utilizador vem sempre da sessão) ---------- */

export async function pedidosDe(_proprietarioId?: string): Promise<Pedido[]> {
  const u = await exigirUsuario();
  return consultar("p.proprietario_id = $1", [u.id], u.id);
}

export async function pedidosDoProfissional(_profissionalId?: string): Promise<Pedido[]> {
  const u = await exigirUsuario();
  return consultar("p.profissional_id = $1", [u.id], u.id);
}

export async function todosOsPedidos(): Promise<Pedido[]> {
  const u = await exigirUsuario();
  if (u.tipo !== "admin") return [];
  return consultar("true", [], u.id);
}

export async function buscarPedido(id: string): Promise<Pedido | null> {
  const u = await exigirUsuario();
  try {
    const [p] = await consultar(
      "p.id = $1 and (p.proprietario_id = $2 or p.profissional_id = $2 or public.e_admin($2))",
      [id, u.id],
      u.id,
    );
    if (!p) return null;
    const [comLinks] = await assinarFotos([p]);
    return comLinks;
  } catch {
    return null;
  }
}

/* ---------- Escrita ---------- */

// Só proprietários criam pedidos. O total é calculado pela base de dados.
export async function salvarPedido(dados: {
  proprietarioId?: string;
  profissionalId: string;
  inicio: string;
  fim: string;
  cuidados: Cuidado[];
  casa: DadosCasa;
}): Promise<{ pedido?: Pedido; erro?: string }> {
  const u = await exigirUsuario();
  if (u.tipo !== "proprietario") return { erro: "Só proprietários podem criar pedidos." };
  try {
    const [novo] = await consulta<{ id: string }>(
      `insert into public.pedidos (proprietario_id, profissional_id, inicio, fim, cuidados, casa)
       values ($1, $2, $3, $4, $5::jsonb, $6::jsonb) returning id`,
      [u.id, dados.profissionalId, dados.inicio, dados.fim, JSON.stringify(dados.cuidados), JSON.stringify(dados.casa)],
    );
    const [pedido] = await consultar("p.id = $1", [novo.id], u.id);
    return { pedido };
  } catch (e) {
    return {
      erro: mensagemDeErro(e).includes("indisponível")
        ? "Este profissional não está disponível."
        : "Não foi possível criar o pedido.",
    };
  }
}

// O profissional aceita ou recusa; recusar reembolsa (na base de dados)
export async function responderPedido(id: string, aceitar: boolean) {
  const u = await exigirUsuario();
  try {
    await consulta("select public.responder_pedido($1, $2, $3)", [u.id, id, aceitar]);
    if (!aceitar) await reembolsarPedido(id); // Pix/cartão: devolve na Stripe
    return {};
  } catch {
    return { erro: "Não foi possível responder ao pedido." };
  }
}

const EXTENSAO: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export async function adicionarVisita(
  pedidoId: string,
  visita: { data: string; cuidados: string[]; nota: string; foto?: string },
): Promise<{ erro?: string }> {
  const u = await exigirUsuario();
  if (!Array.isArray(visita.cuidados) || !visita.cuidados.length || (visita.nota ?? "").trim().length < 5) {
    return { erro: "Escolha os cuidados e escreva uma nota." };
  }
  try {
    // Só o profissional do pedido, com o pedido confirmado e a data dentro da ausência
    const permitido = await consulta(
      `select 1 from public.pedidos
        where id = $1 and profissional_id = $2 and estado = 'confirmado' and $3::date between inicio and fim`,
      [pedidoId, u.id, visita.data],
    );
    if (!permitido.length) return { erro: "Não é possível registrar a visita neste pedido." };

    let chave: string | null = null;
    if (visita.foto) {
      const [cabecalho, base64] = visita.foto.split(",");
      const tipo = /^data:(image\/(?:jpeg|png|webp));base64$/.exec(cabecalho ?? "")?.[1];
      if (!tipo || !base64) return { erro: "Formato de foto inválido." };
      const bytes = Buffer.from(base64, "base64");
      if (bytes.length > 4 * 1024 * 1024) return { erro: "A foto é grande demais." };
      chave = `${pedidoId}/${Date.now()}.${EXTENSAO[tipo]}`;
      try {
        await enviarObjeto("visitas", chave, bytes, tipo);
      } catch (e) {
        console.error("[visitas] upload:", mensagemDeErro(e));
        return { erro: "Não foi possível enviar a foto." };
      }
    }

    await consulta(
      `insert into public.visitas (pedido_id, data, cuidados, nota, foto)
       values ($1, $2, array(select jsonb_array_elements_text($3::jsonb)), $4, $5)`,
      [pedidoId, visita.data, JSON.stringify(visita.cuidados), visita.nota.trim(), chave],
    );
    return {};
  } catch {
    return { erro: "Não foi possível registrar a visita." };
  }
}

/* ---------- Avaliações ---------- */

// Só o proprietário do pedido, com o pedido confirmado e depois da primeira visita
export async function avaliarPedido(p: Pick<Pedido, "id">, nota: number, comentario: string) {
  const u = await exigirUsuario();
  if (!Number.isInteger(nota) || nota < 1 || nota > 5) return { erro: "Escolha uma nota de 1 a 5." };
  try {
    const gravadas = await consulta(
      `insert into public.avaliacoes (pedido_id, profissional_id, nota, comentario)
       select pe.id, pe.profissional_id, $2, $3 from public.pedidos pe
        where pe.id = $1 and pe.proprietario_id = $4 and pe.estado = 'confirmado'
          and exists (select 1 from public.visitas v where v.pedido_id = pe.id)
       returning pedido_id`,
      [p.id, nota, (comentario ?? "").trim(), u.id],
    );
    return gravadas.length ? {} : { erro: "Não foi possível enviar a avaliação." };
  } catch {
    return { erro: "Não foi possível enviar a avaliação." };
  }
}

// Cada pessoa só vê as avaliações que lhe dizem respeito (o próprio profissional, o admin, o proprietário do pedido)
export async function resumoAvaliacoes(profissionalId: string): Promise<ResumoAvaliacoes> {
  const u = await exigirUsuario();
  try {
    const lista = await consulta<{ nota: number; comentario: string; criado_em: string; proprietario_nome: string | null }>(
      `select a.nota, a.comentario, (to_jsonb(a.criado_em) #>> '{}') as criado_em, pr.nome as proprietario_nome
         from public.avaliacoes a
         join public.pedidos pe on pe.id = a.pedido_id
         join public.profiles pr on pr.id = pe.proprietario_id
        where a.profissional_id = $1
          and (a.profissional_id = $2 or pe.proprietario_id = $2 or public.e_admin($2))
        order by a.criado_em desc`,
      [profissionalId, u.id],
    );
    const total = lista.length;
    const media = total ? lista.reduce((s, a) => s + a.nota, 0) / total : 0;
    return {
      media: Math.round(media * 10) / 10,
      total,
      recentes: lista.map((a) => ({
        nota: a.nota,
        comentario: a.comentario,
        criadaEm: a.criado_em,
        proprietarioNome: a.proprietario_nome ?? undefined,
      })),
    };
  } catch {
    return { media: 0, total: 0, recentes: [] };
  }
}
