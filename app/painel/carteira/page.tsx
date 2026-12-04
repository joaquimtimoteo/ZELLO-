"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CartoesCarteira, type Cartao } from "@/components/CartoesCarteira";
import { BotaoPrincipal } from "@/components/form";
import { IconeVoltar } from "@/components/icones";
import { PainelShell, useConta } from "@/components/painel";
import {
  confirmarRetorno,
  depositarNaCarteira,
  meusMovimentos,
  meuSaldo,
  solicitarSaque,
  type Movimento,
  type Saldo,
} from "@/lib/carteira";
import { formatarReais } from "@/lib/pedidos";

const ROTULO: Record<Movimento["tipo"], string> = {
  carga: "Depósito",
  pagamento: "Pagamento",
  recebimento: "Recebimento",
  reembolso: "Reembolso",
  saque: "Saque",
};

const VALORES_RAPIDOS = [100, 300, 500, 1000];

// Que movimentos aparecem no detalhe de cada cartão
const FILTROS = {
  disponivel: (_m: Movimento) => true,
  retido: (m: Movimento) => m.tipo === "recebimento" && m.retido,
  entradas: (m: Movimento) => m.valor > 0,
  saidas: (m: Movimento) => m.valor < 0,
};

function ListaMovimentos({
  movimentos,
  profissional,
  vazio,
}: {
  movimentos: Movimento[];
  profissional: boolean;
  vazio: string;
}) {
  if (movimentos.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-white/15 px-6 py-10 text-center text-sm text-white/80">
        {vazio}
      </p>
    );
  }
  return (
    <ul className="divide-y divide-line border-y border-line">
      {movimentos.map((m) => (
        <li key={m.id} className="flex items-center justify-between gap-4 py-4">
          <div className="min-w-0">
            <p className="text-sm">
              {ROTULO[m.tipo]}
              {m.pedidoId && (
                <Link
                  href={profissional ? "/painel" : `/painel/ausencia?id=${m.pedidoId}`}
                  className="ml-2 text-xs text-muted underline hover:text-white"
                >
                  ver pedido
                </Link>
              )}
            </p>
            <p className="mt-0.5 truncate text-xs text-muted">
              {new Date(m.criadoEm).toLocaleDateString("pt-BR")} · {m.descricao}
              {m.tipo === "saque" && (m.saquePagoEm ? " · transferido" : " · em processamento")}
            </p>
          </div>
          <p className={`shrink-0 tabular-nums ${m.valor > 0 ? "text-white" : "text-white/60"}`}>
            {m.valor > 0 ? "+ " : "− "}
            {formatarReais(Math.abs(m.valor))}
          </p>
        </li>
      ))}
    </ul>
  );
}

