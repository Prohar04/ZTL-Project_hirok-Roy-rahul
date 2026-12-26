// Registers APP_SERVER_KEY from .env.local with the LOCAL database, after `supabase db reset`.
// The host is fixed here on purpose: a remote project gets its own key, set by hand (see docs).
import { execFileSync } from "node:child_process";

process.loadEnvFile(".env.local");
const key = process.env.APP_SERVER_KEY;
if (!key) throw new Error("APP_SERVER_KEY is missing from .env.local");

execFileSync("psql", ["postgresql://postgres:postgres@127.0.0.1:54322/postgres", "-q", "-v", "ON_ERROR_STOP=1", "-v", `key=${key}`], {
  input: "select private.set_app_key(:'key');\n",
  stdio: ["pipe", "ignore", "inherit"],
});
console.log("Local database app key set from .env.local");
