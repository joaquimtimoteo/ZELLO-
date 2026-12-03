"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AuthShell,
  BotaoPrincipal,
  Campo,
  validarEmail,
  validarSenha,
  validarTelefone,
} from "@/components/form";
import { IconeProprietario } from "@/components/icones";
import { formatarTelefone } from "@/lib/formatar";
import { criarConta } from "@/lib/sessao";

type Erros = Partial<Record<"nome" | "email" | "telefone" | "bairro" | "senha", string>>;

export default function CadastroProprietario() {
  const router = useRouter();
  const [erros, setErros] = useState<Erros>({});
  const [enviando, setEnviando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "");

    const novos: Erros = {
      nome: v("nome").trim().length >= 3 ? undefined : "Informe o seu nome completo.",
      email: validarEmail(v("email")),
      telefone: validarTelefone(v("telefone")),
      bairro: v("bairro").trim().length >= 3 ? undefined : "Informe o bairro da residência.",
      senha: validarSenha(v("senha")),
    };
    setErros(novos);
    if (Object.values(novos).some(Boolean)) return;

    setEnviando(true);
    let resultado: Awaited<ReturnType<typeof criarConta>>;
    try {
      resultado = await criarConta({
        tipo: "proprietario",
        nome: v("nome").trim(),
        email: v("email"),
        telefone: v("telefone"),
        bairro: v("bairro").trim(),
        senha: v("senha"),
      });
    } catch (falha) {
      // O servidor caiu ou a rede falhou: o botão não pode ficar preso
      console.error("[cadastro]", falha);
      setErros({ senha: "Não foi possível conectar ao servidor. Tente de novo em instantes." });
      return;
    } finally {
      setEnviando(false);
    }
    if (resultado.erro) {
      setErros(resultado.erro.includes("e-mail") ? { email: resultado.erro } : { senha: resultado.erro });
      return;
    }
    if (resultado.confirmarEmail) {
      setConfirmar(true);
      return;
    }
    router.push("/painel");
    router.refresh();
  }

  return (
    <AuthShell
      titulo="Conta de proprietário"
      subtitulo="Para contratar cuidados para a sua casa."
      voltar="/cadastro"
      icone={<IconeProprietario className="h-7 w-7" />}
    >
      {confirmar && (
        <p className="mb-8 rounded-lg border border-white/40 p-4 text-sm text-white/80">
          Conta criada. Enviamos um e-mail de confirmação: abra o link para poder entrar.
        </p>
      )}
      <form onSubmit={enviar} noValidate className="space-y-5">
        <Campo rotulo="Nome completo" name="nome" autoComplete="name" erro={erros.nome} />
        <Campo rotulo="E-mail" name="email" type="email" autoComplete="email" erro={erros.email} />
        <Campo
          rotulo="Telefone"
          name="telefone"
          type="tel"
          autoComplete="tel"
          placeholder="(31) 99999-9999"
          maxLength={15}
          onInput={(e) => {
            e.currentTarget.value = formatarTelefone(e.currentTarget.value);
          }}
          erro={erros.telefone}
        />
        <Campo rotulo="Bairro da residência (Belo Horizonte)" name="bairro" erro={erros.bairro} />
        <Campo
          rotulo="Senha"
          name="senha"
          type="password"
          autoComplete="new-password"
          erro={erros.senha}
        />
        <div className="pt-3">
          <BotaoPrincipal type="submit" disabled={enviando}>
            {enviando ? "Criando conta…" : "Criar conta"}
          </BotaoPrincipal>
        </div>
      </form>
      <p className="mt-8 text-sm text-muted">
        Vai trabalhar com a ZELLO?{" "}
        <Link href="/cadastro/profissional" className="text-white underline">
          Criar conta de profissional
        </Link>
      </p>
    </AuthShell>
  );
}
