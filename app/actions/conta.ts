"use server";

import { auth } from "@/lib/auth/server";
import { exigirUsuario, usuarioAtual } from "@/lib/auth/sessao";
import { consulta, mensagemDeErro } from "@/lib/db";
import { enviarObjeto, urlLeitura, urlPublica } from "@/lib/armazenamento";
import {
  enviarBoasVindas,
  enviarDocumentoAprovado,
  enviarDocumentoReprovado,
} from "@/lib/email";
import type { Conta, ProfissionalDisponivel } from "@/lib/sessao";

/* eslint-disable @typescript-eslint/no-explicit-any */
function montarConta(p: any, email: string, v?: any | null): Conta {
  return {
    id: p.id,
    tipo: p.tipo,
    nome: p.nome,
    email,
    telefone: p.telefone,
    bairro: p.bairro,
    servicos: p.servicos,
    experiencia: p.experiencia,
    criadaEm: p.criado_em,
    precos: Object.keys(p.precos ?? {}).length ? p.precos : undefined,
    disponibilidade: p.disponibilidade?.length ? p.disponibilidade : undefined,
    fotoUrl: p.foto_url ?? undefined,
    verificacao: v
      ? {
          estado: v.estado,
          enviadoEm: v.enviado_em ?? undefined,
          documento: v.documento ?? undefined,
          cpfFinal: v.cpf_final ?? undefined,
          arquivos: v.arquivos,
        }
      : undefined,
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// Traduz os erros do serviço de autenticação para o usuário
function mensagem(e: { message?: string; code?: string } | null | undefined): string {
  const t = `${e?.code ?? ""} ${e?.message ?? ""}`.toLowerCase();
  if (t.includes("verif")) return "Confirme o seu e-mail antes de entrar.";
  if (t.includes("already") || t.includes("exist")) return "Este e-mail já tem conta.";
  // Só o erro de credenciais vira "senha incorreta"; outros "invalid" (ex.: "Invalid origin") não
  const credenciais = ["invalid_credentials", "invalid_email_or_password", "invalid email or password", "invalid password"];
  if (credenciais.some((c) => t.includes(c))) return "E-mail ou senha incorretos.";
  if (t.includes("email_address_invalid") || t.includes("invalid email")) return "Informe um e-mail válido.";
  if (t.includes("password")) return "A senha precisa de pelo menos 8 caracteres.";
  if (t.includes("rate") || t.includes("too many")) return "Muitas tentativas. Aguarde um pouco e tente de novo.";
  return "Não foi possível concluir. Tente de novo.";
}

// Envia as boas-vindas uma única vez por conta
async function enviarBoasVindasUmaVez(id: string) {
  try {
    const [p] = await consulta<{ nome: string; tipo: string; email: string }>(
      `update public.profiles p set boas_vindas_em = now()
         from neon_auth."user" u
        where p.id = $1 and u.id = p.id and p.boas_vindas_em is null
        returning p.nome, p.tipo, u.email`,
      [id],
    );
    if (p && (p.tipo === "proprietario" || p.tipo === "profissional")) {
      await enviarBoasVindas(p.email, p.nome, p.tipo);
    }
  } catch (e) {
    console.error("[boas-vindas]", mensagemDeErro(e));
  }
}

const idPorEmail = async (email: string) =>
  (await consulta<{ id: string }>('select id from neon_auth."user" where lower(email) = $1', [email]))[0]?.id;

/* ---------- Cadastro, login e sessão ---------- */

export async function criarConta(dados: {
  tipo: "proprietario" | "profissional";
  nome: string;
  email: string;
  telefone: string;
  bairro: string;
  servicos?: string[];
  experiencia?: string;
  senha: string;
}): Promise<{ erro?: string; confirmarEmail?: boolean }> {
  const tipo = dados?.tipo;
  if (tipo !== "proprietario" && tipo !== "profissional") return { erro: "Tipo de conta inválido." };
  const nome = String(dados.nome ?? "").trim();
  const email = String(dados.email ?? "").trim().toLowerCase();
  const senha = String(dados.senha ?? "");
  if (nome.length < 3 || nome.length > 120) return { erro: "Informe o seu nome." };
  if (!/^\S+@\S+\.\S+$/.test(email)) return { erro: "Informe um e-mail válido." };
  if (senha.length < 8) return { erro: "A senha precisa de pelo menos 8 caracteres." };

  const telefone = String(dados.telefone ?? "").replace(/\D/g, "").slice(0, 15);
  const bairro = String(dados.bairro ?? "").trim().slice(0, 120);
  const servicos =
    tipo === "profissional" && Array.isArray(dados.servicos)
      ? dados.servicos.filter((s) => typeof s === "string").slice(0, 20)
      : [];
  const experiencia = tipo === "profissional" ? String(dados.experiencia ?? "").slice(0, 2000) : "";

  const { data, error } = await auth.signUp.email({ email, password: senha, name: nome });
  if (error) {
    console.error("[auth] erro:", error.code, error.message);
    return { erro: mensagem(error) };
  }

  const id = (data as { user?: { id?: string } } | null)?.user?.id ?? (await idPorEmail(email));
  if (!id) return { erro: "Não foi possível concluir. Tente de novo." };

  try {
    await consulta(
      `insert into public.profiles (id, tipo, nome, telefone, bairro, servicos, experiencia)
       values ($1, $2, $3, $4, $5, array(select jsonb_array_elements_text($6::jsonb)), $7)`,
      [id, tipo, nome, telefone, bairro, JSON.stringify(servicos), experiencia],
    );
  } catch (e) {
    console.error("[cadastro] perfil:", mensagemDeErro(e));
    // Sem perfil a conta não serve: apaga-a para o e-mail poder ser usado de novo
    await consulta('delete from neon_auth."user" where id = $1', [id]).catch(() => undefined);
    return { erro: "Não foi possível concluir. Tente de novo." };
  }

  // Com sessão aberta não há confirmação de e-mail pendente
  const comSessao =
    Boolean((data as { token?: string | null } | null)?.token) || Boolean((await auth.getSession()).data?.user);
  if (comSessao) {
    await enviarBoasVindasUmaVez(id);
    return { confirmarEmail: false };
  }
  return { confirmarEmail: true };
}

export async function entrar(email: string, senha: string): Promise<{ erro?: string }> {
  const e = String(email ?? "").trim().toLowerCase();
  const { error } = await auth.signIn.email({ email: e, password: String(senha ?? "") });
  if (error) {
    console.error("[auth] erro:", error.code, error.message);
    return { erro: mensagem(error) };
  }

  const id = await idPorEmail(e);
  const [perfil] = id ? await consulta("select 1 from public.profiles where id = $1", [id]) : [];
  if (!id || !perfil) return { erro: "Esta conta não tem perfil. Fale com o suporte." };
  await enviarBoasVindasUmaVez(id);
  return {};
}

export async function contaAtual(): Promise<Conta | null> {
  const u = await usuarioAtual();
  if (!u) return null;
  const [l] = await consulta<{ p: unknown; v: unknown | null }>(
    `select to_jsonb(p) as p,
            (select to_jsonb(v) from public.verificacoes v where v.profissional_id = p.id) as v
       from public.profiles p where p.id = $1`,
    [u.id],
  );
  return l ? montarConta(l.p, u.email, l.v) : null;
}

export async function sair(): Promise<void> {
  await auth.signOut();
}

/* ---------- Foto de perfil ---------- */

// Recebe a foto já reduzida no navegador (JPEG em data URL) e grava no bucket público "avatares"
export async function atualizarFoto(dataUrl: string): Promise<{ url?: string; erro?: string }> {
  const u = await exigirUsuario();
  const [cabecalho, base64] = String(dataUrl ?? "").split(",");
  if (cabecalho !== "data" + ":image/jpeg;base64" || !base64) return { erro: "Foto inválida." };
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length > 2 * 1024 * 1024) return { erro: "A foto é grande demais." };
  const chave = `${u.id}/${Date.now()}.jpg`;
  try {
    await enviarObjeto("avatares", chave, bytes, "image/jpeg");
    const url = urlPublica("avatares", chave);
    await consulta("update public.profiles set foto_url = $1 where id = $2", [url, u.id]);
    return { url };
  } catch (e) {
    console.error("[avatar]", mensagemDeErro(e));
    return { erro: "Não foi possível enviar a foto." };
  }
}

/* ---------- Profissional ---------- */

export async function salvarPrecos(
  _id: string,
  precos: Record<string, number>,
  disponibilidade: number[],
): Promise<{ erro?: string }> {
  const u = await exigirUsuario();
  if (u.tipo !== "profissional") return { erro: "Sem permissão." };
  const limpos: Record<string, number> = {};
  for (const [slug, valor] of Object.entries(precos ?? {})) {
    const n = Number(valor);
    if (Number.isFinite(n) && n > 0 && n <= 100000) limpos[slug] = Math.round(n * 100) / 100;
  }
  const dias = [...new Set((disponibilidade ?? []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))];
  try {
    await consulta("update public.profiles set precos = $1::jsonb, disponibilidade = $2::smallint[] where id = $3", [
      JSON.stringify(limpos),
      `{${dias.join(",")}}`,
      u.id,
    ]);
    return {};
  } catch {
    return { erro: "Não foi possível salvar. Tente de novo." };
  }
}

/* ---------- Proprietário ---------- */

// Só aparecem profissionais aprovados e com preços (vista do esquema)
export async function profissionaisAprovados(): Promise<ProfissionalDisponivel[]> {
  await exigirUsuario();
  const linhas = await consulta<{ j: ProfissionalDisponivel }>(
    "select to_jsonb(v) as j from public.profissionais_disponiveis v",
  );
  return linhas.map((l) => l.j);
}

/* ---------- Administração ---------- */

export async function listarProfissionais(): Promise<Conta[]> {
  const u = await exigirUsuario();
  if (u.tipo !== "admin") return [];
  const linhas = await consulta<{ p: unknown; v: unknown | null; email: string }>(
    `select to_jsonb(p) as p, to_jsonb(v) as v, us.email
       from public.profiles p
       join neon_auth."user" us on us.id = p.id
       left join public.verificacoes v on v.profissional_id = p.id
      where p.tipo = 'profissional'
      order by p.criado_em`,
  );
  return linhas.map((l) => montarConta(l.p, l.email, l.v));
}

export async function decidirVerificacao(
  profissionalId: string,
  aprovar: boolean,
  motivo?: string,
): Promise<{ erro?: string }> {
  const u = await exigirUsuario();
  try {
    const [r] = await consulta<{ ok: boolean }>("select public.decidir_verificacao($1, $2, $3) as ok", [
      u.id,
      profissionalId,
      aprovar,
    ]);
    if (!r?.ok) return { erro: "Esta verificação já foi decidida ou não está em análise." };
  } catch {
    return { erro: "Não foi possível guardar a decisão." };
  }

  const [p] = await consulta<{ nome: string; email: string }>(
    `select p.nome, us.email from public.profiles p
       join neon_auth."user" us on us.id = p.id where p.id = $1`,
    [profissionalId],
  );
  if (p) {
    if (aprovar) await enviarDocumentoAprovado(p.email, p.nome);
    else {
      await enviarDocumentoReprovado(
        p.email,
        p.nome,
        motivo?.trim() || "Os documentos enviados não puderam ser validados. Envie fotos nítidas e legíveis.",
      );
    }
  }
  return {};
}

// Link temporário (5 minutos) para o administrador ver um documento privado
export async function linkDocumento(caminho: string): Promise<string | null> {
  const u = await exigirUsuario();
  if (u.tipo !== "admin") return null;
  try {
    return await urlLeitura("documentos", String(caminho), 300);
  } catch {
    return null;
  }
}
