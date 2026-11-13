"use client";

import { useEffect, useState } from "react";

export const TAMANHO_MAXIMO = 10 * 1024 * 1024; // 10 MB
const TIPOS = ["image/jpeg", "image/png", "image/heic", "application/pdf"];

export function validarArquivo(f: File | null): string | undefined {
  if (!f || f.size === 0) return "Envie este documento.";
  if (!TIPOS.includes(f.type)) return "Use uma foto (JPG, PNG, HEIC) ou um PDF.";
  if (f.size > TAMANHO_MAXIMO) return "O arquivo tem mais de 10 MB.";
  return undefined;
}

export function formatarTamanho(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

// Campo de envio com pré-visualização da foto escolhida.
export function CampoArquivo({
  name,
  rotulo,
  ajuda,
  erro,
  capture,
}: {
  name: string;
  rotulo: string;
  ajuda?: string;
  erro?: string;
  capture?: "user" | "environment";
}) {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [previa, setPrevia] = useState<string>();

  useEffect(() => {
    if (!arquivo || !arquivo.type.startsWith("image/")) {
      setPrevia(undefined);
      return;
    }
    const url = URL.createObjectURL(arquivo);
    setPrevia(url);
    return () => URL.revokeObjectURL(url);
  }, [arquivo]);

  return (
    <div>
      <p className="text-sm text-white/80">{rotulo}</p>
      {ajuda && <p className="mt-1 text-xs text-muted">{ajuda}</p>}
      <label
        className={`mt-2 flex cursor-pointer items-center gap-4 rounded-lg border border-dashed p-4 transition-colors hover:border-white/50 ${
          erro ? "border-red-400/70" : "border-white/20"
        }`}
      >
        <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-md bg-white/5 text-xs text-muted">
          {previa ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previa} alt="" className="h-full w-full object-cover" />
          ) : arquivo ? (
            "PDF"
          ) : (
            "+"
          )}
        </span>
        <span className="min-w-0 flex-1 text-sm">
          {arquivo ? (
            <>
              <span className="block truncate">{arquivo.name}</span>
              <span className="text-xs text-muted">{formatarTamanho(arquivo.size)} · clique para trocar</span>
            </>
          ) : (
            <span className="text-muted">Escolher arquivo ou tirar foto</span>
          )}
        </span>
        <input
          type="file"
          name={name}
          accept="image/jpeg,image/png,image/heic,application/pdf"
          capture={capture}
          onChange={(e) => setArquivo(e.target.files?.[0] ?? null)}
          className="sr-only"
        />
      </label>
      {erro && <span className="mt-1.5 block text-sm text-red-300">{erro}</span>}
    </div>
  );
}
