"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { formatarTamanho } from "@/components/CampoArquivo";
import { MinhasAusencias } from "@/components/Ausencias";
import { Oportunidades } from "@/components/Oportunidades";
import { PainelShell, useConta } from "@/components/painel";
import { servicos } from "@/lib/data";
import { formatarData, formatarTelefone } from "@/lib/formatar";
import { Avatar } from "@/components/Avatar";
import { Estrelas } from "@/components/Estrelas";
import { COMISSAO_TEXTO } from "@/lib/financeiro";
import { meuSaldo, type Saldo } from "@/lib/carteira";
import { formatarReais, resumoAvaliacoes, type ResumoAvaliacoes } from "@/lib/pedidos";
import { atualizarFoto, type Conta } from "@/lib/sessao";

const ESTADO_TEXTO = {
  pendente: "Verificação pendente",
  em_analise: "Verificação em análise",
  aprovado: "Perfil verificado",
  recusado: "Verificação recusada",
} as const;

// Foto de perfil com botão para trocar
function FotoPerfil({ conta }: { conta: Conta }) {
  const [url, setUrl] = useState(conta.fotoUrl);
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState<string>();

  async function escolher(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;
    setAEnviar(true);
    setErro(undefined);
    const r = await atualizarFoto(conta.id, arquivo);
    setAEnviar(false);
    if (r.erro) setErro(r.erro);
    else setUrl(r.url);
  }

  return (
    <div className="flex items-center gap-4 sm:flex-col sm:items-center sm:gap-2">
      <Avatar nome={conta.nome} fotoUrl={url} tamanho="g" />
      <label className="cursor-pointer text-xs text-muted underline hover:text-white">
        {aEnviar ? "Enviando…" : url ? "Trocar foto" : "Adicionar foto"}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={escolher}
          disabled={aEnviar}
          className="sr-only"
        />
      </label>
      {erro && <span className="text-xs text-red-300">{erro}</span>}
    </div>
  );
}

export default function Painel() {
  const [conta] = useConta();
  if (!conta) return null;

  const profissional = conta.tipo === "profissional";
  const estado = conta.verificacao?.estado ?? "pendente";

  return (
    <PainelShell>
      {/* Cabeçalho do perfil */}
      <div className="flex flex-col gap-6 border-b border-line pb-10 sm:flex-row sm:items-center">
        <FotoPerfil conta={conta} />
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
          {profissional ? <Verificacao conta={conta} /> : <MinhasAusencias id={conta.id} />}
          {profissional && <Oportunidades conta={conta} />}
        </div>

        <aside className="space-y-10">
          <ResumoCarteira profissional={profissional} />
          {profissional && <Reputacao id={conta.id} />}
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

function ResumoCarteira({ profissional }: { profissional: boolean }) {
  const [saldo, setSaldo] = useState<Saldo>();
  useEffect(() => {
    meuSaldo().then(setSaldo);
  }, []);

  return (
    <Bloco titulo="Carteira">
      <dl className="divide-y divide-line border-y border-line text-sm">
        <div className="flex justify-between gap-3 py-3">
          <dt className="text-muted">Disponível</dt>
          <dd>{saldo ? formatarReais(saldo.disponivel) : "…"}</dd>
        </div>
        {profissional && (
          <div className="flex justify-between gap-3 py-3">
            <dt className="text-muted">Retido</dt>
            <dd>{saldo ? formatarReais(saldo.retido) : "…"}</dd>
          </div>
        )}
      </dl>
      <p className="mt-3 text-xs text-muted">
        {profissional
          ? `Ganhos já sem a comissão de ${COMISSAO_TEXTO} da ZELLO. O retido fica disponível depois do fim de cada ausência.`
          : "Pague as suas ausências com o saldo da carteira."}
      </p>
      <Link href="/painel/carteira" className="mt-4 inline-block text-sm underline hover:text-white">
        {profissional ? "Ver movimentos e sacar" : "Ver carteira e adicionar saldo"}
      </Link>
    </Bloco>
  );
}

function Reputacao({ id }: { id: string }) {
  const [resumo, setResumo] = useState<ResumoAvaliacoes>({ media: 0, total: 0, recentes: [] });
  useEffect(() => {
    resumoAvaliacoes(id).then(setResumo);
  }, [id]);

  const { media, total, recentes } = resumo;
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
