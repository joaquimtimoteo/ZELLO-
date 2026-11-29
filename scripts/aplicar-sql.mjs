import pg from "pg";
import { readFileSync } from "node:fs";

const arquivo = process.argv[2];
if (!arquivo) { console.error("Uso: node --env-file=.env.local scripts/aplicar-sql.mjs ficheiro.sql"); process.exit(1); }

const client = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED });
await client.connect();
try {
  await client.query(readFileSync(arquivo, "utf8"));
  console.log("Aplicado:", arquivo);
} catch (e) {
  console.error("Falhou:", e.message, e.position ? `(posição ${e.position})` : "");
  process.exitCode = 1;
} finally {
  await client.end();
}
