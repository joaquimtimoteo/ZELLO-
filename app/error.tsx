"use client";

// Mostrado quando uma página falha a carregar (servidor em baixo, rede, base de dados a acordar).
import Link from "next/link";
import { useEffect } from "react";

export default function Erro({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[100svh] max-w-xl flex-col justify-center px-6">
      <h1 className="text-4xl font-light">Não foi possível carregar a página</h1>
      <p className="mt-3 text-muted">
        A ligação ao servidor falhou. Os seus dados estão seguros. Tente de novo em alguns segundos.
      </p>
      <div className="mt-8 flex items-center gap-6">
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex h-11 items-center rounded-full bg-champagne px-6 text-sm font-medium text-ink"
        >
          Tentar de novo
        </button>
        <Link href="/" className="text-sm underline">
          Ir para o início
        </Link>
      </div>
    </main>
  );
}
