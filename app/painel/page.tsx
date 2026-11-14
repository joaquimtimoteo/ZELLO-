"use client";

import Link from "next/link";
import { formatarTamanho } from "@/components/CampoArquivo";
import { MinhasAusencias } from "@/components/Ausencias";
import { Oportunidades } from "@/components/Oportunidades";
import { PainelShell, useConta } from "@/components/painel";
import { servicos } from "@/lib/data";
import { formatarData, formatarTelefone, iniciais } from "@/lib/formatar";
import { Estrelas } from "@/components/Estrelas";
import { COMISSAO_TEXTO } from "@/lib/financeiro";
import { estadoPagamento, formatarReais, pedidosDoProfissional, resumoAvaliacoes } from "@/lib/pedidos";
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
          {profissional ? <Verificacao conta={conta} /> : <MinhasAusencias email={conta.email} />}
          {profissional && <Oportunidades conta={conta} />}
        </div>

        <aside className="space-y-10">
          {profissional && <Ganhos email={conta.email} />}
          {profissional && <Reputacao email={conta.email} />}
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

function PerfilProfissional({ conta }: { conta: Conta }) {
  return (
    <Bloco titulo="Perfil profissional">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-xs uppercase tracking-wider text-muted">Serviços e valor por visita</p>
        <Link href="/painel/perfil" className="text-xs underline hover:text-white">
          {conta.precos ? "Editar" : "Definir"}
        </Link>
      </div>
      <ul className="mt-3 space-y-2 text-sm">
        {(conta.servicos ?? []).map((slug) => (
          <li key={slug} className="flex justify-between gap-3 border-b border-line pb-2 last:border-0">
            <span>{servicos.find((s) => s.slug === slug)?.nome ?? slug}</span>
            <span className="text-muted">
              {conta.precos?.[slug] !== undefined ? formatarReais(conta.precos[slug]) : "sem valor"}
            </span>
          </li>
        ))}
      </ul>
      {conta.disponibilidade && (
        <>
          <p className="mt-6 text-xs uppercase tracking-wider text-muted">Disponibilidade</p>
          <p className="mt-2 text-sm text-white/80">
            {conta.disponibilidade.map((d) => ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][d]).join(" · ")}
          </p>
        </>
      )}
      {conta.experiencia && (
        <>
          <p className="mt-6 text-xs uppercase tracking-wider text-muted">Experiência</p>
          <p className="mt-2 text-sm text-white/80">{conta.experiencia}</p>
        </>
      )}
    </Bloco>
  );
}

function Ganhos({ email }: { email: string }) {
  const pagos = pedidosDoProfissional(email).filter((p) => p.pagamento && p.estado === "confirmado");
  const soma = (estado: "retido" | "liberado") =>
    pagos
      .filter((p) => estadoPagamento(p) === estado)
      .reduce((t, p) => t + (p.pagamento?.liquidoProfissional ?? 0), 0);

  return (
    <Bloco titulo="Ganhos">
      <dl className="divide-y divide-line border-y border-line text-sm">
        <div className="flex justify-between gap-3 py-3">
          <dt className="text-muted">A receber</dt>
          <dd>{formatarReais(soma("retido"))}</dd>
        </div>
        <div className="flex justify-between gap-3 py-3">
          <dt className="text-muted">Liberado</dt>
          <dd>{formatarReais(soma("liberado"))}</dd>
        </div>
      </dl>
      <p className="mt-3 text-xs text-muted">
        Valores já sem a comissão de {COMISSAO_TEXTO} da ZELLO. Cada pagamento é liberado depois do
        fim da ausência.
      </p>
    </Bloco>
  );
}

function Reputacao({ email }: { email: string }) {
  const { media, total, recentes } = resumoAvaliacoes(email);
  return (
    <Bloco titulo="Avaliações">
      {total === 0 ? (
        <p className="text-sm text-muted">
          Ainda sem avaliações. Os proprietários avaliam depois das primeiras visitas.
        </p>
      ) : (
        <>
          <div className="flex items-center gap-3">
            <span className="text-3xl font-light">{media.toLocaleString("pt-BR")}</span>
            <span>
              <Estrelas nota={media} />
              <span className="block text-xs text-muted">
                {total} {total === 1 ? "avaliação" : "avaliações"}
              </span>
            </span>
          </div>
          <ul className="mt-5 space-y-4 text-sm">
            {recentes.slice(0, 3).map((a) => (
              <li key={a.criadaEm} className="border-t border-line pt-4">
                <Estrelas nota={a.nota} tamanho="h-3.5 w-3.5" />
                {a.comentario && <p className="mt-2 text-white/80">{a.comentario}</p>}
                <p className="mt-1 text-xs text-muted">{a.proprietarioNome ?? "Proprietário"}</p>
              </li>
            ))}
          </ul>
        </>
      )}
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
