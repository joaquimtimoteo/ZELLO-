// Usuários e pedidos de TESTE para experimentar o sistema sem cadastrar tudo à mão.
// Todos usam o domínio @zello.teste e a senha "zello1234".
// Podem ser criados e removidos em /admin.

import type { Conta } from "./sessao";
import type { Pedido } from "./pedidos";

export const DOMINIO_TESTE = "@zello.teste";
export const SENHA_TESTE = "zello1234";
const HASH_SENHA_TESTE = "b99481a8dbf43fadf5badcd6df92a77b59d7865d985502bae0e4244cce566b4e"; // SHA-256 de "zello1234"

const CHAVE_CONTAS = "zello:contas";
const CHAVE_PEDIDOS = "zello:pedidos";

function ler<T>(chave: string): T[] {
  try {
    return JSON.parse(localStorage.getItem(chave) ?? "[]") as T[];
  } catch {
    return [];
  }
}

function dia(offset: number) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const agora = () => new Date().toISOString();

function contasTeste(): Conta[] {
  const base = { senhaHash: HASH_SENHA_TESTE, criadaEm: agora() };
  const verificacao = (estado: "aprovado" | "em_analise") => ({
    estado,
    enviadoEm: agora(),
    documento: "rg" as const,
    cpfFinal: "25",
    arquivos: [
      { campo: "Documento: frente", nome: "rg-frente.jpg", tamanho: 812_000 },
      { campo: "Documento: verso", nome: "rg-verso.jpg", tamanho: 790_000 },
      { campo: "Selfie segurando o documento", nome: "selfie.jpg", tamanho: 1_204_000 },
      { campo: "Comprovante de residência", nome: "conta-luz.pdf", tamanho: 233_000 },
      { campo: "Certidão de antecedentes criminais", nome: "certidao-pf.pdf", tamanho: 98_000 },
    ],
  });

  return [
    // Proprietários
    { ...base, tipo: "proprietario", nome: "Mariana Souza", email: `mariana${DOMINIO_TESTE}`, telefone: "31988880001", bairro: "Savassi" },
    { ...base, tipo: "proprietario", nome: "Pedro Almeida", email: `pedro${DOMINIO_TESTE}`, telefone: "31988880002", bairro: "Lourdes" },
    { ...base, tipo: "proprietario", nome: "Fernanda Lima", email: `fernanda${DOMINIO_TESTE}`, telefone: "31988880003", bairro: "Pampulha" },
    // Profissionais
    {
      ...base, tipo: "profissional", nome: "Lucas Martins", email: `lucas${DOMINIO_TESTE}`, telefone: "31977770001", bairro: "Funcionários",
      servicos: ["acompanhamento", "jardinagem", "pets"], experiencia: "5 anos cuidando de casas e animais na zona sul.",
      verificacao: verificacao("aprovado"), precos: { acompanhamento: 60, jardinagem: 95, pets: 50 }, disponibilidade: [0, 1, 2, 3, 4, 5, 6],
    },
    {
      ...base, tipo: "profissional", nome: "Beatriz Rocha", email: `beatriz${DOMINIO_TESTE}`, telefone: "31977770002", bairro: "Santo Antônio",
      servicos: ["limpeza", "organizacao", "acompanhamento"], experiencia: "Limpeza e organização residencial há 8 anos.",
      verificacao: verificacao("aprovado"), precos: { limpeza: 160, organizacao: 120, acompanhamento: 55 }, disponibilidade: [1, 2, 3, 4, 5],
    },
    {
      ...base, tipo: "profissional", nome: "Rafael Gomes", email: `rafael${DOMINIO_TESTE}`, telefone: "31977770003", bairro: "Buritis",
      servicos: ["reparos", "veiculos"], experiencia: "Eletricista e pequenos reparos.",
      verificacao: verificacao("em_analise"),
    },
    {
      ...base, tipo: "profissional", nome: "Camila Dias", email: `camila${DOMINIO_TESTE}`, telefone: "31977770004", bairro: "Sion",
      servicos: ["pets"], experiencia: "Cuidadora de cães e gatos.",
      verificacao: { estado: "pendente" },
    },
  ];
}

