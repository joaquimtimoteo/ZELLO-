"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ICONES_SERVICOS, IconeVoltar } from "@/components/icones";
import { PainelShell, useConta } from "@/components/painel";
import { catalogo } from "@/lib/catalogo";
import {
  diasDeAusencia,
  FREQUENCIAS,
  formatarPeriodo,
  formatarReais,
  hojeISO,
  resumoAvaliacoes,
  salvarPedido,
  visitas,
  type Cuidado,
  type DadosCasa,
  type Frequencia,
} from "@/lib/pedidos";
import { profissionaisExemplo } from "@/lib/profissionais-exemplo";
import { profissionaisAprovados } from "@/lib/sessao";

const PASSOS = ["Período", "Cuidados", "Sua casa", "Profissional", "Resumo"];

const nomeServico = (slug: string) => catalogo.find((s) => s.slug === slug)?.nome ?? slug;
const rotuloFrequencia = (f: Frequencia) => FREQUENCIAS.find((x) => x.valor === f)?.rotulo ?? f;

export default function NovoPedido() {
  const router = useRouter();
  const [conta] = useConta();

  const [passo, setPasso] = useState(0);
  const [erro, setErro] = useState<string>();
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [cuidados, setCuidados] = useState<Cuidado[]>([]);
  const [casa, setCasa] = useState<DadosCasa>({ tipo: "casa", acesso: "", animais: "", observacoes: "" });
  const [profissionalId, setProfissionalId] = useState<string>();

  // Serviço já escolhido a partir do catálogo (?servico=pets)
  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get("servico");
    if (slug && catalogo.some((s) => s.slug === slug)) {
      setCuidados([{ slug, frequencia: slug === "pets" ? "diaria" : "2dias" }]);
    }
  }, []);

  const dias = inicio && fim && fim >= inicio ? diasDeAusencia(inicio, fim) : 0;

  // Profissionais reais aprovados (com preços e disponíveis em algum dia do período) + exemplos
  const [reais, setReais] = useState<
    { id: string; nome: string; bairro: string; nota?: number; avaliacoes?: number; experiencia: string; precos: Record<string, number>; disponibilidade?: number[]; exemplo: false }[]
  >([]);
  useEffect(() => {
    setReais(
      profissionaisAprovados().map((c) => {
        const r = resumoAvaliacoes(c.email);
        return {
        id: c.email,
        nome: c.nome,
        bairro: c.bairro,
        nota: r.total ? r.media : undefined,
        avaliacoes: r.total || undefined,
        experiencia: c.experiencia || "Profissional verificado pela ZELLO.",
        precos: c.precos ?? {},
        disponibilidade: c.disponibilidade,
        exemplo: false as const,
        };
      }),
    );
  }, []);

  const diasDaSemana = useMemo(() => {
    const set = new Set<number>();
    if (!dias) return set;
    const [a, m, d] = inicio.split("-").map(Number);
    for (let i = 0; i < Math.min(dias, 7); i++) set.add(new Date(a, m - 1, d + i).getDay());
    return set;
  }, [inicio, dias]);

  // Profissionais que fazem todos os cuidados escolhidos, com o orçamento de cada um
  const opcoes = useMemo(() => {
    const exemplos = profissionaisExemplo.map((p) => ({ ...p, exemplo: true as const }));
    return [...reais, ...exemplos]
      .filter((p) => cuidados.every((c) => p.precos[c.slug] !== undefined))
      .filter((p) => p.exemplo || !p.disponibilidade || p.disponibilidade.some((d) => diasDaSemana.has(d)))
      .map((p) => {
        const itens = cuidados.map((c) => ({
          slug: c.slug,
          visitas: visitas(c.frequencia, dias),
          precoVisita: p.precos[c.slug],
        }));
        const total = itens.reduce((t, i) => t + i.visitas * i.precoVisita, 0);
        return { ...p, itens, total };
      })
      // reais primeiro, depois por valor
      .sort((a, b) => Number(a.exemplo) - Number(b.exemplo) || a.total - b.total);
  }, [cuidados, dias, reais, diasDaSemana]);

  const escolhido = opcoes.find((o) => o.id === profissionalId);

  if (!conta) return null;

  if (conta.tipo !== "proprietario") {
    return (
      <PainelShell>
        <p className="text-muted">Só contas de proprietário podem contratar cuidados.</p>
        <Link href="/painel" className="mt-4 inline-block underline">
          Voltar ao painel
        </Link>
      </PainelShell>
    );
  }

  function validar(): string | undefined {
    switch (passo) {
      case 0:
        if (!inicio || !fim) return "Informe a data de saída e a data de volta.";
        if (inicio < hojeISO()) return "A data de saída não pode ser no passado.";
        if (fim < inicio) return "A data de volta precisa ser depois da saída.";
        return;
      case 1:
        return cuidados.length ? undefined : "Escolha pelo menos um cuidado.";
      case 2:
        if (casa.acesso.trim().length < 5) return "Explique como o profissional terá acesso à casa.";
        if (cuidados.some((c) => c.slug === "pets") && !casa.animais.trim())
          return "Conte-nos sobre os seus animais.";
        return;
      case 3:
        return escolhido ? undefined : "Escolha um profissional.";
    }
  }

  function continuar() {
    const e = validar();
    setErro(e);
    if (!e) setPasso((p) => p + 1);
  }

  function voltar() {
    setErro(undefined);
    setPasso((p) => p - 1);
  }

  function alternarCuidado(slug: string) {
    setProfissionalId(undefined);
    setCuidados((atual) =>
      atual.some((c) => c.slug === slug)
        ? atual.filter((c) => c.slug !== slug)
        : [...atual, { slug, frequencia: slug === "pets" ? "diaria" : "2dias" }],
    );
  }

  function mudarFrequencia(slug: string, frequencia: Frequencia) {
    setCuidados((atual) => atual.map((c) => (c.slug === slug ? { ...c, frequencia } : c)));
  }

  function confirmar() {
    if (!conta || !escolhido) return;
    const pedido = salvarPedido(
      {
      proprietarioEmail: conta.email,
      proprietarioNome: conta.nome,
      bairro: conta.bairro,
      inicio,
      fim,
      cuidados,
      casa,
      profissionalId: escolhido.id,
      profissionalNome: escolhido.nome,
      itens: escolhido.itens,
      total: escolhido.total,
      },
      // profissionais de exemplo confirmam na hora; os reais precisam de aceitar
      escolhido.exemplo ? "confirmado" : "aguardando",
    );
    router.push(`/painel/pagamento?pedido=${pedido.id}`);
  }

  return (
    <PainelShell>
      <Link
        href="/painel"
        className="inline-flex items-center gap-1 text-sm text-muted transition-colors hover:text-white"
      >
        <IconeVoltar className="h-4 w-4" />
        Cancelar e voltar ao painel
      </Link>

      <h1 className="mt-10 text-4xl font-light">Nova ausência</h1>

      {/* Passos */}
      <ol className="mt-8 grid grid-cols-5 gap-2">
        {PASSOS.map((nome, i) => (
          <li key={nome}>
            <span className={`block h-0.5 ${i <= passo ? "bg-white" : "bg-line"}`} />
            <span className={`mt-2 hidden text-xs sm:block ${i === passo ? "text-white" : "text-muted"}`}>
              {i + 1}. {nome}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-xs text-muted sm:hidden">
        Passo {passo + 1} de {PASSOS.length}: {PASSOS[passo]}
      </p>

      <div className="mt-12 max-w-2xl">
        {/* 1. Período */}
        {passo === 0 && (
          <section>
            <h2 className="text-2xl font-light">Quando você vai estar fora?</h2>
            <div className="mt-8 grid gap-5 sm:grid-cols-2">
              <CampoData rotulo="Saída" valor={inicio} min={hojeISO()} onChange={setInicio} />
              <CampoData rotulo="Volta" valor={fim} min={inicio || hojeISO()} onChange={setFim} />
            </div>
            {dias > 0 && (
              <p className="mt-6 text-sm text-white/80">
                {dias} {dias === 1 ? "dia" : "dias"} fora de casa · {formatarPeriodo(inicio, fim)}
              </p>
            )}
          </section>
        )}

        {/* 2. Cuidados */}
        {passo === 1 && (
          <section>
            <h2 className="text-2xl font-light">Que cuidados a sua casa precisa?</h2>
            <p className="mt-2 text-sm text-muted">
              Escolha um ou mais e a frequência de cada um durante os {dias} dias.
            </p>
            <ul className="mt-8 space-y-3">
              {catalogo.map((s) => {
                const Icone = ICONES_SERVICOS[s.slug];
                const atual = cuidados.find((c) => c.slug === s.slug);
                return (
                  <li
                    key={s.slug}
                    className={`rounded-xl border p-4 transition-colors ${atual ? "border-white/60" : "border-line"}`}
                  >
                    <label className="flex cursor-pointer items-center gap-4">
                      <input
                        type="checkbox"
                        checked={Boolean(atual)}
                        onChange={() => alternarCuidado(s.slug)}
                        className="accent-white"
                      />
                      <Icone className="h-5 w-5 shrink-0 text-white/80" />
                      <span className="flex-1">
                        <span className="block">{s.nome}</span>
                        <span className="block text-xs text-muted">{s.resumo}</span>
                      </span>
                    </label>
                    {atual && (
                      <div className="mt-4 flex flex-wrap gap-2 pl-9">
                        {FREQUENCIAS.map((f) => (
                          <button
                            key={f.valor}
                            type="button"
                            onClick={() => mudarFrequencia(s.slug, f.valor)}
                            className={`rounded-full border px-3 py-1.5 text-xs transition-colors ${
                              atual.frequencia === f.valor
                                ? "border-white bg-white text-ink"
                                : "border-line text-white/80 hover:border-white/40"
                            }`}
                          >
                            {f.rotulo}
                          </button>
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* 3. Casa */}
        {passo === 2 && (
          <section className="space-y-6">
            <h2 className="text-2xl font-light">Conte-nos sobre a sua casa</h2>
            <p className="text-sm text-muted">Bairro: {conta.bairro}, Belo Horizonte</p>

            <div className="grid grid-cols-2 gap-2">
              {(["casa", "apartamento"] as const).map((t) => (
                <label
                  key={t}
                  className="flex cursor-pointer items-center gap-3 rounded-lg border border-line px-4 py-3 text-sm has-[:checked]:border-white/60"
                >
                  <input
                    type="radio"
                    name="tipo"
                    checked={casa.tipo === t}
                    onChange={() => setCasa({ ...casa, tipo: t })}
                    className="accent-white"
                  />
                  {t === "casa" ? "Casa" : "Apartamento"}
                </label>
              ))}
            </div>

            <AreaTexto
              rotulo="Como o profissional terá acesso à casa?"
              exemplo="Ex.: deixo a chave com o porteiro; o alarme desliga com o código que envio depois."
              valor={casa.acesso}
              onChange={(v) => setCasa({ ...casa, acesso: v })}
            />
            {cuidados.some((c) => c.slug === "pets") && (
              <AreaTexto
                rotulo="Os seus animais"
                exemplo="Ex.: Rex, cachorro de 5 anos; come 2 vezes por dia; passeio de 30 minutos."
                valor={casa.animais}
                onChange={(v) => setCasa({ ...casa, animais: v })}
              />
            )}
            <AreaTexto
              rotulo="Observações (opcional)"
              exemplo="Ex.: as plantas da varanda precisam de mais água."
              valor={casa.observacoes}
              onChange={(v) => setCasa({ ...casa, observacoes: v })}
            />
          </section>
        )}

        {/* 4. Profissional */}
        {passo === 3 && (
          <section>
            <h2 className="text-2xl font-light">Escolha o profissional</h2>
            <p className="mt-2 text-sm text-muted">
              Profissionais marcados como exemplo servem só para demonstração.
            </p>

            {opcoes.length === 0 ? (
              <p className="mt-8 rounded-lg border border-dashed border-white/15 p-6 text-sm text-white/80">
                Nenhum profissional faz todos os cuidados escolhidos. Volte e retire algum cuidado.
              </p>
            ) : (
              <ul className="mt-6 space-y-3">
                {opcoes.map((p) => (
                  <li key={p.id}>
                    <label
                      className={`block cursor-pointer rounded-xl border p-5 transition-colors ${
                        profissionalId === p.id ? "border-white/60" : "border-line hover:border-white/30"
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <input
                          type="radio"
                          name="profissional"
                          checked={profissionalId === p.id}
                          onChange={() => setProfissionalId(p.id)}
                          className="mt-1.5 accent-white"
                        />
                        <div className="flex-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <p className="text-lg">{p.nome}</p>
                            <p className="text-lg">{formatarReais(p.total)}</p>
                          </div>
                          <p className="text-sm text-muted">
                            {p.exemplo ? "Exemplo · " : ""}
                            {p.bairro}
                            {p.nota ? ` · nota ${p.nota.toLocaleString("pt-BR")} (${p.avaliacoes} ${p.avaliacoes === 1 ? "avaliação" : "avaliações"})` : " · ainda sem avaliações"}{" "}
                            · verificado
                          </p>
                          <p className="mt-2 text-sm text-white/80">{p.experiencia}</p>
                          <ul className="mt-3 space-y-1 text-xs text-muted">
                            {p.itens.map((i) => (
                              <li key={i.slug}>
                                {nomeServico(i.slug)}: {i.visitas} × {formatarReais(i.precoVisita)}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* 5. Resumo */}
        {passo === 4 && escolhido && (
          <section>
            <h2 className="text-2xl font-light">Confira e confirme</h2>

            <dl className="mt-8 divide-y divide-line border-y border-line text-sm">
              <LinhaResumo rotulo="Período" valor={`${formatarPeriodo(inicio, fim)} (${dias} dias)`} />
              <LinhaResumo rotulo="Profissional" valor={`${escolhido.nome} · ${escolhido.bairro}`} />
              <LinhaResumo rotulo="Residência" valor={`${casa.tipo === "casa" ? "Casa" : "Apartamento"} · ${conta.bairro}`} />
              <LinhaResumo rotulo="Acesso" valor={casa.acesso} />
              {casa.animais && <LinhaResumo rotulo="Animais" valor={casa.animais} />}
              {casa.observacoes && <LinhaResumo rotulo="Observações" valor={casa.observacoes} />}
            </dl>

            <h3 className="mt-10 text-lg">Valores</h3>
            <ul className="mt-4 divide-y divide-line border-y border-line text-sm">
              {escolhido.itens.map((i) => {
                const c = cuidados.find((x) => x.slug === i.slug)!;
                return (
                  <li key={i.slug} className="flex justify-between gap-4 py-3">
                    <span>
                      {nomeServico(i.slug)}
                      <span className="block text-xs text-muted">
                        {rotuloFrequencia(c.frequencia)} · {i.visitas} × {formatarReais(i.precoVisita)}
                      </span>
                    </span>
                    <span>{formatarReais(i.visitas * i.precoVisita)}</span>
                  </li>
                );
              })}
              <li className="flex justify-between gap-4 py-4 text-base">
                <span>Total</span>
                <span>{formatarReais(escolhido.total)}</span>
              </li>
            </ul>
            <p className="mt-4 text-xs text-muted">
              Sem taxas adicionais: você paga o total acima. Nesta demonstração não há cobrança.{" "}
              {escolhido.exemplo
                ? "Profissional e valores de exemplo: o pedido fica confirmado na hora."
                : "O pedido fica confirmado quando o profissional aceitar."}
            </p>
          </section>
        )}

        {erro && <p className="mt-6 text-sm text-red-300">{erro}</p>}

        {/* Navegação entre passos */}
        <div className="mt-10 flex items-center justify-between gap-4 border-t border-line pt-6">
          {passo > 0 ? (
            <button type="button" onClick={voltar} className="text-sm text-muted hover:text-white">
              Voltar
            </button>
          ) : (
            <span />
          )}
          {passo < PASSOS.length - 1 ? (
            <button
              type="button"
              onClick={continuar}
              className="h-12 rounded-full bg-white px-8 font-medium text-ink transition-colors hover:bg-neutral-200"
            >
              Continuar
            </button>
          ) : (
            <button
              type="button"
              onClick={confirmar}
              className="h-12 rounded-full bg-white px-8 font-medium text-ink transition-colors hover:bg-neutral-200"
            >
              Confirmar e ir para o pagamento
            </button>
          )}
        </div>
      </div>
    </PainelShell>
  );
}

function CampoData({
  rotulo,
  valor,
  min,
  onChange,
}: {
  rotulo: string;
  valor: string;
  min: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-sm text-white/80">{rotulo}</span>
      <input
        type="date"
        value={valor}
        min={min}
        onChange={(e) => onChange(e.target.value)}
        className="mt-2 h-12 w-full rounded-lg border border-line bg-transparent px-4 text-white outline-none focus:border-white/60"
      />
    </label>
  );
}

function AreaTexto({
  rotulo,
  exemplo,
  valor,
  onChange,
}: {
  rotulo: string;
  exemplo: string;
  valor: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-sm text-white/80">{rotulo}</span>
      <textarea
        rows={3}
        value={valor}
        placeholder={exemplo}
        onChange={(e) => onChange(e.target.value)}
        className="mt-2 w-full rounded-lg border border-line bg-transparent px-4 py-3 text-white outline-none placeholder:text-neutral-600 focus:border-white/60"
      />
    </label>
  );
}

function LinhaResumo({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="grid gap-1 py-3 sm:grid-cols-[140px_1fr]">
      <dt className="text-muted">{rotulo}</dt>
      <dd className="whitespace-pre-line">{valor}</dd>
    </div>
  );
}
