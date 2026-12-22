import postgres from "postgres";
declare const process: { env: { DATABASE_URL?: string } };
const sql = postgres(process.env.DATABASE_URL!, { ssl: "require" });
console.log(await sql`select now()`);
await sql.end();