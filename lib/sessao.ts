// Sessão de demonstração: a conta fica guardada só neste navegador.
// Será substituída por um backend real numa etapa futura.

export type TipoConta = "proprietario" | "profissional";

export type EstadoVerificacao = "pendente" | "em_analise" | "aprovado" | "recusado";

export type ArquivoEnviado = { campo: string; nome: string; tamanho: number };

export type Verificacao = {
  estado: EstadoVerificacao;
  enviadoEm?: string;
  documento?: "rg" | "cnh";
  cpfFinal?: string; // só os 2 últimos dígitos, nunca o CPF completo
  arquivos?: ArquivoEnviado[];
};

export type Conta = {
  tipo: TipoConta;
  nome: string;
  email: string;
  telefone: string;
  bairro: string;
  servicos?: string[];
  experiencia?: string;
  criadaEm: string;
  senhaHash: string;
  verificacao?: Verificacao;
  precos?: Record<string, number>; // valor por visita, por serviço
  disponibilidade?: number[]; // dias da semana: 0 = domingo … 6 = sábado
};

const CHAVE_CONTAS = "zello:contas";
const CHAVE_SESSAO = "zello:sessao";

function lerContas(): Conta[] {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_CONTAS) ?? "[]") as Conta[];
  } catch {
    return [];
  }
}

export function emailJaUsado(email: string): boolean {
  return lerContas().some((c) => c.email === email.trim().toLowerCase());
}

// A senha nunca é guardada: só o seu resumo (hash SHA-256)
async function resumo(senha: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(senha));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function criarConta(
  dados: Omit<Conta, "criadaEm" | "senhaHash"> & { senha: string },
): Promise<void> {
  const { senha, ...resto } = dados;
  const conta: Conta = {
    ...resto,
    email: resto.email.trim().toLowerCase(),
    criadaEm: new Date().toISOString(),
    senhaHash: await resumo(senha),
  };
  try {
    localStorage.setItem(CHAVE_CONTAS, JSON.stringify([...lerContas(), conta]));
    localStorage.setItem(CHAVE_SESSAO, conta.email);
  } catch {
    // navegador sem armazenamento disponível: a demonstração continua sem guardar
  }
}

export async function entrar(email: string, senha: string): Promise<Conta | null> {
  const hash = await resumo(senha);
  const conta =
    lerContas().find((c) => c.email === email.trim().toLowerCase() && c.senhaHash === hash) ?? null;
  if (conta) {
    try {
      localStorage.setItem(CHAVE_SESSAO, conta.email);
    } catch {}
  }
  return conta;
}

export function contaAtual(): Conta | null {
  try {
    const email = localStorage.getItem(CHAVE_SESSAO);
    return lerContas().find((c) => c.email === email) ?? null;
  } catch {
    return null;
  }
}

export function sair(): void {
  try {
    localStorage.removeItem(CHAVE_SESSAO);
  } catch {}
}

export function atualizarConta(email: string, alteracoes: Partial<Conta>): Conta | null {
  const contas = lerContas();
  const i = contas.findIndex((c) => c.email === email);
  if (i < 0) return null;
  contas[i] = { ...contas[i], ...alteracoes };
  try {
    localStorage.setItem(CHAVE_CONTAS, JSON.stringify(contas));
  } catch {}
  return contas[i];
}

export function listarProfissionais(): Conta[] {
  return lerContas().filter((c) => c.tipo === "profissional");
}

// Só os profissionais aprovados e com preços definidos aparecem aos proprietários
export function profissionaisAprovados(): Conta[] {
  return listarProfissionais().filter(
    (c) => c.verificacao?.estado === "aprovado" && c.precos && Object.keys(c.precos).length > 0,
  );
}