function pedidosTeste(): Pedido[] {
  const casa = (tipo: "casa" | "apartamento", acesso: string, animais = "") => ({ tipo, acesso, animais, observacoes: "" });
  // diasAtras: quando o pagamento foi feito (para os gráficos semanais terem histórico)
  const pago = (valor: number, metodo: "pix" | "cartao" = "pix", diasAtras = 0) => ({
    metodo,
    cartaoFinal: metodo === "cartao" ? "4242" : undefined,
    valor,
    comissao: Math.round(valor * 0.15 * 100) / 100,
    liquidoProfissional: Math.round(valor * 0.85 * 100) / 100,
    pagoEm: new Date(Date.now() - diasAtras * 86_400_000).toISOString(),
  });

  return [
    // 1. Ausência já terminada, com visitas e avaliação (pagamento liberado)
    {
      id: "t_concluido", proprietarioEmail: `mariana${DOMINIO_TESTE}`, proprietarioNome: "Mariana Souza", bairro: "Savassi",
      inicio: dia(-20), fim: dia(-14), cuidados: [{ slug: "acompanhamento", frequencia: "2dias" }, { slug: "jardinagem", frequencia: "semanal" }],
      casa: casa("casa", "Chave com a vizinha do 12."), profissionalId: `lucas${DOMINIO_TESTE}`, profissionalNome: "Lucas Martins",
      itens: [{ slug: "acompanhamento", visitas: 4, precoVisita: 60 }, { slug: "jardinagem", visitas: 1, precoVisita: 95 }],
      total: 335, estado: "confirmado", pagamento: pago(335, "cartao", 27), criadoEm: agora(),
      visitas: [
        { id: "tv1", data: dia(-20), cuidados: ["acompanhamento"], nota: "Casa verificada, janelas fechadas e alarme ligado.", foto: "/fotos/chaves.jpg", criadaEm: agora() },
        { id: "tv2", data: dia(-17), cuidados: ["acompanhamento", "jardinagem"], nota: "Jardim regado e grama aparada.", foto: "/fotos/jardim.jpg", criadaEm: agora() },
      ],
      avaliacao: { nota: 5, comentario: "Muito cuidadoso e mandou fotos em todas as visitas.", criadaEm: agora() },
    },
    // 2. Ausência em andamento, com uma visita registrada
    {
      id: "t_andamento", proprietarioEmail: `pedro${DOMINIO_TESTE}`, proprietarioNome: "Pedro Almeida", bairro: "Lourdes",
      inicio: dia(-2), fim: dia(5), cuidados: [{ slug: "pets", frequencia: "diaria" }],
      casa: casa("apartamento", "Porteiro tem a chave.", "Thor, golden de 3 anos; 2 refeições por dia."),
      profissionalId: `lucas${DOMINIO_TESTE}`, profissionalNome: "Lucas Martins",
      itens: [{ slug: "pets", visitas: 8, precoVisita: 50 }], total: 400, estado: "confirmado", pagamento: pago(400, "pix", 9), criadoEm: agora(),
      visitas: [{ id: "tv3", data: dia(-1), cuidados: ["pets"], nota: "Thor comeu bem e passeou 40 minutos.", foto: "/fotos/pet.jpg", criadaEm: agora() }],
    },
    // 3. Pedido novo, pago, à espera de resposta da Beatriz
    {
      id: "t_aguardando", proprietarioEmail: `fernanda${DOMINIO_TESTE}`, proprietarioNome: "Fernanda Lima", bairro: "Pampulha",
      inicio: dia(10), fim: dia(16), cuidados: [{ slug: "limpeza", frequencia: "unica" }, { slug: "acompanhamento", frequencia: "2dias" }],
      casa: casa("casa", "Chave no cofre da garagem; envio o código por mensagem."),
      profissionalId: `beatriz${DOMINIO_TESTE}`, profissionalNome: "Beatriz Rocha",
      itens: [{ slug: "limpeza", visitas: 1, precoVisita: 160 }, { slug: "acompanhamento", visitas: 4, precoVisita: 55 }],
      total: 380, estado: "aguardando", pagamento: pago(380, "cartao", 1), criadoEm: agora(), visitas: [],
    },
    // 4. Pedido criado mas ainda não pago
    {
      id: "t_pendente", proprietarioEmail: `mariana${DOMINIO_TESTE}`, proprietarioNome: "Mariana Souza", bairro: "Savassi",
      inicio: dia(30), fim: dia(37), cuidados: [{ slug: "acompanhamento", frequencia: "2dias" }],
      casa: casa("casa", "Chave com a vizinha do 12."), profissionalId: `lucas${DOMINIO_TESTE}`, profissionalNome: "Lucas Martins",
      itens: [{ slug: "acompanhamento", visitas: 4, precoVisita: 60 }], total: 240, estado: "aguardando", criadoEm: agora(), visitas: [],
    },
  ];
}

export function criarDadosDeTeste(): { contas: number; pedidos: number } {
  removerDadosDeTeste();
  const contas = contasTeste();
  const pedidos = pedidosTeste();
  localStorage.setItem(CHAVE_CONTAS, JSON.stringify([...ler<Conta>(CHAVE_CONTAS), ...contas]));
  localStorage.setItem(CHAVE_PEDIDOS, JSON.stringify([...ler<Pedido>(CHAVE_PEDIDOS), ...pedidos]));
  return { contas: contas.length, pedidos: pedidos.length };
}

export function removerDadosDeTeste(): void {
  const eTeste = (email?: string) => Boolean(email?.endsWith(DOMINIO_TESTE));
  localStorage.setItem(CHAVE_CONTAS, JSON.stringify(ler<Conta>(CHAVE_CONTAS).filter((c) => !eTeste(c.email))));
  localStorage.setItem(
    CHAVE_PEDIDOS,
    JSON.stringify(ler<Pedido>(CHAVE_PEDIDOS).filter((p) => !eTeste(p.proprietarioEmail) && !eTeste(p.profissionalId))),
  );
}

export function contasDeTeste(): Conta[] {
  return ler<Conta>(CHAVE_CONTAS).filter((c) => c.email.endsWith(DOMINIO_TESTE));
}
