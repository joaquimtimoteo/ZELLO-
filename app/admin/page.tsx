"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatarTamanho } from "@/components/CampoArquivo";
import { BarrasHorizontais, Colunas } from "@/components/Graficos";
import { catalogo } from "@/lib/catalogo";
import { COMISSAO_TEXTO } from "@/lib/financeiro";
import { formatarData } from "@/lib/formatar";
import { estadoPagamento, formatarReais, situacao, todosOsPedidos, type Pedido } from "@/lib/pedidos";
import { atualizarConta, listarProfissionais, type Conta } from "@/lib/sessao";
import {
  contasDeTeste,
  criarDadosDeTeste,
  removerDadosDeTeste,
  SENHA_TESTE,
} from "@/lib/teste";

// Versão mínima da administração (Etapa 9): aprovar ou recusar profissionais.
// Nesta demonstração não tem login próprio; terá na versão com backend.

const nomeServico = (slug: string) => catalogo.find((s) => s.slug === slug)?.nome ?? slug;

export default function Admin() {
  const [profissionais, setProfissionais] = useState<Conta[]>([]);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [teste, setTeste] = useState<Conta[]>([]);
  // A data de hoje só é lida no navegador (useEffect), não durante a pré-renderização
  const [agora, setAgora] = useState<number | null>(null);

  function recarregar() {
    setAgora(Date.now());
    setProfissionais(listarProfissionais());
    setPedidos(todosOsPedidos());
    setTeste(contasDeTeste());
  }

  useEffect(() => {
    recarregar();
  }, []);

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

  function decidir(email: string, aprovar: boolean) {
    const atual = profissionais.find((p) => p.email === email)?.verificacao;
    if (!atual) return;
    atualizarConta(email, { verificacao: { ...atual, estado: aprovar ? "aprovado" : "recusado" } });
    recarregar();
  }

  const emAnalise = profissionais.filter((p) => p.verificacao?.estado === "em_analise");
  const outros = profissionais.filter((p) => p.verificacao?.estado !== "em_analise");

  return (
    <div className="min-h-[100svh]">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <Link href="/" className="text-2xl font-light tracking-wide">
            ZELLO<sup className="ml-0.5 text-xs">®</sup>
          </Link>
          <span className="text-sm text-muted">Administração · demonstração</span>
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

        <h2 className="mt-16 text-2xl font-light">Verificação de profissionais</h2>
        <p className="mt-3 text-muted">
          {emAnalise.length === 0
            ? "Nenhum profissional aguardando análise."
            : `${emAnalise.length} ${emAnalise.length === 1 ? "profissional aguardando" : "profissionais aguardando"} análise.`}
        </p>

        <ul className="mt-10 space-y-4">
          {emAnalise.map((p) => (
            <li key={p.email} className="rounded-xl border border-white/40 p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-lg">{p.nome}</p>
                <p className="text-sm text-muted">
                  Enviado em {formatarData(p.verificacao?.enviadoEm)}
                </p>
              </div>
              <p className="mt-1 text-sm text-muted">
                {p.email} · {p.bairro} · {p.verificacao?.documento === "cnh" ? "CNH" : "RG"} · CPF final{" "}
                {p.verificacao?.cpfFinal}
              </p>
              <p className="mt-3 text-sm text-white/80">
                {(p.servicos ?? []).map(nomeServico).join(" · ")}
              </p>
              <ul className="mt-4 divide-y divide-line rounded-lg border border-line text-sm">
                {p.verificacao?.arquivos?.map((a) => (
                  <li key={a.campo} className="flex justify-between gap-4 px-4 py-2.5">
                    <span>{a.campo}</span>
                    <span className="truncate text-xs text-muted">
                      {a.nome} · {formatarTamanho(a.tamanho)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex gap-3">
                <button
                  type="button"
                  onClick={() => decidir(p.email, true)}
                  className="h-10 rounded-full bg-white px-5 text-sm font-medium text-ink transition-colors hover:bg-neutral-200"
                >
                  Aprovar
                </button>
                <button
                  type="button"
                  onClick={() => decidir(p.email, false)}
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
                <li key={p.email} className="flex flex-wrap justify-between gap-2 py-3">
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
        {/* Usuários de teste */}
        <section className="mt-20 border-t border-line pt-12">
          <h2 className="text-2xl font-light">Usuários de teste</h2>
          <p className="mt-3 max-w-2xl text-sm text-muted">
            Cria 3 proprietários e 4 profissionais (aprovados, em análise e sem documentos) com 4
            pedidos em situações diferentes. Todos usam a senha{" "}
            <span className="text-white">{SENHA_TESTE}</span>. Criar de novo repõe o estado inicial.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                criarDadosDeTeste();
                recarregar();
              }}
              className="h-10 rounded-full bg-white px-5 text-sm font-medium text-ink transition-colors hover:bg-neutral-200"
            >
              {teste.length ? "Repor usuários de teste" : "Criar usuários de teste"}
            </button>
            {teste.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  removerDadosDeTeste();
                  recarregar();
                }}
                className="h-10 rounded-full border border-line px-5 text-sm text-white/80 transition-colors hover:border-white/40"
              >
                Remover usuários de teste
              </button>
            )}
          </div>

          {teste.length > 0 && (
            <div className="mt-8 overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-line text-xs text-muted">
                  <tr>
                    <th className="px-4 py-3 font-normal">Nome</th>
                    <th className="px-4 py-3 font-normal">E-mail</th>
                    <th className="px-4 py-3 font-normal">Tipo</th>
                    <th className="px-4 py-3 font-normal">Situação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {teste.map((c) => (
                    <tr key={c.email}>
                      <td className="px-4 py-3">{c.nome}</td>
                      <td className="px-4 py-3 font-mono text-xs">{c.email}</td>
                      <td className="px-4 py-3 text-white/80">
                        {c.tipo === "proprietario" ? "Proprietário" : "Profissional"}
                      </td>
                      <td className="px-4 py-3 text-muted">
                        {c.tipo === "proprietario"
                          ? `${pedidos.filter((p) => p.proprietarioEmail === c.email).length} pedidos`
                          : {
                              aprovado: "Aprovado",
                              em_analise: "Em análise",
                              recusado: "Recusado",
                              pendente: "Sem documentos",
                            }[c.verificacao?.estado ?? "pendente"]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
