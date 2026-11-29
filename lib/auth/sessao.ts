// Quem está a usar a app, lido da sessão no servidor. Usar APENAS no servidor.
// Todas as Server Actions partem daqui: o id do utilizador NUNCA vem do navegador.
import { auth } from "@/lib/auth/server";
import { consulta } from "@/lib/db";

export type Usuario = {
  id: string;
  tipo: "proprietario" | "profissional" | "admin";
  nome: string;
  email: string;
};

export async function usuarioAtual(): Promise<Usuario | null> {
  const { data } = await auth.getSession();
  const user = data?.user as { id?: string; email?: string } | undefined;
  if (!user?.id) return null;
  const [perfil] = await consulta<{ tipo: Usuario["tipo"]; nome: string }>(
    "select tipo, nome from public.profiles where id = $1",
    [user.id],
  );
  if (!perfil) return null;
  return { id: user.id, tipo: perfil.tipo, nome: perfil.nome, email: user.email ?? "" };
}

export async function exigirUsuario(): Promise<Usuario> {
  const u = await usuarioAtual();
  if (!u) throw new Error("Sem sessão");
  return u;
}
