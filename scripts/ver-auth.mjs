import { neon } from "@neondatabase/serverless";
const sql = neon(process.env.DATABASE_URL);
const cols = await sql`select table_name, column_name, data_type from information_schema.columns
  where table_schema = 'neon_auth' and table_name in ('user','session','account')
  order by table_name, ordinal_position`;
console.table(cols);
