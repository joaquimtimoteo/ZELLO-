import { Resend } from "resend";

const para = process.argv[2];
if (!para) {
  console.error("Uso: node --env-file=.env.local scripts/testar-email.mjs seu@email.com");
  process.exit(1);
}

const resend = new Resend(process.env.RESEND_API_KEY);
const { data, error } = await resend.emails.send({
  from: process.env.EMAIL_FROM,
  to: para,
  subject: "Teste de envio ZELLO",
  html: "<p>Se você está lendo isto, o envio da ZELLO funciona.</p>",
});

if (error) {
  console.error("Falhou:", error);
  process.exit(1);
}
console.log("Enviado. id:", data.id);
