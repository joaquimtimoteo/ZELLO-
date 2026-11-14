// Profissionais de EXEMPLO para a demonstração do fluxo de contratação.
// Nomes, notas e valores são fictícios e aparecem rotulados como exemplo no ecrã.
// Serão substituídos pelos profissionais reais aprovados (Etapas 3 e 9).

export type ProfissionalExemplo = {
  id: string;
  nome: string;
  bairro: string;
  nota: number;
  avaliacoes: number;
  experiencia: string;
  precos: Record<string, number>; // valor por visita, em reais, por serviço
};

export const profissionaisExemplo: ProfissionalExemplo[] = [
  {
    id: "ex_carlos",
    nome: "Carlos Silva",
    bairro: "Savassi",
    nota: 4.9,
    avaliacoes: 38,
    experiencia: "6 anos cuidando de residências e jardins.",
    precos: { acompanhamento: 60, jardinagem: 90, pets: 50, limpeza: 160 },
  },
  {
    id: "ex_ana",
    nome: "Ana Ribeiro",
    bairro: "Funcionários",
    nota: 4.8,
    avaliacoes: 52,
    experiencia: "Cuidadora de animais e organização doméstica.",
    precos: { acompanhamento: 55, pets: 45, organizacao: 120, limpeza: 150 },
  },
  {
    id: "ex_marcos",
    nome: "Marcos Pereira",
    bairro: "Lourdes",
    nota: 4.7,
    avaliacoes: 21,
    experiencia: "Pequenos reparos e manutenção predial há 10 anos.",
    precos: { acompanhamento: 65, reparos: 120, veiculos: 80, jardinagem: 100 },
  },
  {
    id: "ex_juliana",
    nome: "Juliana Costa",
    bairro: "Pampulha",
    nota: 5.0,
    avaliacoes: 14,
    experiencia: "Especialista em limpeza e conservação.",
    precos: { limpeza: 170, organizacao: 130, acompanhamento: 60 },
  },
  {
    id: "ex_roberto",
    nome: "Roberto Alves",
    bairro: "Buritis",
    nota: 4.6,
    avaliacoes: 30,
    experiencia: "Generalista: casa, jardim, carro e animais.",
    precos: {
      acompanhamento: 58,
      jardinagem: 95,
      organizacao: 125,
      veiculos: 75,
      pets: 48,
      reparos: 110,
      limpeza: 155,
    },
  },
];
