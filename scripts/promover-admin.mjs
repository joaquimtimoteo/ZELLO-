import { neon } from "@neondatabase/serverless";
const email = (process.argv[2] ?? "").trim().toLowerCase();
if (!email) { console.error("Uso: node --env-file=.env.local scripts/promover-admin.mjs email@exemplo.com"); process.exit(1); }
const sql = neon(process.env.DATABASE_URL);
const r = await sql.query(
  `update public.profiles set tipo = 'admin' where id = (select id from neon_auth."user" where lower(email) = $1) returning id`,
  [email],
);
console.log(r.length ? "Promovido a admin." : "Nenhuma conta com esse e-mail (ou ainda sem perfil).");
