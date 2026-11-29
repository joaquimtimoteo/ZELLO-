import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DATABASE_URL);
console.table(await sql`select table_name from information_schema.tables where table_schema='public' order by 1`);
console.table(await sql`select routine_name from information_schema.routines where routine_schema='public' order by 1`);
