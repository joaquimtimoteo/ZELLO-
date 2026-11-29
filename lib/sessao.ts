// Contas e sessão. Tipos aqui; a lógica corre no servidor em app/actions/conta.ts e app/api/documentos.
import { atualizarFoto as gravarFoto } from "@/app/actions/conta";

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
  fotoUrl?: string;
};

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
  foto_url: string | null;
};

export {
  contaAtual,
  criarConta,
  decidirVerificacao,
  entrar,
  linkDocumento,
  listarProfissionais,
  profissionaisAprovados,
  sair,
  salvarPrecos,
} from "@/app/actions/conta";

// Reduz a foto no navegador e envia para o servidor
export async function atualizarFoto(_id: string, arquivo: File): Promise<{ url?: string; erro?: string }> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(arquivo.type)) {
    return { erro: "Use uma foto em JPG, PNG ou WEBP." };
  }
  const { reduzirFoto } = await import("@/lib/imagem");
  let dataUrl: string;
  try {
    dataUrl = await reduzirFoto(arquivo, 512, 0.85);
  } catch {
    return { erro: "Não foi possível ler a foto." };
  }
  return gravarFoto(dataUrl);
}

// Envia os documentos para o servidor, que os guarda no bucket privado e manda a verificação para análise
export async function enviarVerificacao(
  _id: string,
  documento: "rg" | "cnh",
  cpfFinal: string,
  arquivos: { campo: string; arquivo: File }[],
): Promise<{ erro?: string }> {
  const form = new FormData();
  form.append("documento", documento);
  form.append("cpfFinal", cpfFinal);
  for (const { campo, arquivo } of arquivos) form.append(`arquivo:${campo}`, arquivo, arquivo.name);
  try {
    const res = await fetch("/api/documentos", { method: "POST", body: form });
    const corpo = (await res.json().catch(() => ({}))) as { erro?: string };
    if (!res.ok) return { erro: corpo.erro ?? "Não foi possível enviar. Tente de novo." };
    return {};
  } catch {
    return { erro: "Não foi possível enviar. Verifique a conexão e tente de novo." };
  }
}
