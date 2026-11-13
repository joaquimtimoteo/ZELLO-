import Image from "next/image";
import Link from "next/link";
import { IconeVoltar } from "@/components/icones";

// Moldura das páginas de conta: formulário à esquerda, foto à direita.
export function AuthShell({
  titulo,
  subtitulo,
  voltar,
  icone,
  children,
}: {
  titulo: string;
  subtitulo?: string;
  voltar?: string;
  icone?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-[100svh] lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Link href="/" className="text-2xl font-light tracking-wide">
          ZELLO<sup className="ml-0.5 text-xs">®</sup>
        </Link>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-12">
          {voltar && (
            <Link
              href={voltar}
              className="mb-10 inline-flex w-fit items-center gap-1 text-sm text-muted transition-colors hover:text-white"
            >
              <IconeVoltar className="h-4 w-4" />
              Voltar
            </Link>
          )}
          {icone && (
            <span className="mb-6 grid h-14 w-14 place-items-center rounded-full border border-line text-white/80">
              {icone}
            </span>
          )}
          <h1 className="text-4xl font-light">{titulo}</h1>
          {subtitulo && <p className="mt-3 text-muted">{subtitulo}</p>}
          <div className="mt-10">{children}</div>
        </div>
        <p className="text-xs text-muted">
          Versão de demonstração: os dados ficam guardados apenas neste navegador.
        </p>
      </div>
      <div className="relative hidden lg:block">
        <Image
          src="/fotos/casa-noite.jpg"
          alt="Casa moderna com luzes acesas à noite"
          fill
          sizes="50vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-black/30" />
      </div>
    </div>
  );
}

export function Campo({
  rotulo,
  erro,
  ...props
}: { rotulo: string; erro?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="text-sm text-white/80">{rotulo}</span>
      <input
        {...props}
        aria-invalid={erro ? true : undefined}
        className={`mt-2 h-12 w-full rounded-lg border bg-transparent px-4 text-white outline-none transition-colors placeholder:text-neutral-600 focus:border-white/60 ${
          erro ? "border-red-400/70" : "border-line"
        }`}
      />
      {erro && <span className="mt-1.5 block text-sm text-red-300">{erro}</span>}
    </label>
  );
}

export function BotaoPrincipal({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className="h-12 w-full rounded-full bg-white font-medium text-ink transition-colors hover:bg-neutral-200 disabled:opacity-60"
    >
      {children}
    </button>
  );
}

// Validações simples partilhadas pelos formulários
export function validarEmail(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? undefined : "Informe um e-mail válido.";
}

export function validarTelefone(v: string) {
  const n = v.replace(/\D/g, "").length;
  return n === 10 || n === 11 ? undefined : "Informe o telefone com DDD (10 ou 11 dígitos).";
}

export function validarSenha(v: string) {
  return v.length >= 8 ? undefined : "A senha precisa de pelo menos 8 caracteres.";
}
