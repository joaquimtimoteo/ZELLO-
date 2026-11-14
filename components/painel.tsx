"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AtalhoCarteira } from "@/components/AtalhoCarteira";
import { contaAtual, sair, type Conta } from "@/lib/sessao";

// Carrega a conta da sessão; sem sessão, manda para o login.
export function useConta() {
  const router = useRouter();
  const [conta, setConta] = useState<Conta | null>(null);

  useEffect(() => {
    let ativo = true;
    contaAtual().then((c) => {
      if (!ativo) return;
      if (!c) router.replace("/entrar");
      else setConta(c);
    });
    return () => {
      ativo = false;
    };
  }, [router]);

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
