import { apiHandler } from "@/lib/api/server";

export const GET = apiHandler(async () => ({ status: "ok" }));
