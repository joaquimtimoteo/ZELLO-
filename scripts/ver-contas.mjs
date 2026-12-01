import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DATABASE_URL);
console.table(await sql`
  select u.email, u."emailVerified" as verificado, p.tipo, p.nome
    from neon_auth."user" u
    left join public.profiles p on p.id = u.id
   order by u."createdAt"`);
