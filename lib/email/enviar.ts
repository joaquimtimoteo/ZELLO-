import { Resend } from "resend";

let client: Resend | null = null;

function getClient() {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new Error("RESEND_API_KEY não definida no .env.local");
  return (client ??= new Resend(key));
}

type Envio = { para: string; assunto: string; html: string; texto: string };

// Nunca lança erro: um e-mail que falha não pode impedir um cadastro.
export async function enviarEmail({ para, assunto, html, texto }: Envio) {
  try {
    const { data, error } = await getClient().emails.send({
      from: process.env.EMAIL_FROM ?? "ZELLO <contato@zellositter.com.br>",
      to: para,
      subject: assunto,
      html,
      text: texto,
    });
    if (error) {
      console.error("[email] falha:", error.name, error.message);
      return { ok: false as const };
    }
    return { ok: true as const, id: data?.id };
  } catch (e) {
    console.error("[email] erro inesperado:", e);
    return { ok: false as const };
  }
}