export default function Carteira() {
  const [conta] = useConta();
  const [saldo, setSaldo] = useState<Saldo>();
  const [movimentos, setMovimentos] = useState<Movimento[]>([]);
  const [aba, setAba] = useState<"carregar" | "sacar" | null>(null);
  const [aberto, setAberto] = useState<string | null>(null);
  // Regresso da Stripe depois de um depósito
  const [deposito, setDeposito] = useState<"confirmando" | "confirmado" | "pendente" | "erro" | null>(null);

  async function recarregar() {
    const [s, m] = await Promise.all([meuSaldo(), meusMovimentos()]);
    setSaldo(s);
    setMovimentos(m);
  }

  useEffect(() => {
    if (!conta) return;
    recarregar();
    const sessao = new URLSearchParams(window.location.search).get("sessao");
    if (!sessao) return;
    window.history.replaceState(null, "", "/painel/carteira");
    setDeposito("confirmando");
    let tentativas = 0;
    let erros = 0;
    const verificar = async () => {
      const r = await confirmarRetorno(sessao).catch(() => ({ estado: "erro" as const }));
      // Erro do servidor: tenta mais 2 vezes e depois mostra o erro em vez de esperar 1 minuto
      if (r.estado === "erro") {
        if (++erros >= 3) return setDeposito("erro");
        return setTimeout(verificar, 3000);
      }
      if (r.estado === "pago") {
        setDeposito("confirmado");
        return recarregar();
      }
      if (r.estado === "invalido" || ++tentativas >= 20) return setDeposito("pendente");
      setTimeout(verificar, 3000);
    };
    verificar();
  }, [conta]);

  if (!conta || !saldo) return null;

  const profissional = conta.tipo === "profissional";
  const soma = (f: (m: Movimento) => boolean) => movimentos.filter(f).reduce((t, m) => t + m.valor, 0);

  // A ordem define a pilha: o último fica à frente
  const cartoes: Cartao[] = [
    {
      id: "saidas",
      titulo: "Saídas",
      valor: formatarReais(Math.abs(soma(FILTROS.saidas))),
      detalhe: "Pagamentos e saques",
      tema: "vinho",
    },
    {
      id: "entradas",
      titulo: "Entradas",
      valor: formatarReais(soma(FILTROS.entradas)),
      detalhe: profissional ? "Ganhos e reembolsos" : "Depósitos e reembolsos",
      tema: "azul",
    },
    ...(profissional || saldo.retido > 0
      ? [
          {
            id: "retido",
            titulo: "Retido",
            valor: formatarReais(saldo.retido),
            detalhe: "Fica disponível no dia seguinte ao fim de cada ausência",
            tema: "bronze" as const,
          },
        ]
      : []),
    {
      id: "disponivel",
      titulo: "Saldo disponível",
      valor: formatarReais(saldo.disponivel),
      detalhe: "Para pagar ausências ou sacar por Pix",
      tema: "verde",
    },
  ];

  return (
    <PainelShell>
      <Link
        href="/painel"
        className="inline-flex items-center gap-1 text-sm text-muted transition-colors hover:text-white"
      >
        <IconeVoltar className="h-4 w-4" />
        Voltar ao painel
      </Link>

      <h1 className="mt-10 text-4xl font-light">Carteira ZELLO</h1>
      {deposito && (
        <p role="status" className={`mt-4 max-w-xl text-sm ${deposito === "confirmado" ? "text-salvia" : "text-white/80"}`}>
          {deposito === "confirmando"
            ? "Confirmando o seu depósito com a Stripe…"
            : deposito === "confirmado"
              ? "Depósito confirmado. O valor já está no saldo disponível."
              : deposito === "erro"
                ? "Não conseguimos confirmar o depósito agora. Se já pagou, não pague de novo: o saldo aparece assim que a confirmação chegar."
                : "O depósito ainda não foi confirmado. Se pagou por Pix, o saldo aparece assim que a Stripe confirmar."}
        </p>
      )}

      <div className="mt-10 grid items-start gap-12 lg:grid-cols-[minmax(0,420px)_1fr]">
        {/* Coluna esquerda: cartões e ações */}
        <div>
          <CartoesCarteira cartoes={cartoes} aberto={aberto} setAberto={setAberto} />

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setAba(aba === "carregar" ? null : "carregar")}
              aria-expanded={aba === "carregar"}
              className={`h-11 rounded-full px-6 text-sm font-medium transition-colors ${
                aba === "carregar" ? "bg-white text-ink" : "border border-line text-white/80 hover:border-white/40"
              }`}
            >
              Depositar
            </button>
            <button
              type="button"
              onClick={() => setAba(aba === "sacar" ? null : "sacar")}
              aria-expanded={aba === "sacar"}
              className={`h-11 rounded-full px-6 text-sm font-medium transition-colors ${
                aba === "sacar" ? "bg-white text-ink" : "border border-line text-white/80 hover:border-white/40"
              }`}
            >
              Sacar por Pix
            </button>
          </div>

          {aba === "carregar" && <FormCarga />}
          {aba === "sacar" && (
            <FormSaque disponivel={saldo.disponivel} aoConcluir={() => (setAba(null), recarregar())} />
          )}
        </div>

        {/* Coluna direita: movimentos (todos, ou só os do cartão aberto) */}
        <section>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-lg">
              {aberto ? `Movimentos · ${cartoes.find((c) => c.id === aberto)?.titulo}` : "Todos os movimentos"}
            </h2>
            {aberto && (
              <button
                type="button"
                onClick={() => setAberto(null)}
                className="text-sm text-muted underline hover:text-white"
              >
                Ver todos
              </button>
            )}
          </div>
          <div className="mt-5">
            <ListaMovimentos
              movimentos={aberto ? movimentos.filter(FILTROS[aberto as keyof typeof FILTROS]) : movimentos}
              profissional={profissional}
              vazio={
                aberto
                  ? "Ainda não há movimentos neste cartão."
                  : profissional
                    ? "Os ganhos dos pedidos que aceitar aparecem aqui."
                    : "Adicione saldo para pagar as suas ausências com um toque."
              }
            />
          </div>
        </section>
      </div>
    </PainelShell>
  );
}

