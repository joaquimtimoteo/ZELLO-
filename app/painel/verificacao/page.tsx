"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CampoArquivo, validarArquivo } from "@/components/CampoArquivo";
import { BotaoPrincipal, Campo } from "@/components/form";
import { IconeVoltar } from "@/components/icones";
import { PainelShell, useConta } from "@/components/painel";
import { cpfValido, formatarCPF } from "@/lib/cpf";
import { enviarVerificacao } from "@/lib/sessao";

const ARQUIVOS = [
  {
    name: "frente",
    rotulo: "Documento: frente",
    ajuda: "Foto nítida, sem reflexos, com todos os cantos visíveis.",
  },
  { name: "verso", rotulo: "Documento: verso" },
  {
    name: "selfie",
    rotulo: "Selfie segurando o documento",
    ajuda: "O seu rosto e o documento precisam aparecer na mesma foto.",
    capture: "user" as const,
  },
  {
    name: "residencia",
    rotulo: "Comprovante de residência",
    ajuda: "Conta de luz, água ou telefone dos últimos 3 meses.",
  },
  {
    name: "antecedentes",
    rotulo: "Certidão de antecedentes criminais",
    ajuda: "Emitida online e sem custo pela Polícia Federal, no gov.br. Vale 90 dias.",
  },
];

type Erros = Partial<Record<string, string>>;

function maiorDeIdade(data: string) {
  const nasc = new Date(data);
  if (Number.isNaN(nasc.getTime())) return false;
  const hoje = new Date();
  const idade =
    hoje.getFullYear() -
    nasc.getFullYear() -
    (hoje < new Date(hoje.getFullYear(), nasc.getMonth(), nasc.getDate()) ? 1 : 0);
  return idade >= 18;
}

export default function Verificacao() {
  const router = useRouter();
  const [conta] = useConta();
  const [cpf, setCpf] = useState("");
  const [erros, setErros] = useState<Erros>({});
  const [enviando, setEnviando] = useState(false);

  if (!conta) return null;

  if (conta.tipo !== "profissional") {
    return (
      <PainelShell>
        <p className="text-muted">A verificação de identidade é só para contas de profissional.</p>
        <Link href="/painel" className="mt-4 inline-block underline">
          Voltar ao painel
        </Link>
      </PainelShell>
    );
  }

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!conta) return;
    const f = new FormData(e.currentTarget);
    const arquivo = (k: string) => {
      const v = f.get(k);
      return v instanceof File ? v : null;
    };

    const novos: Erros = {
      cpf: cpfValido(cpf) ? undefined : "CPF inválido.",
      nascimento: maiorDeIdade(String(f.get("nascimento") ?? ""))
        ? undefined
        : "É preciso ter 18 anos ou mais.",
      documento: f.get("documento") ? undefined : "Escolha o tipo de documento.",
    };
    for (const a of ARQUIVOS) novos[a.name] = validarArquivo(arquivo(a.name));

    setErros(novos);
    if (Object.values(novos).some(Boolean)) return;

    setEnviando(true);
    const resultado = await enviarVerificacao(
      conta.id,
      f.get("documento") === "cnh" ? "cnh" : "rg",
      cpf.replace(/\D/g, "").slice(-2),
      ARQUIVOS.map((a) => ({ campo: a.rotulo, arquivo: arquivo(a.name)! })),
    );
    setEnviando(false);
    if (resultado.erro) {
      setErros({ envio: resultado.erro });
      return;
    }
    router.push("/painel");
  }

  return (
    <PainelShell>
      <Link
        href="/painel"
        className="inline-flex items-center gap-1 text-sm text-muted transition-colors hover:text-white"
      >
        <IconeVoltar className="h-4 w-4" />
        Voltar ao painel
      </Link>

      <h1 className="mt-10 text-4xl font-light">Verificação de identidade</h1>
      <p className="mt-3 max-w-xl text-muted">
        Os proprietários só veem perfis verificados. A equipe ZELLO analisa os documentos e
        responde por e-mail.
      </p>

      <form onSubmit={enviar} noValidate className="mt-12 max-w-xl space-y-10">
        <fieldset className="space-y-5">
          <legend className="text-lg">Dados pessoais</legend>
          <Campo
            rotulo="CPF"
            name="cpf"
            inputMode="numeric"
            placeholder="000.000.000-00"
            value={cpf}
            onChange={(e) => setCpf(formatarCPF(e.target.value))}
            erro={erros.cpf}
          />
          <Campo rotulo="Data de nascimento" name="nascimento" type="date" erro={erros.nascimento} />
        </fieldset>

        <fieldset>
          <legend className="text-lg">Documento de identidade</legend>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {[
              { v: "rg", r: "RG" },
              { v: "cnh", r: "CNH" },
            ].map((o) => (
              <label
                key={o.v}
                className="flex cursor-pointer items-center gap-3 rounded-lg border border-line px-4 py-3 text-sm has-[:checked]:border-white/60"
              >
                <input type="radio" name="documento" value={o.v} className="accent-champagne" />
                {o.r}
              </label>
            ))}
          </div>
          {erros.documento && <span className="mt-1.5 block text-sm text-red-300">{erros.documento}</span>}
        </fieldset>

        <fieldset className="space-y-6">
          <legend className="text-lg">Arquivos</legend>
          {ARQUIVOS.map((a) => (
            <CampoArquivo
              key={a.name}
              name={a.name}
              rotulo={a.rotulo}
              ajuda={a.ajuda}
              capture={a.capture}
              erro={erros[a.name]}
            />
          ))}
        </fieldset>

        <p className="text-sm text-muted">
          Os arquivos ficam guardados num espaço privado: só você e a equipe ZELLO podem vê-los.
          O CPF completo não é guardado.
        </p>

        {erros.envio && <p className="text-sm text-red-300">{erros.envio}</p>}
        <BotaoPrincipal type="submit" disabled={enviando}>
          {enviando ? "Enviando arquivos…" : "Enviar para análise"}
        </BotaoPrincipal>
      </form>
    </PainelShell>
  );
}
