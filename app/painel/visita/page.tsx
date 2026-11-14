"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BotaoPrincipal } from "@/components/form";
import { IconeVoltar } from "@/components/icones";
import { PainelShell, useConta } from "@/components/painel";
import { catalogo } from "@/lib/catalogo";
import { reduzirFoto } from "@/lib/imagem";
import { adicionarVisita, buscarPedido, formatarPeriodo, hojeISO, type Pedido } from "@/lib/pedidos";

const nomeServico = (slug: string) => catalogo.find((s) => s.slug === slug)?.nome ?? slug;

export default function RegistrarVisita() {
  const router = useRouter();
  const [conta] = useConta();
  const [pedido, setPedido] = useState<Pedido | null>();
  const [feitos, setFeitos] = useState<string[]>([]);
  const [data, setData] = useState("");
  const [nota, setNota] = useState("");
  const [foto, setFoto] = useState<string>();
  const [erro, setErro] = useState<string>();
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("pedido") ?? "";
    const p = buscarPedido(id) ?? null;
    setPedido(p);
    if (p) {
      setFeitos(p.cuidados.map((c) => c.slug));
      // Hoje, se estiver dentro do período; senão, o primeiro dia da ausência
      const hoje = hojeISO();
      setData(hoje >= p.inicio && hoje <= p.fim ? hoje : p.inicio);
    }
  }, []);

  if (!conta || pedido === undefined) return null;

  if (!pedido || pedido.profissionalId !== conta.email || pedido.estado !== "confirmado") {
    return (
      <PainelShell>
        <p className="text-muted">Este trabalho não foi encontrado na sua conta.</p>
        <Link href="/painel" className="mt-4 inline-block underline">
          Voltar ao painel
        </Link>
      </PainelShell>
    );
  }

  async function escolherFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;
    if (!["image/jpeg", "image/png"].includes(arquivo.type)) {
      setErro("Use uma foto em JPG ou PNG.");
      return;
    }
    try {
      setFoto(await reduzirFoto(arquivo));
      setErro(undefined);
    } catch {
      setErro("Não foi possível ler a foto.");
    }
  }

  function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (!pedido) return;
    if (data < pedido.inicio || data > pedido.fim) {
      setErro(`A data precisa estar dentro do período (${formatarPeriodo(pedido.inicio, pedido.fim)}).`);
      return;
    }
    if (feitos.length === 0) return setErro("Marque o que foi feito nesta visita.");
    if (nota.trim().length < 5) return setErro("Escreva uma nota curta para o proprietário.");

    setSalvando(true);
    const ok = adicionarVisita(pedido.id, { data, cuidados: feitos, nota: nota.trim(), foto });
    setSalvando(false);
    if (!ok) {
      setErro("O navegador ficou sem espaço para guardar a foto. Tente sem foto ou com uma menor.");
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

      <h1 className="mt-10 text-4xl font-light">Registrar visita</h1>
      <p className="mt-3 text-muted">
        {pedido.proprietarioNome ?? "Proprietário"} · {formatarPeriodo(pedido.inicio, pedido.fim)}
      </p>

      <form onSubmit={salvar} noValidate className="mt-12 max-w-xl space-y-10">
        <label className="block">
          <span className="text-sm text-white/80">Data da visita</span>
          <input
            type="date"
            value={data}
            min={pedido.inicio}
            max={pedido.fim}
            onChange={(e) => setData(e.target.value)}
            className="mt-2 h-12 w-full rounded-lg border border-line bg-transparent px-4 outline-none focus:border-white/60"
          />
        </label>

        <fieldset>
          <legend className="text-sm text-white/80">O que foi feito</legend>
          <div className="mt-2 space-y-2">
            {pedido.cuidados.map((c) => (
              <label
                key={c.slug}
                className="flex cursor-pointer items-center gap-3 rounded-lg border border-line px-4 py-3 text-sm has-[:checked]:border-white/60"
              >
                <input
                  type="checkbox"
                  checked={feitos.includes(c.slug)}
                  onChange={() =>
                    setFeitos((f) => (f.includes(c.slug) ? f.filter((x) => x !== c.slug) : [...f, c.slug]))
                  }
                  className="accent-white"
                />
                {nomeServico(c.slug)}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="block">
          <span className="text-sm text-white/80">Nota para o proprietário</span>
          <textarea
            rows={3}
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            placeholder="Ex.: plantas regadas, correspondência recolhida e casa fechada."
            className="mt-2 w-full rounded-lg border border-line bg-transparent px-4 py-3 outline-none placeholder:text-neutral-600 focus:border-white/60"
          />
        </label>

        <div>
          <p className="text-sm text-white/80">Foto (opcional)</p>
          <label className="mt-2 flex cursor-pointer items-center gap-4 rounded-lg border border-dashed border-white/20 p-4 transition-colors hover:border-white/50">
            <span className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-md bg-white/5 text-xs text-muted">
              {foto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={foto} alt="" className="h-full w-full object-cover" />
              ) : (
                "+"
              )}
            </span>
            <span className="text-sm text-muted">
              {foto ? "Clique para trocar a foto" : "Escolher foto ou tirar com a câmera"}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png"
              capture="environment"
              onChange={escolherFoto}
              className="sr-only"
            />
          </label>
        </div>

        {erro && <p className="text-sm text-red-300">{erro}</p>}
        <BotaoPrincipal type="submit" disabled={salvando}>
          Enviar ao proprietário
        </BotaoPrincipal>
      </form>
    </PainelShell>
  );
}
