"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BotaoPrincipal } from "@/components/form";
import { ICONES_SERVICOS, IconeVoltar } from "@/components/icones";
import { PainelShell, useConta } from "@/components/painel";
import { catalogo } from "@/lib/catalogo";
import { salvarPrecos } from "@/lib/sessao";

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export default function PrecosEDisponibilidade() {
  const router = useRouter();
  const [conta] = useConta();
  const [precos, setPrecos] = useState<Record<string, string>>({});
  const [dias, setDias] = useState<number[]>([1, 2, 3, 4, 5]);
  const [erro, setErro] = useState<string>();

  // Preenche com o que o profissional já guardou
  useEffect(() => {
    if (!conta) return;
    setPrecos(
      Object.fromEntries((conta.servicos ?? []).map((s) => [s, conta.precos?.[s]?.toString() ?? ""])),
    );
    if (conta.disponibilidade) setDias(conta.disponibilidade);
  }, [conta]);

  if (!conta) return null;

  if (conta.tipo !== "profissional") {
    return (
      <PainelShell>
        <p className="text-muted">Esta página é só para contas de profissional.</p>
        <Link href="/painel" className="mt-4 inline-block underline">
          Voltar ao painel
        </Link>
      </PainelShell>
    );
  }

  const meusServicos = catalogo.filter((s) => conta.servicos?.includes(s.slug));

  function alternarDia(d: number) {
    setDias((atual) => (atual.includes(d) ? atual.filter((x) => x !== d) : [...atual, d].sort()));
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!conta) return;
    const valores: Record<string, number> = {};
    for (const s of meusServicos) {
      const n = Number(String(precos[s.slug] ?? "").replace(",", "."));
      if (!n || n < 10 || n > 2000) {
        setErro(`Informe um valor entre R$ 10 e R$ 2.000 para "${s.nome}".`);
        return;
      }
      valores[s.slug] = Math.round(n * 100) / 100;
    }
    if (dias.length === 0) {
      setErro("Escolha pelo menos um dia da semana.");
      return;
    }
    const resultado = await salvarPrecos(conta.id, valores, dias);
    if (resultado.erro) {
      setErro(resultado.erro);
      return;
    }
    router.push("/painel");
  }

  return (
    <PainelShell>
      <Link
        href="/painel"
        className="inline-flex items-center gap-1 text-sm text-muted transition-colors hover:text-white"
      >
        <IconeVoltar className="h-4 w-4" />
        Voltar ao painel
      </Link>

      <h1 className="mt-10 text-4xl font-light">Preços e disponibilidade</h1>
      <p className="mt-3 max-w-xl text-muted">
        Os proprietários veem estes valores antes de contratar. O total é calculado pelo número de
        visitas do pedido.
      </p>

      <form onSubmit={salvar} noValidate className="mt-12 max-w-xl space-y-12">
        <fieldset>
          <legend className="text-lg">Valor por visita</legend>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {meusServicos.map((s) => {
              const Icone = ICONES_SERVICOS[s.slug];
              return (
                <li key={s.slug} className="flex items-center gap-4 py-4">
                  <Icone className="h-5 w-5 shrink-0 text-white/80" />
                  <label htmlFor={`preco-${s.slug}`} className="flex-1 text-sm">
                    {s.nome}
                  </label>
                  <div className="flex items-center rounded-lg border border-line focus-within:border-white/60">
                    <span className="pl-3 text-sm text-muted">R$</span>
                    <input
                      id={`preco-${s.slug}`}
                      inputMode="decimal"
                      value={precos[s.slug] ?? ""}
                      onChange={(e) => setPrecos({ ...precos, [s.slug]: e.target.value })}
                      placeholder="0,00"
                      className="h-11 w-24 bg-transparent px-2 text-right outline-none"
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </fieldset>

        <fieldset>
          <legend className="text-lg">Dias em que pode trabalhar</legend>
          <div className="mt-4 grid grid-cols-7 gap-2">
            {DIAS.map((nome, d) => (
              <button
                key={nome}
                type="button"
                onClick={() => alternarDia(d)}
                aria-pressed={dias.includes(d)}
                className={`h-11 rounded-lg border text-sm transition-colors ${
                  dias.includes(d) ? "border-white bg-white text-ink" : "border-line text-white/80 hover:border-white/40"
                }`}
              >
                {nome}
              </button>
            ))}
          </div>
        </fieldset>

        {erro && <p className="text-sm text-red-300">{erro}</p>}
        <BotaoPrincipal type="submit">Salvar</BotaoPrincipal>
      </form>
    </PainelShell>
  );
}
