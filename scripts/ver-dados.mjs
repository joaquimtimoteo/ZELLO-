import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DATABASE_URL);
console.table(await sql`select u.email, p.tipo, p.nome, p.boas_vindas_em is not null as boas_vindas from public.profiles p join neon_auth."user" u on u.id = p.id order by p.criado_em`);
console.table(await sql`select profissional_id, estado, documento, cpf_final, jsonb_array_length(arquivos) as arquivos from public.verificacoes`);
