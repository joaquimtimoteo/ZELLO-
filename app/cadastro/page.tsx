import Link from "next/link";
import { AuthShell } from "@/components/form";
import { IconeProprietario, IconeProfissional, IconeSeta } from "@/components/icones";

const opcoes = [
  {
    href: "/cadastro/proprietario",
    Icone: IconeProprietario,
    titulo: "Tenho uma casa",
    texto: "Quero contratar cuidados para a minha residência enquanto estou fora.",
  },
  {
    href: "/cadastro/profissional",
    Icone: IconeProfissional,
    titulo: "Quero trabalhar",
    texto: "Quero oferecer os meus serviços e receber oportunidades de trabalho.",
  },
];

export default function EscolherTipo() {
  return (
    <AuthShell titulo="Criar conta" subtitulo="Como você vai usar a ZELLO?" voltar="/">
      <div className="space-y-3">
        {opcoes.map(({ href, Icone, titulo, texto }) => (
          <Link
            key={href}
            href={href}
            className="group flex items-center gap-5 rounded-xl border border-line p-5 transition-colors hover:border-white/40"
          >
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-line text-white/80 transition-colors group-hover:border-white/40 group-hover:text-white">
              <Icone className="h-7 w-7" />
            </span>
            <span className="flex-1">
              <span className="block text-lg">{titulo}</span>
              <span className="mt-1 block text-sm text-muted">{texto}</span>
            </span>
            <IconeSeta className="h-5 w-5 shrink-0 text-muted transition-colors group-hover:text-white" />
          </Link>
        ))}
      </div>
      <p className="mt-8 text-sm text-muted">
        Já tem conta?{" "}
        <Link href="/entrar" className="text-white underline">
          Entrar
        </Link>
      </p>
    </AuthShell>
  );
}
