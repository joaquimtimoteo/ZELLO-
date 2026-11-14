"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatarTamanho } from "@/components/CampoArquivo";
import { catalogo } from "@/lib/catalogo";
import { formatarData } from "@/lib/formatar";
import { atualizarConta, listarProfissionais, type Conta } from "@/lib/sessao";

// Versão mínima da administração (Etapa 9): aprovar ou recusar profissionais.
// Nesta demonstração não tem login próprio; terá na versão com backend.

const nomeServico = (slug: string) => catalogo.find((s) => s.slug === slug)?.nome ?? slug;

export default function Admin() {
  const [profissionais, setProfissionais] = useState<Conta[]>([]);

  useEffect(() => {
    setProfissionais(listarProfissionais());
  }, []);

  function decidir(email: string, aprovar: boolean) {
    const atual = profissionais.find((p) => p.email === email)?.verificacao;
    if (!atual) return;
    atualizarConta(email, { verificacao: { ...atual, estado: aprovar ? "aprovado" : "recusado" } });
    setProfissionais(listarProfissionais());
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
        <h1 className="text-4xl font-light">Verificação de profissionais</h1>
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
      </main>
    </div>
  );
}
