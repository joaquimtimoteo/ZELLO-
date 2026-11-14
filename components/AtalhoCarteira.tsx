"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { meuSaldo } from "@/lib/carteira";
import { formatarReais } from "@/lib/pedidos";

// Atalho para a carteira, com o saldo disponível à vista
export function AtalhoCarteira({ destaque = false }: { destaque?: boolean }) {
  const [saldo, setSaldo] = useState<number | null>(null);

  useEffect(() => {
    meuSaldo()
      .then((s) => setSaldo(s.disponivel))
      .catch(() => setSaldo(null));
  }, []);

  return (
    <Link
      href="/painel/carteira"
      aria-label={saldo === null ? "Carteira" : `Carteira, saldo disponível ${formatarReais(saldo)}`}
      className={`inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm transition-colors ${
        destaque
          ? "bg-white font-medium text-ink hover:bg-neutral-200"
          : "border border-line text-white/80 hover:border-white/40 hover:text-white"
      }`}
    >
      <span>Carteira</span>
      {saldo !== null && <span className="tabular-nums opacity-70">{formatarReais(saldo)}</span>}
    </Link>
  );
}
