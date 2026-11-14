// Next.js 16: este ficheiro substitui o antigo middleware.ts
import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  // Corre em todas as páginas, exceto arquivos estáticos e imagens
  matcher: ["/((?!_next/static|_next/image|favicon.ico|fotos/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
