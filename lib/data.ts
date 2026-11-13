// Conteúdo da plataforma, fiel à apresentação ZELLO.

export const oportunidade = [
  "Hoje, muitas pessoas dependem de familiares, amigos ou vizinhos para acompanhar suas residências quando precisam se ausentar.",
  "Outras simplesmente deixam seus imóveis fechados, sem manutenção e acompanhamento.",
  "A ZELLO transforma essa necessidade em um serviço profissional, organizado e acessível.",
];

export const passosProprietario = [
  "Informe o período de ausência.",
  "Escolha os cuidados necessários.",
  "Encontre profissionais disponíveis.",
  "Contrate e acompanhe os serviços.",
  "Receba atualizações sobre sua residência.",
];

export const passosProfissional = [
  "Faça seu cadastro na plataforma.",
  "Apresente suas habilidades e experiências.",
  "Informe sua disponibilidade.",
  "Receba oportunidades de trabalho.",
  "Seja remunerado pelos serviços contratados.",
];

export type Servico = {
  slug: string;
  nome: string;
  descricao: string;
};

export const servicos: Servico[] = [
  {
    slug: "acompanhamento",
    nome: "Acompanhamento da residência",
    descricao: "Visitas regulares para verificar e cuidar da casa durante a sua ausência.",
  },
  {
    slug: "jardinagem",
    nome: "Jardinagem",
    descricao: "Manutenção de jardins e áreas externas.",
  },
  {
    slug: "organizacao",
    nome: "Organização doméstica",
    descricao: "Organização e cuidados domésticos.",
  },
  {
    slug: "veiculos",
    nome: "Lavagem de veículos",
    descricao: "Seu carro limpo e pronto para quando você voltar.",
  },
  {
    slug: "pets",
    nome: "Cuidados com animais",
    descricao: "Alimentação, passeios e companhia para seus animais de estimação.",
  },
  {
    slug: "reparos",
    nome: "Pequenos reparos",
    descricao: "Pequenos reparos residenciais.",
  },
  {
    slug: "limpeza",
    nome: "Limpeza e conservação",
    descricao: "Limpeza e conservação do imóvel.",
  },
];

export const pilares = [
  { titulo: "Confiança", texto: "Processos de identificação e verificação dos profissionais." },
  { titulo: "Conveniência", texto: "Contratação centralizada em uma única plataforma." },
  { titulo: "Variedade", texto: "Diferentes serviços e habilidades em um mesmo ecossistema." },
  { titulo: "Transparência", texto: "Acompanhamento e avaliações das atividades." },
  {
    titulo: "Oportunidade de renda",
    texto: "Conexão entre a demanda residencial e profissionais autônomos.",
  },
];
