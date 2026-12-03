"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthShell, BotaoPrincipal, Campo } from "@/components/form";
import { entrar } from "@/lib/sessao";

export default function Entrar() {
  const router = useRouter();
  const [erro, setErro] = useState<string>();
  const [aEnviar, setAEnviar] = useState(false);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setAEnviar(true);
    setErro(undefined);
    let resultado: Awaited<ReturnType<typeof entrar>>;
    try {
      resultado = await entrar(String(f.get("email") ?? ""), String(f.get("senha") ?? ""));
    } catch (falha) {
      // O servidor caiu ou a rede falhou: o botão não pode ficar preso
      console.error("[entrar]", falha);
      setErro("Não foi possível conectar ao servidor. Tente de novo em instantes.");
      return;
    } finally {
      setAEnviar(false);
    }
    if (resultado.erro) {
      setErro(resultado.erro);
      return;
    }
    router.push("/painel");
    router.refresh();
  }

  return (
    <AuthShell titulo="Entrar" subtitulo="Acesse a sua conta ZELLO." voltar="/">
      <form onSubmit={enviar} noValidate className="space-y-5">
        <Campo rotulo="E-mail" name="email" type="email" autoComplete="email" />
        <Campo rotulo="Senha" name="senha" type="password" autoComplete="current-password" erro={erro} />
        <div className="pt-3">
          <BotaoPrincipal type="submit" disabled={aEnviar}>
            {aEnviar ? "Entrando…" : "Entrar"}
          </BotaoPrincipal>
        </div>
      </form>
      <p className="mt-8 text-sm text-muted">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className="text-white underline">
          Criar conta
        </Link>
      </p>
    </AuthShell>
  );
}
