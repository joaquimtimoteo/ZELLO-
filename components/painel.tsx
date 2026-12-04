"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AtalhoCarteira } from "@/components/AtalhoCarteira";
import { contaAtual, sair, type Conta } from "@/lib/sessao";

// Carrega a conta da sessão; sem sessão, manda para o login.
// Se o servidor falhar (rede, base de dados a acordar), tenta mais 2 vezes; depois mostra a
// página de erro (app/error.tsx) em vez de deixar a página em branco para sempre.
export function useConta() {
  const router = useRouter();
  const [conta, setConta] = useState<Conta | null>(null);
  const [falha, setFalha] = useState<unknown>(null);

  useEffect(() => {
    let ativo = true;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const carregar = (tentativa: number) => {
      contaAtual().then(
        (c) => {
          if (!ativo) return;
          if (!c) router.replace("/entrar");
          else setConta(c);
        },
        (erro) => {
          if (!ativo) return;
          console.error("[conta] falha ao carregar:", erro);
          if (tentativa >= 2) return setFalha(erro ?? new Error("Falha ao carregar a conta"));
          espera = setTimeout(() => carregar(tentativa + 1), 1000 * (tentativa + 1));
        },
      );
    };
    carregar(0);
    return () => {
      ativo = false;
      clearTimeout(espera);
    };
  }, [router]);

  if (falha) throw falha;
  return [conta, setConta] as const;
}

export function PainelShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  async function terminarSessao() {
    await sair();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="min-h-[100svh]">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <Link href="/painel" className="text-2xl font-light tracking-wide">
            ZELLO<sup className="ml-0.5 text-xs">®</sup>
          </Link>
          <nav className="flex items-center gap-6 text-sm">
            <AtalhoCarteira />
            <button
              type="button"
              onClick={terminarSessao}
              className="text-muted transition-colors hover:text-white"
            >
              Sair
            </button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-16">{children}</main>
    </div>
  );
}
