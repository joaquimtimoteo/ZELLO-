"use client";

import Link from "next/link";
import { formatarTamanho } from "@/components/CampoArquivo";
import { PainelShell, useConta } from "@/components/painel";
import { servicos } from "@/lib/data";
import { formatarData, formatarTelefone, iniciais } from "@/lib/formatar";
import type { Conta } from "@/lib/sessao";

const ESTADO_TEXTO = {
  pendente: "Verificação pendente",
  em_analise: "Verificação em análise",
  aprovado: "Perfil verificado",
  recusado: "Verificação recusada",
} as const;

export default function Painel() {
  const [conta] = useConta();
  if (!conta) return null;

  const profissional = conta.tipo === "profissional";
  const estado = conta.verificacao?.estado ?? "pendente";

  return (
    <PainelShell>
      {/* Cabeçalho do perfil */}
      <div className="flex flex-col gap-6 border-b border-line pb-10 sm:flex-row sm:items-center">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full border border-line text-xl font-light">
          {iniciais(conta.nome)}
        </span>
        <div className="flex-1">
          <h1 className="text-3xl font-light">{conta.nome}</h1>
          <p className="mt-1 text-sm text-muted">
            {profissional ? "Profissional" : "Proprietário"} · {conta.bairro}, Belo Horizonte ·
            membro desde {formatarData(conta.criadaEm)}
          </p>
        </div>
        {profissional && (
          <span className="w-fit rounded-full border border-line px-4 py-1.5 text-sm text-white/80">
            {ESTADO_TEXTO[estado]}
          </span>
        )}
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_320px]">
        <div className="space-y-10">
          {profissional ? <Verificacao conta={conta} /> : <ProximoPasso />}
          {profissional && <Oportunidades aprovado={estado === "aprovado"} />}
        </div>

        <aside className="space-y-10">
          {profissional && <PerfilProfissional conta={conta} />}
          <Bloco titulo="Contato">
            <dl className="divide-y divide-line text-sm">
              <Linha rotulo="E-mail" valor={conta.email} />
              <Linha rotulo="Telefone" valor={formatarTelefone(conta.telefone)} />
              <Linha rotulo={profissional ? "Bairro" : "Residência"} valor={conta.bairro} />
            </dl>
          </Bloco>
        </aside>
      </div>
    </PainelShell>
  );
}

/* ---------- Profissional ---------- */

function Verificacao({ conta }: { conta: Conta }) {
  const v = conta.verificacao;
  const estado = v?.estado ?? "pendente";

  const passos = [
    { nome: "Cadastro", detalhe: formatarData(conta.criadaEm), feito: true },
    {
      nome: "Documentos",
      detalhe: v?.enviadoEm ? `Enviados em ${formatarData(v.enviadoEm)}` : "Por enviar",
      feito: estado !== "pendente",
    },
    {
      nome: "Aprovação",
      detalhe: estado === "aprovado" ? "Concluída" : estado === "em_analise" ? "Em análise" : "Aguardando",
      feito: estado === "aprovado",
    },
  ];

  const mensagem = {
    pendente: "Envie os seus documentos para o seu perfil aparecer aos proprietários.",
    em_analise: "A equipe ZELLO está analisando os seus documentos e responde por e-mail.",
    aprovado: "Perfil verificado. Você já pode receber oportunidades de trabalho.",
    recusado: "Não foi possível verificar os documentos. Envie-os novamente.",
  }[estado];

  return (
    <Bloco titulo="Verificação de identidade">
      {/* Linha de progresso */}
      <ol className="grid grid-cols-3">
        {passos.map((p, i) => (
          <li key={p.nome} className="relative pr-4">
            <div className="flex items-center">
              <span
                className={`h-3 w-3 shrink-0 rounded-full ${p.feito ? "bg-white" : "border border-white/40"}`}
              />
              {i < passos.length - 1 && (
                <span className={`mx-2 h-px flex-1 ${passos[i + 1].feito ? "bg-white" : "bg-line"}`} />
              )}
            </div>
            <p className={`mt-3 text-sm ${p.feito ? "text-white" : "text-muted"}`}>{p.nome}</p>
            <p className="mt-0.5 text-xs text-muted">{p.detalhe}</p>
          </li>
        ))}
      </ol>

      <p className="mt-8 text-sm text-white/80">{mensagem}</p>

      {(estado === "pendente" || estado === "recusado") && (
        <Link
          href="/painel/verificacao"
          className="mt-6 inline-flex h-11 items-center rounded-full bg-white px-5 text-sm font-medium text-ink transition-colors hover:bg-neutral-200"
        >
          Enviar documentos
        </Link>
      )}

      {v?.arquivos && v.arquivos.length > 0 && (
        <div className="mt-8">
          <p className="text-xs uppercase tracking-wider text-muted">
            Documentos enviados · {v.documento === "cnh" ? "CNH" : "RG"} · CPF final {v.cpfFinal}
          </p>
          <ul className="mt-3 divide-y divide-line rounded-lg border border-line text-sm">
            {v.arquivos.map((a) => (
              <li key={a.campo} className="flex items-center justify-between gap-4 px-4 py-3">
                <span>{a.campo}</span>
                <span className="truncate text-right text-xs text-muted">
                  {a.nome} · {formatarTamanho(a.tamanho)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Bloco>
  );
}

function Oportunidades({ aprovado }: { aprovado: boolean }) {
  return (
    <Bloco titulo="Oportunidades de trabalho">
      <div className="rounded-lg border border-dashed border-white/15 px-6 py-10 text-center">
        <p className="text-sm text-white/80">
          {aprovado ? "Nenhuma oportunidade no momento." : "Disponível após a aprovação do perfil."}
        </p>
        <p className="mt-1 text-xs text-muted">
          Os pedidos de proprietários do seu bairro e serviços aparecem aqui.
        </p>
      </div>
    </Bloco>
  );
}

function PerfilProfissional({ conta }: { conta: Conta }) {
  const nomes = (conta.servicos ?? [])
    .map((slug) => servicos.find((s) => s.slug === slug)?.nome)
    .filter((n): n is string => Boolean(n));

  return (
    <Bloco titulo="Perfil profissional">
      <p className="text-xs uppercase tracking-wider text-muted">Serviços</p>
      <ul className="mt-3 space-y-2 text-sm">
        {nomes.map((n) => (
          <li key={n} className="border-b border-line pb-2 last:border-0">
            {n}
          </li>
        ))}
      </ul>
      {conta.experiencia && (
        <>
          <p className="mt-6 text-xs uppercase tracking-wider text-muted">Experiência</p>
          <p className="mt-2 text-sm text-white/80">{conta.experiencia}</p>
        </>
      )}
    </Bloco>
  );
}

/* ---------- Proprietário ---------- */

function ProximoPasso() {
  return (
    <Bloco titulo="Próximo passo">
      <p className="text-sm text-white/80">
        Em breve você poderá informar o período de ausência e escolher os cuidados para a sua
        casa.
      </p>
    </Bloco>
  );
}

/* ---------- Comuns ---------- */

function Bloco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-5 text-lg">{titulo}</h2>
      {children}
    </section>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="py-3">
      <dt className="text-xs text-muted">{rotulo}</dt>
      <dd className="mt-0.5 break-words">{valor}</dd>
    </div>
  );
}
