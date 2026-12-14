// Aplica db/schema.sql sobre DATABASE_URL. Es idempotente: se puede correr en cada despliegue.
// Con --if-configured termina sin error cuando no hay DATABASE_URL (modo demo).
import { readFile } from "node:fs/promises";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  if (process.argv.includes("--if-configured")) {
    console.log("Sin DATABASE_URL: se omite la migración (modo demo).");
    process.exit(0);
  }
  console.error("Falta DATABASE_URL");
  process.exit(1);
}
const sql = postgres(url, { ssl: /localhost|127\.0\.0\.1/.test(url) ? false : "require", onnotice: () => {}, max: 1 });
await sql.unsafe(await readFile(new URL("../db/schema.sql", import.meta.url), "utf8"));
await sql.end();
console.log("Esquema aplicado.");
