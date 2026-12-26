import { initBotId } from "botid/client/core";

// Vercel BotID attaches its proof to these requests; the handlers verify it with checkBotId().
initBotId({ protect: [{ path: "/api/workspace/bootstrap", method: "POST" }] });
