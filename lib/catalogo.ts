// Catálogo detalhado dos serviços (slide 5 da apresentação).
// Os preços não são fixados pela ZELLO: cada profissional define o seu valor,
// que aparece ao proprietário antes de contratar.

export type ItemCatalogo = {
  slug: string;
  nome: string;
  resumo: string;
  descricao: string;
  incluido: string[];
  frequencia: string;
  principal?: boolean;
};

export const catalogo: ItemCatalogo[] = [
  {
    slug: "acompanhamento",
    nome: "Acompanhamento da residência",
    resumo: "Visitas regulares para verificar e cuidar da casa durante a sua ausência.",
    descricao:
      "Um profissional verificado visita a sua casa nos dias combinados, confere se está tudo em ordem e envia um registro com fotos depois de cada visita.",
    incluido: [
      "Verificação de portas, janelas e alarme",
      "Recolhimento de correspondência e encomendas",
      "Abertura de janelas para arejar a casa",
      "Rega de plantas de interior",
      "Registro com fotos após cada visita",
    ],
    frequencia: "Diária, a cada 2 dias ou semanal",
    principal: true,
  },
  {
    slug: "jardinagem",
    nome: "Jardinagem",
    resumo: "Manutenção de jardins e áreas externas.",
    descricao:
      "Rega, poda leve e limpeza das áreas externas para o jardim continuar saudável enquanto você está fora.",
    incluido: [
      "Rega de jardim e vasos externos",
      "Corte de grama e poda leve",
      "Coleta de folhas e limpeza do quintal",
      "Verificação de pragas visíveis",
    ],
    frequencia: "Semanal ou a cada 2 semanas",
  },
  {
    slug: "organizacao",
    nome: "Organização doméstica",
    resumo: "Organização e cuidados domésticos.",
    descricao:
      "Arrumação dos ambientes e cuidados do dia a dia da casa, para encontrar tudo em ordem quando voltar.",
    incluido: [
      "Arrumação de ambientes",
      "Organização de armários e despensa",
      "Troca de roupa de cama antes da sua volta",
      "Lista do que precisa de reposição",
    ],
    frequencia: "Pontual ou antes da sua volta",
  },
  {
    slug: "veiculos",
    nome: "Lavagem de veículos",
    resumo: "Seu carro limpo e pronto para quando você voltar.",
    descricao:
      "Lavagem do veículo na garagem da residência e, se combinado, partida do motor para manter a bateria carregada.",
    incluido: [
      "Lavagem externa",
      "Aspiração e limpeza interna",
      "Partida do motor em períodos longos",
    ],
    frequencia: "Pontual ou semanal",
  },
  {
    slug: "pets",
    nome: "Cuidados com animais",
    resumo: "Alimentação, passeios e companhia para seus animais de estimação.",
    descricao:
      "O seu animal fica em casa, na rotina dele, com alimentação, água fresca, passeios e companhia nos horários combinados.",
    incluido: [
      "Alimentação e água fresca",
      "Passeios nos horários combinados",
      "Limpeza de caixa de areia ou área do animal",
      "Administração de medicação, se indicado",
      "Fotos e notícias a cada visita",
    ],
    frequencia: "1 a 3 visitas por dia",
  },
  {
    slug: "reparos",
    nome: "Pequenos reparos",
    resumo: "Pequenos reparos residenciais.",
    descricao:
      "Resolução de pequenos problemas da casa enquanto ela está vazia, sem você precisar estar presente.",
    incluido: [
      "Troca de lâmpadas e resistências",
      "Ajuste de torneiras, portas e fechaduras",
      "Instalação de suportes e prateleiras",
      "Avaliação de problemas maiores com orçamento",
    ],
    frequencia: "Pontual",
  },
  {
    slug: "limpeza",
    nome: "Limpeza e conservação",
    resumo: "Limpeza e conservação do imóvel.",
    descricao:
      "Limpeza geral ou de manutenção para a casa não acumular pó e estar pronta para a sua volta.",
    incluido: [
      "Limpeza geral de ambientes",
      "Limpeza de cozinha e banheiros",
      "Retirada do lixo",
      "Limpeza completa antes da sua volta",
    ],
    frequencia: "Semanal ou antes da sua volta",
  },
];

export function buscarServico(slug: string) {
  return catalogo.find((s) => s.slug === slug);
}

// Cada serviço tem a sua foto em public/fotos/servicos/<slug>.jpg
export function fotoServico(slug: string) {
  return `/fotos/servicos/${slug}.jpg`;
}
