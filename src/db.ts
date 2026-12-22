import postgres from "postgres";
const url=process.env.DATABASE_URL;
if(!url) throw new Error("DATABASE_URL is required");
export const sql=postgres(url,{ssl:"require",max:5,idle_timeout:20,connect_timeout:10});
