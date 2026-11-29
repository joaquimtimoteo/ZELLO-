// Modelos de e-mail da ZELLO. Estilos inline, porque clientes de e-mail ignoram CSS externo.

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export const baseUrl = () => process.env.APP_URL ?? "http://localhost:3000";

type Layout = {
  previa: string;
  titulo: string;
  paragrafos: string[];
  botao?: { texto: string; url: string };
};

function layout({ previa, titulo, paragrafos, botao }: Layout) {
  const corpo = paragrafos
    .map((p) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#d4d4d4;">${p}</p>`)
    .join("");

  const cta = botao
    ? `<a href="${esc(botao.url)}" style="display:inline-block;margin-top:8px;padding:12px 24px;border-radius:999px;background:#ffffff;color:#0a0a0a;font-size:15px;font-weight:600;text-decoration:none;">${esc(botao.texto)}</a>`
    : "";

  return `<!doctype html>
<html lang="pt-BR">
<body style="margin:0;padding:0;background:#0a0a0a;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(previa)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0a;">
    <tr><td align="center" style="padding:40px 16px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;font-family:Helvetica,Arial,sans-serif;">
        <tr><td style="padding-bottom:32px;font-size:24px;font-weight:300;letter-spacing:1px;color:#ffffff;">ZELLO</td></tr>
        <tr><td style="background:#141414;border:1px solid #2a2a2a;border-radius:20px;padding:32px;">
          <h1 style="margin:0 0 20px;font-size:26px;font-weight:300;line-height:1.3;color:#ffffff;">${titulo}</h1>
          ${corpo}
          ${cta}
        </td></tr>
        <tr><td style="padding-top:24px;font-size:13px;line-height:1.5;color:#8a8a8a;">
          ZELLO · Sua casa nunca fica sem cuidado.<br>
          Você recebeu este e-mail porque tem uma conta na ZELLO.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export type Perfil = "proprietario" | "profissional";

export function boasVindas({ nome, perfil }: { nome: string; perfil: Perfil }) {
  const n = esc(nome);
  const dono = perfil === "proprietario";
  const paragrafos = dono
    ? [
        `Olá, ${n}. Sua conta na ZELLO está criada.`,
        "Agora você pode informar o período da sua ausência, escolher os cuidados de que a casa precisa e contratar um profissional verificado.",
      ]
    : [
        `Olá, ${n}. Seu cadastro na ZELLO foi iniciado.`,
        "O próximo passo é enviar seus documentos. Depois da análise, você passa a receber oportunidades de trabalho.",
      ];
  return {
    assunto: "Bem-vindo à ZELLO",
    html: layout({
      previa: dono ? "Sua conta está criada." : "Envie seus documentos para começar.",
      titulo: dono ? "Sua conta está pronta." : "Falta pouco para começar.",
      paragrafos,
      botao: {
        texto: dono ? "Acessar minha conta" : "Enviar documentos",
        url: `${baseUrl()}/entrar`,
      },
    }),
    texto: `${paragrafos.join("\n\n")}\n\n${baseUrl()}/entrar`,
  };
}

export function documentoRecebido({ nome, documento }: { nome: string; documento: string }) {
  const paragrafos = [
    `Olá, ${esc(nome)}. Recebemos o documento "${esc(documento)}".`,
    "Nossa equipe vai analisá-lo. Você receberá um novo e-mail assim que houver uma decisão.",
  ];
  return {
    assunto: "Recebemos o seu documento",
    html: layout({ previa: "Seu documento está em análise.", titulo: "Documento recebido.", paragrafos }),
    texto: paragrafos.join("\n\n"),
  };
}

export function documentoAprovado({ nome }: { nome: string }) {
  const paragrafos = [
    `Olá, ${esc(nome)}. Seus documentos foram aprovados e o seu perfil agora aparece como verificado.`,
    "Informe sua disponibilidade para começar a receber oportunidades.",
  ];
  return {
    assunto: "Seu perfil foi verificado",
    html: layout({
      previa: "Você já pode receber oportunidades.",
      titulo: "Perfil verificado.",
      paragrafos,
      botao: { texto: "Informar disponibilidade", url: `${baseUrl()}/entrar` },
    }),
    texto: `${paragrafos.join("\n\n")}\n\n${baseUrl()}/entrar`,
  };
}

export function documentoReprovado({ nome, motivo }: { nome: string; motivo: string }) {
  const paragrafos = [
    `Olá, ${esc(nome)}. Não conseguimos aprovar o seu documento.`,
    `Motivo: ${esc(motivo)}`,
    "Você pode enviar um novo arquivo e nós analisamos de novo.",
  ];
  return {
    assunto: "Precisamos de um novo documento",
    html: layout({
      previa: "Há um ajuste a fazer no seu envio.",
      titulo: "Precisamos de um novo envio.",
      paragrafos,
      botao: { texto: "Enviar novamente", url: `${baseUrl()}/entrar` },
    }),
    texto: `${paragrafos.join("\n\n")}\n\n${baseUrl()}/entrar`,
  };
}
