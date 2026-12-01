// Pedidos, pagamentos, visitas e avaliações: tipos e cálculos aqui.
// A leitura e a escrita correm no servidor (Neon) em app/actions/pedidos.ts e app/actions/pagamentos.ts;
// as regras (preços, totais, quem pode fazer o quê) estão na base de dados: neon/schema.sql.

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
  cuidados: string[];
  nota: string;
  foto?: string; // link temporário para ver a foto
  criadaEm: string;
};

export type Avaliacao = { nota: number; comentario: string; criadaEm: string };

export type Pagamento = {
  metodo: "pix" | "cartao" | "carteira";
  cartaoFinal?: string;
  valor: number;
  comissao: number;
  liquidoProfissional: number;
  pagoEm: string;
  reembolsadoEm?: string;
};

export type EstadoPedido = "aguardando" | "confirmado" | "recusado" | "cancelado";

export type Pedido = {
  id: string;
  proprietarioId: string;
  proprietarioNome?: string;
  bairro?: string;
  inicio: string;
  fim: string;
  cuidados: Cuidado[];
  casa: DadosCasa;
  profissionalId: string;
  profissionalNome: string;
  itens: ItemOrcamento[];
  total: number;
  estado: EstadoPedido;
  visitas?: Visita[];
  avaliacao?: Avaliacao;
  pagamento?: Pagamento;
  criadoEm: string;
};

export {
  adicionarVisita,
  avaliarPedido,
  buscarPedido,
  pedidosDe,
  pedidosDoProfissional,
  responderPedido,
  resumoAvaliacoes,
  salvarPedido,
  todosOsPedidos,
} from "@/app/actions/pedidos";

export { confirmarRetorno, pagarPedidoNaStripe } from "@/app/actions/pagamentos";

/* ---------- Avaliações ---------- */

// O proprietário pode avaliar depois da primeira visita registrada, uma vez por pedido
export function podeAvaliar(p: Pedido): boolean {
  return p.estado === "confirmado" && !p.avaliacao && (p.visitas?.length ?? 0) > 0;
}

export type ResumoAvaliacoes = {
  media: number;
  total: number;
  recentes: (Avaliacao & { proprietarioNome?: string })[];
};

/* ---------- Situação ---------- */

export function estadoPagamento(p: Pedido): "pendente" | "retido" | "liberado" | "reembolsado" {
  if (!p.pagamento) return "pendente";
  if (p.pagamento.reembolsadoEm) return "reembolsado";
  if (p.estado === "confirmado" && hojeISO() > p.fim) return "liberado";
  return "retido";
}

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

export function diasDeAusencia(inicio: string, fim: string) {
  const ms = paraData(fim).getTime() - paraData(inicio).getTime();
  return Math.round(ms / 86_400_000) + 1;
}

// Usado só para a estimativa no ecrã; o valor final é calculado pela base de dados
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
  const f = (iso: string) => paraData(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
  return `${f(inicio)} a ${f(fim)}`;
}

export function formatarDia(iso: string) {
  return paraData(iso).toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" });
}

export function formatarReais(valor: number) {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
