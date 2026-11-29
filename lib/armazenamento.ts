// Neon Object Storage (compatível com S3). Usar APENAS no servidor.
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

export type Bucket = "documentos" | "visitas" | "avatares";

let s3: S3Client | null = null;
function cliente() {
  s3 ??= new S3Client({
    region: process.env.AWS_REGION,
    endpoint: process.env.AWS_ENDPOINT_URL_S3,
    forcePathStyle: true, // o Neon só aceita endereçamento por caminho
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return s3;
}

export async function enviarObjeto(bucket: Bucket, chave: string, corpo: Uint8Array, tipo: string) {
  await cliente().send(new PutObjectCommand({ Bucket: bucket, Key: chave, Body: corpo, ContentType: tipo }));
}

// Link temporário para LER um objeto privado
export const urlLeitura = (bucket: Bucket, chave: string, segundos = 3600) =>
  getSignedUrl(cliente(), new GetObjectCommand({ Bucket: bucket, Key: chave }), { expiresIn: segundos });

// Link temporário para o navegador ENVIAR um ficheiro direto ao bucket
export const urlEnvio = (bucket: Bucket, chave: string, tipo: string, segundos = 300) =>
  getSignedUrl(cliente(), new PutObjectCommand({ Bucket: bucket, Key: chave, ContentType: tipo }), {
    expiresIn: segundos,
  });

// Endereço público de um objeto num bucket "public_read" (ex.: avatares)
export const urlPublica = (bucket: Bucket, chave: string) =>
  `${process.env.AWS_ENDPOINT_URL_S3}/${bucket}/${chave}`;