function CampoValor({ valor, onChange }: { valor: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="text-sm text-white/80">Valor</span>
      <div className="mt-2 flex items-center rounded-lg border border-line focus-within:border-white/60">
        <span className="pl-4 text-muted">R$</span>
        <input
          inputMode="decimal"
          value={valor}
          onChange={(e) => onChange(e.target.value.replace(/[^\d,]/g, ""))}
          placeholder="0,00"
          className="h-12 flex-1 bg-transparent px-3 text-lg outline-none"
        />
      </div>
    </label>
  );
}

const paraNumero = (v: string) => Number(v.replace(",", ".")) || 0;

function FormCarga() {
  const [valor, setValor] = useState("");
  const [erro, setErro] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  // O depósito é pago na página segura da Stripe (Pix ou cartão) e volta para a carteira
  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro(undefined);
    const r = await depositarNaCarteira(paraNumero(valor));
    if (r.url) return window.location.assign(r.url);
    setEnviando(false);
    setErro(r.erro ?? "Não foi possível abrir o pagamento.");
  }

  return (
    <form onSubmit={enviar} noValidate className="mt-6 space-y-5 rounded-xl border border-line p-6">
      <div className="flex flex-wrap gap-2">
        {VALORES_RAPIDOS.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setValor(String(v))}
            className={`h-9 rounded-full border px-4 text-sm transition-colors ${
              paraNumero(valor) === v ? "border-white bg-white text-ink" : "border-line text-white/80 hover:border-white/40"
            }`}
          >
            {formatarReais(v)}
          </button>
        ))}
      </div>
      <CampoValor valor={valor} onChange={setValor} />
      <p className="text-xs text-muted">
        Entre R$ 10 e R$ 20.000. Paga com Pix ou cartão na página segura da Stripe.
      </p>
      {erro && <p className="text-sm text-red-300">{erro}</p>}
      <BotaoPrincipal type="submit" disabled={enviando || paraNumero(valor) <= 0}>
        {enviando ? "Abrindo o pagamento…" : `Depositar ${formatarReais(paraNumero(valor))}`}
      </BotaoPrincipal>
    </form>
  );
}

function FormSaque({ disponivel, aoConcluir }: { disponivel: number; aoConcluir: () => void }) {
  const [valor, setValor] = useState("");
  const [chave, setChave] = useState("");
  const [erro, setErro] = useState<string>();
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    const n = paraNumero(valor);
    if (n > disponivel) return setErro("O valor é maior do que o saldo disponível.");
    setEnviando(true);
    const r = await solicitarSaque(n, chave);
    setEnviando(false);
    if (r.erro) return setErro(r.erro);
    aoConcluir();
  }

  return (
    <form onSubmit={enviar} noValidate className="mt-6 space-y-5 rounded-xl border border-line p-6">
      <p className="text-sm text-muted">
        Disponível para saque: <span className="text-white">{formatarReais(disponivel)}</span>
      </p>
      <CampoValor valor={valor} onChange={setValor} />
      <button
        type="button"
        onClick={() => setValor(disponivel.toFixed(2).replace(".", ","))}
        className="-mt-2 text-xs underline text-muted hover:text-white"
      >
        Sacar tudo
      </button>
      <label className="block">
        <span className="text-sm text-white/80">Chave Pix</span>
        <input
          value={chave}
          onChange={(e) => setChave(e.target.value)}
          placeholder="CPF, e-mail, telefone ou chave aleatória"
          className="mt-2 h-12 w-full rounded-lg border border-line bg-transparent px-4 outline-none placeholder:text-muted/60 focus:border-white/60"
        />
      </label>
      <p className="text-xs text-muted">Saque mínimo de R$ 20. A equipe ZELLO confirma a transferência.</p>
      {erro && <p className="text-sm text-red-300">{erro}</p>}
      <BotaoPrincipal type="submit" disabled={enviando}>
        {enviando ? "Solicitando…" : "Solicitar saque"}
      </BotaoPrincipal>
    </form>
  );
}
