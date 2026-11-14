// Contas e sessão com o Supabase (Auth + tabelas profiles e verificacoes).
// Usado nos componentes do navegador ("use client").

import { createClient } from "@/lib/supabase/client";

export type TipoConta = "proprietario" | "profissional" | "admin";

export type EstadoVerificacao = "pendente" | "em_analise" | "aprovado" | "recusado";

export type ArquivoEnviado = { campo: string; nome: string; tamanho: number; caminho?: string };

export type Verificacao = {
  estado: EstadoVerificacao;
  enviadoEm?: string;
  documento?: "rg" | "cnh";
  cpfFinal?: string; // só os 2 últimos dígitos, nunca o CPF completo
  arquivos?: ArquivoEnviado[];
};

export type Conta = {
  id: string;
  tipo: TipoConta;
  nome: string;
  email: string;
  telefone: string;
  bairro: string;
  servicos?: string[];
  experiencia?: string;
  criadaEm: string;
  verificacao?: Verificacao;
  precos?: Record<string, number>; // valor por visita, por serviço
  disponibilidade?: number[]; // dias da semana: 0 = domingo … 6 = sábado
};

type LinhaPerfil = {
  id: string;
  tipo: TipoConta;
  nome: string;
  telefone: string;
  bairro: string;
  servicos: string[];
  experiencia: string;
  precos: Record<string, number>;
  disponibilidade: number[];
  criado_em: string;
};

type LinhaVerificacao = {
  profissional_id: string;
  estado: EstadoVerificacao;
  documento: "rg" | "cnh" | null;
  cpf_final: string | null;
  arquivos: ArquivoEnviado[];
  enviado_em: string | null;
};

function montarConta(p: LinhaPerfil, email: string, v?: LinhaVerificacao | null): Conta {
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

// Traduz as mensagens do Supabase para o usuário
function mensagem(erro: { message: string; code?: string }): string {
  const m = erro.message.toLowerCase();
  if (m.includes("already registered") || erro.code === "user_already_exists") return "Este e-mail já tem conta.";
  if (m.includes("invalid login credentials")) return "E-mail ou senha incorretos.";
  if (m.includes("email not confirmed")) return "Confirme o seu e-mail antes de entrar.";
  if (m.includes("password")) return "A senha precisa de pelo menos 8 caracteres.";
  if (m.includes("rate limit")) return "Muitas tentativas. Aguarde um pouco e tente de novo.";
  return "Não foi possível concluir. Tente de novo.";
}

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
  const supabase = createClient();
  const { senha, email, ...perfil } = dados;
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password: senha,
    options: { data: { ...perfil, telefone: perfil.telefone.replace(/\D/g, "") } },
  });
  if (error) return { erro: mensagem(error) };
  // Sem sessão = o projeto exige confirmação por e-mail
  return { confirmarEmail: !data.session };
}

export async function entrar(email: string, senha: string): Promise<{ erro?: string }> {
  const supabase = createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password: senha,
  });
  return error ? { erro: mensagem(error) } : {};
}

export async function contaAtual(): Promise<Conta | null> {
  const supabase = createClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return null;

  const { data: linha } = await supabase.from("profiles").select("*").eq("id", user.id).single();
  const perfil = linha as LinhaPerfil | null;
  if (!perfil) return null;

  const { data: v } = await supabase
    .from("verificacoes")
    .select("*")
    .eq("profissional_id", user.id)
    .maybeSingle();

  return montarConta(perfil, user.email ?? "", v as LinhaVerificacao | null);
}

export async function sair(): Promise<void> {
  await createClient().auth.signOut();
}

/* ---------- Profissional ---------- */

export async function salvarPrecos(
  id: string,
  precos: Record<string, number>,
  disponibilidade: number[],
): Promise<{ erro?: string }> {
  const { error } = await createClient().from("profiles").update({ precos, disponibilidade }).eq("id", id);
  return error ? { erro: "Não foi possível salvar. Tente de novo." } : {};
}

// Envia os arquivos para o bucket privado "documentos" e manda a verificação para análise
export async function enviarVerificacao(
  id: string,
  documento: "rg" | "cnh",
  cpfFinal: string,
  arquivos: { campo: string; arquivo: File }[],
): Promise<{ erro?: string }> {
  const supabase = createClient();
  const enviados: ArquivoEnviado[] = [];

  for (const { campo, arquivo } of arquivos) {
    const extensao = arquivo.name.split(".").pop()?.toLowerCase() ?? "bin";
    const caminho = `${id}/${Date.now()}-${campo.replace(/\W+/g, "-").toLowerCase()}.${extensao}`;
    const { error } = await supabase.storage.from("documentos").upload(caminho, arquivo, {
      contentType: arquivo.type,
      upsert: false,
    });
    if (error) return { erro: `Não foi possível enviar "${campo}". Tente de novo.` };
    enviados.push({ campo, nome: arquivo.name, tamanho: arquivo.size, caminho });
  }

  const { error } = await supabase.rpc("enviar_verificacao", {
    p_documento: documento,
    p_cpf_final: cpfFinal,
    p_arquivos: enviados,
  });
  return error ? { erro: "Não foi possível enviar para análise. Tente de novo." } : {};
}

/* ---------- Proprietário ---------- */

export type ProfissionalDisponivel = {
  id: string;
  nome: string;
  bairro: string;
  servicos: string[];
  experiencia: string;
  precos: Record<string, number>;
  disponibilidade: number[];
  nota: number | null;
  avaliacoes: number;
};

// Só aparecem profissionais aprovados e com preços (vista criada no schema)
export async function profissionaisAprovados(): Promise<ProfissionalDisponivel[]> {
  const { data } = await createClient().from("profissionais_disponiveis").select("*");
  return (data ?? []) as ProfissionalDisponivel[];
}

/* ---------- Administração ---------- */

export async function listarProfissionais(): Promise<Conta[]> {
  const supabase = createClient();
  const { data: perfis } = await supabase.from("profiles").select("*").eq("tipo", "profissional");
  const { data: verificacoes } = await supabase.from("verificacoes").select("*");
  return ((perfis ?? []) as LinhaPerfil[]).map((p) =>
    montarConta(
      p,
      "",
      ((verificacoes ?? []) as LinhaVerificacao[]).find((v) => v.profissional_id === p.id),
    ),
  );
}

export async function decidirVerificacao(profissionalId: string, aprovar: boolean): Promise<{ erro?: string }> {
  const { error } = await createClient().rpc("decidir_verificacao", {
    p_profissional: profissionalId,
    p_aprovar: aprovar,
  });
  return error ? { erro: "Não foi possível guardar a decisão." } : {};
}

// Link temporário (5 minutos) para o administrador ver um documento privado
export async function linkDocumento(caminho: string): Promise<string | null> {
  const { data } = await createClient().storage.from("documentos").createSignedUrl(caminho, 300);
  return data?.signedUrl ?? null;
}
