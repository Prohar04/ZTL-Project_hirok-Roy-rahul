/** Pure row builder: the seed is assembled in memory, then written in one pass. */
import { addDays, addMonths } from "@/lib/domain/dates";
import type { Database, TablesInsert } from "@/types/database";

type Table = keyof Database["public"]["Tables"];
export type Rows = { [K in Table]?: TablesInsert<K>[] };
type NewRow<K extends Table> = Omit<TablesInsert<K>, "workspace_id" | "id"> & { id?: string };

export function createSeed(workspaceId: string, today: string) {
  const rows: Rows = {};
  return {
    workspaceId,
    today,
    rows,
    add<K extends Table>(table: K, row: NewRow<K>) {
      const full = {
        ...(table === "audit_events" ? {} : { id: crypto.randomUUID() }),
        ...row,
        workspace_id: workspaceId,
      };
      ((rows[table] ??= []) as unknown[]).push(full);
      return full as unknown as TablesInsert<K> & { id: string };
    },
    /** A date `n` days from today. */
    day: (n: number) => addDays(today, n),
    month: (n: number) => addMonths(today, n),
    /** A timestamp `n` days ago. */
    ago: (n: number) => `${addDays(today, -n)}T10:00:00.000Z`,
  };
}
export type Seed = ReturnType<typeof createSeed>;

export const email = (name: string, domain: string) =>
  `${name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^a-z ]/g, "")
    .trim()
    .replaceAll(" ", ".")}@${domain}`;
