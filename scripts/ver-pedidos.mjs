import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DATABASE_URL);
console.table(await sql`select estado, total, inicio::text, fim::text from public.pedidos`);
console.table(await sql`select metodo, valor, comissao, liquido_profissional from public.pagamentos`);
console.table(await sql`select u.email, m.tipo, m.valor, m.retido from public.movimentos m join neon_auth."user" u on u.id = m.usuario_id order by m.criado_em`);
