// Acesso ao Postgres do Neon. Usar APENAS no servidor (Server Actions, rotas, Server Components).
import { neon } from "@neondatabase/serverless";

let cliente: ReturnType<typeof neon> | null = null;

export async function consulta<T = Record<string, unknown>>(texto: string, params: unknown[] = []): Promise<T[]> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL não definida");
  cliente ??= neon(url);
  return (await cliente.query(texto, params)) as unknown as T[];
}

export const mensagemDeErro = (e: unknown) => (e instanceof Error ? e.message : "");
