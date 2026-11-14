import { dividirValor } from "./financeiro";

// Pedidos de cuidado da casa (demonstração: guardados neste navegador).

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
  cuidados: string[]; // slugs feitos nesta visita
  nota: string;
  foto?: string; // imagem reduzida (data URL)
  criadaEm: string;
};

export type Avaliacao = {
  nota: number; // 1 a 5
  comentario: string;
  criadaEm: string;
};

export type Pagamento = {
  metodo: "pix" | "cartao";
  cartaoFinal?: string; // só os 4 últimos dígitos
  valor: number;
  comissao: number;
  liquidoProfissional: number;
  pagoEm: string;
  reembolsadoEm?: string;
};

export type EstadoPedido = "aguardando" | "confirmado" | "recusado" | "cancelado";

export type Pedido = {
  id: string;
  proprietarioEmail: string;
  proprietarioNome?: string;
  bairro?: string;
  inicio: string; // AAAA-MM-DD
  fim: string; // AAAA-MM-DD
  cuidados: Cuidado[];
  casa: DadosCasa;
  profissionalId: string; // e-mail do profissional real ou id de exemplo
  profissionalNome: string;
  itens: ItemOrcamento[];
  total: number;
  estado: EstadoPedido;
  visitas?: Visita[];
  avaliacao?: Avaliacao;
  pagamento?: Pagamento;
  criadoEm: string;
};

const CHAVE = "zello:pedidos";

function lerTodos(): Pedido[] {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) ?? "[]") as Pedido[];
  } catch {
    return [];
  }
}

// Devolve false se o navegador não tiver espaço (ex.: muitas fotos)
function gravarTodos(pedidos: Pedido[]): boolean {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(pedidos));
    return true;
  } catch {
    return false;
  }
}

export function pedidosDe(email: string): Pedido[] {
  return lerTodos()
    .filter((p) => p.proprietarioEmail === email)
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
}

export function pedidosDoProfissional(email: string): Pedido[] {
  return lerTodos()
    .filter((p) => p.profissionalId === email)
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
}

export function buscarPedido(id: string): Pedido | undefined {
  return lerTodos().find((p) => p.id === id);
}

export function salvarPedido(
  dados: Omit<Pedido, "id" | "criadoEm" | "estado" | "visitas">,
  estado: EstadoPedido,
): Pedido {
  const pedido: Pedido = {
    ...dados,
    id: `p_${Date.now().toString(36)}`,
    estado,
    visitas: [],
    criadoEm: new Date().toISOString(),
  };
  gravarTodos([...lerTodos(), pedido]);
  return pedido;
}

export function atualizarPedido(id: string, alteracoes: Partial<Pedido>): boolean {
  const todos = lerTodos();
  const i = todos.findIndex((p) => p.id === id);
  if (i < 0) return false;
  todos[i] = { ...todos[i], ...alteracoes };
  return gravarTodos(todos);
}

export function adicionarVisita(id: string, visita: Omit<Visita, "id" | "criadaEm">): boolean {
  const pedido = buscarPedido(id);
  if (!pedido) return false;
  const nova: Visita = { ...visita, id: `v_${Date.now().toString(36)}`, criadaEm: new Date().toISOString() };
  return atualizarPedido(id, { visitas: [...(pedido.visitas ?? []), nova] });
}

/* ---------- Pagamento ---------- */


export function pagarPedido(id: string, metodo: "pix" | "cartao", cartaoFinal?: string): boolean {
  const pedido = buscarPedido(id);
  if (!pedido || pedido.pagamento) return false;
  const { comissao, liquido } = dividirValor(pedido.total);
  return atualizarPedido(id, {
    pagamento: {
      metodo,
      cartaoFinal,
      valor: pedido.total,
      comissao,
      liquidoProfissional: liquido,
      pagoEm: new Date().toISOString(),
    },
  });
}

// O profissional responde; se recusar, o valor pago volta ao proprietário
export function responderPedido(id: string, aceitar: boolean): boolean {
  const pedido = buscarPedido(id);
  if (!pedido) return false;
  if (aceitar) return atualizarPedido(id, { estado: "confirmado" });
  return atualizarPedido(id, {
    estado: "recusado",
    pagamento: pedido.pagamento
      ? { ...pedido.pagamento, reembolsadoEm: new Date().toISOString() }
      : undefined,
  });
}

// Situação do dinheiro: retido até a ausência terminar, depois liberado ao profissional
export function estadoPagamento(p: Pedido): "pendente" | "retido" | "liberado" | "reembolsado" {
  if (!p.pagamento) return "pendente";
  if (p.pagamento.reembolsadoEm) return "reembolsado";
  if (p.estado === "confirmado" && hojeISO() > p.fim) return "liberado";
  return "retido";
}

export function todosOsPedidos(): Pedido[] {
  return lerTodos();
}

/* ---------- Avaliações ---------- */

// O proprietário pode avaliar depois da primeira visita registrada, uma vez por pedido
export function podeAvaliar(p: Pedido): boolean {
  return p.estado === "confirmado" && !p.avaliacao && (p.visitas?.length ?? 0) > 0;
}

export function avaliarPedido(id: string, nota: number, comentario: string): boolean {
  if (nota < 1 || nota > 5) return false;
  return atualizarPedido(id, {
    avaliacao: { nota, comentario: comentario.trim(), criadaEm: new Date().toISOString() },
  });
}

export type ResumoAvaliacoes = {
  media: number;
  total: number;
  recentes: (Avaliacao & { proprietarioNome?: string })[];
};

export function resumoAvaliacoes(profissionalEmail: string): ResumoAvaliacoes {
  const avaliados = lerTodos().filter((p) => p.profissionalId === profissionalEmail && p.avaliacao);
  const total = avaliados.length;
  const media = total ? avaliados.reduce((s, p) => s + p.avaliacao!.nota, 0) / total : 0;
  const recentes = avaliados
    .map((p) => ({ ...p.avaliacao!, proprietarioNome: p.proprietarioNome }))
    .sort((a, b) => b.criadaEm.localeCompare(a.criadaEm));
  return { media: Math.round(media * 10) / 10, total, recentes };
}

/* ---------- Situação mostrada ao proprietário e ao profissional ---------- */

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

// Número de dias da ausência, contando o primeiro e o último
export function diasDeAusencia(inicio: string, fim: string) {
  const ms = paraData(fim).getTime() - paraData(inicio).getTime();
  return Math.round(ms / 86_400_000) + 1;
}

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
  const f = (iso: string) =>
    paraData(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
  return `${f(inicio)} a ${f(fim)}`;
}

export function formatarDia(iso: string) {
  return paraData(iso).toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" });
}

export function formatarReais(valor: number) {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
