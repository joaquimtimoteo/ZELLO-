import { enviarEmail } from "./enviar";
import {
  boasVindas,
  documentoAprovado,
  documentoRecebido,
  documentoReprovado,
  type Perfil,
} from "./templates";

const montar = (para: string, t: { assunto: string; html: string; texto: string }) =>
  enviarEmail({ para, ...t });

export const enviarBoasVindas = (para: string, nome: string, perfil: Perfil) =>
  montar(para, boasVindas({ nome, perfil }));

export const enviarDocumentoRecebido = (para: string, nome: string, documento: string) =>
  montar(para, documentoRecebido({ nome, documento }));

export const enviarDocumentoAprovado = (para: string, nome: string) =>
  montar(para, documentoAprovado({ nome }));

export const enviarDocumentoReprovado = (para: string, nome: string, motivo: string) =>
  montar(para, documentoReprovado({ nome, motivo }));
