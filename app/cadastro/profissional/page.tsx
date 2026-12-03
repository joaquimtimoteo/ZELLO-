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
import { servicos } from "@/lib/data";
import { IconeProfissional } from "@/components/icones";
import { formatarTelefone } from "@/lib/formatar";
import { criarConta } from "@/lib/sessao";

type Erros = Partial<Record<"nome" | "email" | "telefone" | "bairro" | "servicos" | "senha", string>>;

export default function CadastroProfissional() {
  const router = useRouter();
  const [erros, setErros] = useState<Erros>({});
  const [enviando, setEnviando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "");
    const escolhidos = f.getAll("servicos").map(String);

    const novos: Erros = {
      nome: v("nome").trim().length >= 3 ? undefined : "Informe o seu nome completo.",
      email: validarEmail(v("email")),
      telefone: validarTelefone(v("telefone")),
      bairro: v("bairro").trim().length >= 3 ? undefined : "Informe o bairro onde mora.",
      servicos: escolhidos.length ? undefined : "Escolha pelo menos um serviço.",
      senha: validarSenha(v("senha")),
    };
    setErros(novos);
    if (Object.values(novos).some(Boolean)) return;

    setEnviando(true);
    let resultado: Awaited<ReturnType<typeof criarConta>>;
    try {
      resultado = await criarConta({
        tipo: "profissional",
        nome: v("nome").trim(),
        email: v("email"),
        telefone: v("telefone"),
        bairro: v("bairro").trim(),
        servicos: escolhidos,
        experiencia: v("experiencia").trim(),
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
      titulo="Conta de profissional"
      subtitulo="Ofereça os seus serviços e receba oportunidades em Belo Horizonte."
      voltar="/cadastro"
      icone={<IconeProfissional className="h-7 w-7" />}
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
        <Campo rotulo="Bairro onde mora" name="bairro" erro={erros.bairro} />

        <fieldset>
          <legend className="text-sm text-white/80">Serviços que oferece</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {servicos.map((s) => (
              <label
                key={s.slug}
                className="flex cursor-pointer items-center gap-3 rounded-lg border border-line px-4 py-3 text-sm has-[:checked]:border-white/60"
              >
                <input type="checkbox" name="servicos" value={s.slug} className="accent-champagne" />
                {s.nome}
              </label>
            ))}
          </div>
          {erros.servicos && <span className="mt-1.5 block text-sm text-red-300">{erros.servicos}</span>}
        </fieldset>

        <label className="block">
          <span className="text-sm text-white/80">Experiência (opcional)</span>
          <textarea
            name="experiencia"
            rows={3}
            placeholder="Ex.: 5 anos com jardinagem residencial."
            className="mt-2 w-full rounded-lg border border-line bg-transparent px-4 py-3 text-white outline-none placeholder:text-muted/60 focus:border-white/60"
          />
        </label>

        <Campo
          rotulo="Senha"
          name="senha"
          type="password"
          autoComplete="new-password"
          erro={erros.senha}
        />

        <p className="text-sm text-muted">
          Depois do cadastro, vamos pedir um documento de identificação para verificar o seu
          perfil.
        </p>

        <div className="pt-1">
          <BotaoPrincipal type="submit" disabled={enviando}>
            {enviando ? "Criando conta…" : "Criar conta"}
          </BotaoPrincipal>
        </div>
      </form>
      <p className="mt-8 text-sm text-muted">
        Tem uma casa?{" "}
        <Link href="/cadastro/proprietario" className="text-white underline">
          Criar conta de proprietário
        </Link>
      </p>
    </AuthShell>
  );
}
