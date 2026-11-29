// Next.js 16: este ficheiro substitui o antigo middleware.ts
// Protege só as áreas privadas; quem não tem sessão vai para /entrar.
import { auth } from "@/lib/auth/server";

export default auth.middleware({ loginUrl: "/entrar" });

export const config = {
  matcher: ["/painel/:path*", "/admin/:path*"],
};
