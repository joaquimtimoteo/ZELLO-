// Carteira ZELLO: tipos aqui; a lógica corre no servidor em app/actions/carteira.ts
// (regras no banco: neon/schema.sql).

export type TipoMovimento = "carga" | "pagamento" | "recebimento" | "reembolso" | "saque";

export type Movimento = {
  id: string;
  tipo: TipoMovimento;
  valor: number;
  retido: boolean;
  pedidoId?: string;
  descricao: string;
  chavePix?: string;
  saquePagoEm?: string;
  criadoEm: string;
  usuarioNome?: string; // só na administração
};

export type Saldo = { disponivel: number; retido: number };

export {
  marcarSaquePago,
  meuSaldo,
  meusMovimentos,
  pagarComSaldo,
  saquesPorPagar,
  solicitarSaque,
} from "@/app/actions/carteira";

export { depositarNaCarteira, confirmarRetorno } from "@/app/actions/pagamentos";
