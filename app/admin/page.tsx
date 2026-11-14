"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatarTamanho } from "@/components/CampoArquivo";
import { BarrasHorizontais, Colunas } from "@/components/Graficos";
import { catalogo } from "@/lib/catalogo";
import { COMISSAO_TEXTO } from "@/lib/financeiro";
import { formatarData, formatarTelefone } from "@/lib/formatar";
import { estadoPagamento, formatarReais, situacao, todosOsPedidos, type Pedido } from "@/lib/pedidos";
import { Avatar } from "@/components/Avatar";
import { useConta } from "@/components/painel";
import { marcarSaquePago, saquesPorPagar, type Movimento } from "@/lib/carteira";
import { decidirVerificacao, linkDocumento, listarProfissionais, type Conta } from "@/lib/sessao";

// Administração: só contas com tipo "admin" (atribuído no painel do Supabase).
// Verificação, pedidos, pagamentos e receita vêm todos do Supabase.

const nomeServico = (slug: string) => catalogo.find((s) => s.slug === slug)?.nome ?? slug;

export default function Admin() {
  const [conta] = useConta();
  const [profissionais, setProfissionais] = useState<Conta[]>([]);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [saques, setSaques] = useState<Movimento[]>([]);
  // A data de hoje só é lida no navegador (useEffect), não durante a pré-renderização
  const [agora, setAgora] = useState<number | null>(null);

  async function recarregar() {
    setAgora(Date.now());
    const [lista, profs, pendentes] = await Promise.all([
      todosOsPedidos(),
      listarProfissionais(),
      saquesPorPagar(),
    ]);
    setPedidos(lista);
    setProfissionais(profs);
    setSaques(pendentes);
  }

  useEffect(() => {
    if (conta?.tipo === "admin") recarregar();
  }, [conta]);

  // Receita da ZELLO = comissões dos pedidos pagos e não reembolsados
  const validos = pedidos.filter((p) => p.pagamento && estadoPagamento(p) !== "reembolsado");
  const transacionado = validos.reduce((t, p) => t + p.pagamento!.valor, 0);
  const comissoes = validos.reduce((t, p) => t + p.pagamento!.comissao, 0);

  // Valor transacionado nas últimas 8 semanas (semana a começar na segunda-feira)
  const inicioSemana = (d: Date) => {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
    return x;
  };
  const estaSemana = inicioSemana(new Date(agora ?? 0));
  const semanas = Array.from({ length: agora === null ? 0 : 8 }, (_, i) => {
    const ini = new Date(estaSemana);
    ini.setDate(ini.getDate() - (7 - i) * 7);
    const fim = new Date(ini);
    fim.setDate(fim.getDate() + 7);
    const daSemana = validos.filter((p) => {
      const pago = new Date(p.pagamento!.pagoEm);
      return pago >= ini && pago < fim;
    });
    const valor = daSemana.reduce((t, p) => t + p.pagamento!.valor, 0);
    const receita = daSemana.reduce((t, p) => t + p.pagamento!.comissao, 0);
    const rotulo = ini.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    return {
      rotulo,
      valor,
      detalhe: `Semana de ${rotulo} · ${daSemana.length} ${daSemana.length === 1 ? "pedido" : "pedidos"} · receita ${formatarReais(receita)}`,
    };
  });

  // Pedidos ativos por serviço (sem recusados e cancelados), do maior para o menor
  const ativos = pedidos.filter((p) => p.estado !== "recusado" && p.estado !== "cancelado");
  const porServico = catalogo
    .map((s) => ({ rotulo: s.nome, valor: ativos.filter((p) => p.cuidados.some((c) => c.slug === s.slug)).length }))
    .sort((a, b) => b.valor - a.valor);

  // Títulos que dizem a conclusão (regra de design 14)
  const semanaAtual = semanas[semanas.length - 1];
  const tituloSemanas = validos.length && semanaAtual
    ? `${formatarReais(semanaAtual.valor)} transacionados esta semana`
    : "Ainda não há pagamentos";
  const tituloServicos = porServico[0]?.valor
    ? `${porServico[0].rotulo} lidera os pedidos`
    : "Ainda não há pedidos ativos";

  // Pedidos por situação, na ordem do ciclo de vida
  const ETAPAS = ["Pagamento pendente", "Aguardando resposta", "Agendado", "Em andamento", "Concluído", "Recusado"];
  const porSituacao = ETAPAS.map((rotulo) => ({
    rotulo,
    valor: pedidos.filter((p) => situacao(p).startsWith(rotulo)).length,
  }));
  const parados = porSituacao[0].valor + porSituacao[1].valor;
  const tituloSituacao = pedidos.length
    ? `${parados} ${parados === 1 ? "pedido espera" : "pedidos esperam"} pagamento ou resposta`
    : "Ainda não há pedidos";

  async function decidir(id: string, aprovar: boolean) {
    const resultado = await decidirVerificacao(id, aprovar);
    if (resultado.erro) alert(resultado.erro);
    await recarregar();
  }

  async function abrirDocumento(caminho?: string) {
    if (!caminho) return;
    const url = await linkDocumento(caminho);
    if (url) window.open(url, "_blank", "noopener");
  }

  const emAnalise = profissionais.filter((p) => p.verificacao?.estado === "em_analise");
  const outros = profissionais.filter((p) => p.verificacao?.estado !== "em_analise");

  if (!conta) return null;
  if (conta.tipo !== "admin") {
    return (
      <main className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="text-3xl font-light">Área reservada à equipe ZELLO</h1>
        <p className="mt-3 text-muted">Esta conta não tem permissão de administração.</p>
        <Link href="/painel" className="mt-6 inline-block underline">
          Voltar ao painel
        </Link>
      </main>
    );
  }

  return (
    <div className="min-h-[100svh]">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <Link href="/" className="text-2xl font-light tracking-wide">
            ZELLO<sup className="ml-0.5 text-xs">®</sup>
          </Link>
          <span className="text-sm text-muted">Administração · {conta.nome}</span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-16">
        <h1 className="text-4xl font-light">Visão geral</h1>
        <dl className="mt-8 grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3">
          <div className="bg-ink p-5">
            <dt className="text-sm text-muted">Pedidos pagos</dt>
            <dd className="mt-1 text-2xl font-light">{validos.length}</dd>
          </div>
          <div className="bg-ink p-5">
            <dt className="text-sm text-muted">Valor transacionado</dt>
            <dd className="mt-1 text-2xl font-light">{formatarReais(transacionado)}</dd>
          </div>
          <div className="bg-ink p-5">
            <dt className="text-sm text-muted">Receita ZELLO ({COMISSAO_TEXTO})</dt>
            <dd className="mt-1 text-2xl font-light">{formatarReais(comissoes)}</dd>
          </div>
        </dl>

        {agora !== null && (
        <div className="mt-10 space-y-6">
          <Colunas
            titulo={tituloSemanas}
            subtitulo={`Valor transacionado por semana (R$), nas últimas 8 semanas. A receita da ZELLO é ${COMISSAO_TEXTO} deste valor.`}
            dados={semanas}
            formatar={formatarReais}
            formatarEixo={(v) => (v >= 1000 ? `${(v / 1000).toLocaleString("pt-BR")} mil` : v.toLocaleString("pt-BR"))}
          />
          <div className="grid gap-6 lg:grid-cols-2">
            <BarrasHorizontais
              titulo={tituloServicos}
              subtitulo="Pedidos ativos que incluem cada serviço."
              dados={porServico}
            />
            <BarrasHorizontais
              titulo={tituloSituacao}
              subtitulo="Pedidos por situação, na ordem do ciclo de vida."
              dados={porSituacao}
            />
          </div>
        </div>
        )}

        <h2 className="mt-16 text-2xl font-light">Saques por pagar</h2>
        <p className="mt-3 text-muted">
          {saques.length === 0
            ? "Nenhum saque aguardando transferência."
            : `${saques.length} ${saques.length === 1 ? "saque" : "saques"} · ${formatarReais(
                saques.reduce((t, m) => t + Math.abs(m.valor), 0),
              )} a transferir por Pix.`}
        </p>
        {saques.length > 0 && (
          <ul className="mt-6 divide-y divide-line border-y border-line text-sm">
            {saques.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                <div>
                  <p>
                    {m.usuarioNome ?? "Usuário"} · {formatarReais(Math.abs(m.valor))}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    Solicitado em {new Date(m.criadoEm).toLocaleDateString("pt-BR")} · chave Pix{" "}
                    <span className="font-mono text-white/80">{m.chavePix}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const r = await marcarSaquePago(m.id);
                    if (r.erro) alert(r.erro);
                    await recarregar();
                  }}
                  className="h-10 rounded-full bg-white px-5 text-sm font-medium text-ink transition-colors hover:bg-neutral-200"
                >
                  Marcar como transferido
                </button>
              </li>
            ))}
          </ul>
        )}

        <h2 className="mt-16 text-2xl font-light">Verificação de profissionais</h2>
        <p className="mt-3 text-muted">
          {emAnalise.length === 0
            ? "Nenhum profissional aguardando análise."
            : `${emAnalise.length} ${emAnalise.length === 1 ? "profissional aguardando" : "profissionais aguardando"} análise.`}
        </p>

        <ul className="mt-10 space-y-4">
          {emAnalise.map((p) => (
            <li key={p.id} className="rounded-xl border border-white/40 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-3">
                  <Avatar nome={p.nome} fotoUrl={p.fotoUrl} />
                  <span className="text-lg">{p.nome}</span>
                </span>
                <p className="text-sm text-muted">
                  Enviado em {formatarData(p.verificacao?.enviadoEm)}
                </p>
              </div>
              <p className="mt-1 text-sm text-muted">
                {formatarTelefone(p.telefone)} · {p.bairro} · {p.verificacao?.documento === "cnh" ? "CNH" : "RG"} · CPF final{" "}
                {p.verificacao?.cpfFinal}
              </p>
              <p className="mt-3 text-sm text-white/80">
                {(p.servicos ?? []).map(nomeServico).join(" · ")}
              </p>
              <ul className="mt-4 divide-y divide-line rounded-lg border border-line text-sm">
                {p.verificacao?.arquivos?.map((a) => (
                  <li key={a.campo} className="flex items-center justify-between gap-4 px-4 py-2.5">
                    <span>{a.campo}</span>
                    <span className="flex items-center gap-3">
                      <span className="truncate text-xs text-muted">
                        {a.nome} · {formatarTamanho(a.tamanho)}
                      </span>
                      {a.caminho && (
                        <button
                          type="button"
                          onClick={() => abrirDocumento(a.caminho)}
                          className="text-xs underline hover:text-white"
                        >
                          Abrir
                        </button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex gap-3">
                <button
                  type="button"
                  onClick={() => decidir(p.id, true)}
                  className="h-10 rounded-full bg-white px-5 text-sm font-medium text-ink transition-colors hover:bg-neutral-200"
                >
                  Aprovar
                </button>
                <button
                  type="button"
                  onClick={() => decidir(p.id, false)}
                  className="h-10 rounded-full border border-line px-5 text-sm text-white/80 transition-colors hover:border-white/40"
                >
                  Recusar
                </button>
              </div>
            </li>
          ))}
        </ul>

        {outros.length > 0 && (
          <>
            <h2 className="mt-16 text-lg">Todos os profissionais</h2>
            <ul className="mt-4 divide-y divide-line border-y border-line text-sm">
              {outros.map((p) => (
                <li key={p.id} className="flex flex-wrap justify-between gap-2 py-3">
                  <span>{p.nome}</span>
                  <span className="text-muted">
                    {{
                      aprovado: "Aprovado",
                      recusado: "Recusado",
                      pendente: "Sem documentos",
                      em_analise: "Em análise",
                    }[p.verificacao?.estado ?? "pendente"]}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
    </div>
  );
}
