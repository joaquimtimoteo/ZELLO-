// Recebe os documentos do profissional, guarda-os no bucket privado "documentos",
// manda a verificação para análise e envia o e-mail "documento recebido".
import { NextResponse } from "next/server";
import { usuarioAtual } from "@/lib/auth/sessao";
import { consulta, mensagemDeErro } from "@/lib/db";
import { enviarObjeto } from "@/lib/armazenamento";
import { enviarDocumentoRecebido } from "@/lib/email";

const TIPOS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};
const MAX_BYTES = 4 * 1024 * 1024;

const erro = (mensagem: string, status = 400) => NextResponse.json({ erro: mensagem }, { status });

export async function POST(req: Request) {
  const u = await usuarioAtual();
  if (!u || u.tipo !== "profissional") return erro("Sem permissão.", 403);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return erro("Não foi possível ler o envio.");
  }

  const documento = String(form.get("documento") ?? "");
  const cpfFinal = String(form.get("cpfFinal") ?? "");
  if (!["rg", "cnh"].includes(documento) || !/^\d{2}$/.test(cpfFinal)) return erro("Dados inválidos.");

  const enviados: { campo: string; nome: string; tamanho: number; caminho: string }[] = [];
  try {
    for (const [chave, valor] of form.entries()) {
      if (!chave.startsWith("arquivo:") || typeof valor === "string") continue;
      if (enviados.length >= 6) return erro("Arquivos demais.");
      const extensao = TIPOS[valor.type];
      if (!extensao) return erro("Use fotos JPG, PNG, WEBP ou PDF.");
      if (valor.size > MAX_BYTES) return erro("Cada arquivo pode ter até 4 MB.");
      const campo = chave.slice("arquivo:".length).slice(0, 80);
      const caminho = `${u.id}/${Date.now()}-${campo.replace(/\W+/g, "-").toLowerCase()}.${extensao}`;
      await enviarObjeto("documentos", caminho, new Uint8Array(await valor.arrayBuffer()), valor.type);
      enviados.push({ campo, nome: valor.name.slice(0, 200), tamanho: valor.size, caminho });
    }
  } catch (e) {
    console.error("[documentos] upload:", mensagemDeErro(e));
    return erro("Não foi possível enviar os arquivos. Tente de novo.", 500);
  }
  if (!enviados.length) return erro("Anexe os arquivos.");

  try {
    await consulta("select public.enviar_verificacao($1, $2, $3, $4::jsonb)", [
      u.id,
      documento,
      cpfFinal,
      JSON.stringify(enviados),
    ]);
  } catch {
    return erro("Não foi possível enviar para análise. Tente de novo.", 500);
  }

  await enviarDocumentoRecebido(
    u.email,
    u.nome,
    documento === "rg" ? "Documento de identidade (RG)" : "Carteira de habilitação (CNH)",
  );
  return NextResponse.json({});
}
