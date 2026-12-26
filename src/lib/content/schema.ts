import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * Reads the SQL migrations so /data describes the schema that exists. It understands the subset the
 * migrations use (create table, alter table add column, the RLS rule table); it is not a SQL parser.
 */
export type Column = { name: string; type: string; required: boolean; references: string | null };
export type ReadAccess =
  | "all roles"
  | "finance roles"
  | "internal roles"
  | "internal roles, or own rows"
  | "owner of the session"
  | "no table access";
export type Table = {
  name: string;
  schema: "public" | "private";
  area: string;
  columns: Column[];
  read: ReadAccess;
};

/** Splits a table body at commas that are outside brackets and quotes. */
function splitTopLevel(body: string) {
  const parts: string[] = [];
  let depth = 0;
  let quoted = false;
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    const char = body[i];
    if (char === "'") quoted = !quoted;
    else if (quoted) continue;
    else if (char === "(" || char === "[") depth++;
    else if (char === ")" || char === "]") depth--;
    else if (char === "," && depth === 0) {
      parts.push(body.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(body.slice(start));
  return parts.map((p) => p.trim()).filter(Boolean);
}

function parseColumn(part: string): Column | null {
  const match = part.match(/^(\w+)\s+([a-z0-9_]+(?:\.\w+)?(?:\([\d,\s]+\))?(?:\[\])?)([\s\S]*)$/i);
  if (!match) return null;
  const [, name, type, rest] = match;
  return {
    name,
    type,
    required: /\b(not null|primary key)\b/i.test(rest),
    references: rest.match(/\breferences\s+(?:public\.)?([\w.]+)/i)?.[1] ?? null,
  };
}

function readRules(sql: string) {
  const rules = new Map<string, ReadAccess>();
  const levels = {
    everyone: "all roles",
    money: "finance roles",
    internal: "internal roles",
  } as const;
  for (const [, list, level] of sql.matchAll(
    /when t\.name in \(([^)]*)\)\s*then format\([^\n]*?,\s*(everyone|money)\)/g,
  )) {
    for (const [, name] of list.matchAll(/'(\w+)'/g))
      rules.set(name, levels[level as keyof typeof levels]);
  }
  for (const [, single, list] of sql.matchAll(
    /when t\.name (?:= '(\w+)'|in \(([^)]*)\)) then format\('[^\n]*? or \w+ in /g,
  )) {
    for (const name of single ? [single] : [...list.matchAll(/'(\w+)'/g)].map((m) => m[1]))
      rules.set(name, "internal roles, or own rows");
  }
  for (const name of ["profiles", "workspaces", "workspace_members"])
    rules.set(name, "owner of the session");
  return rules;
}

export function parseSchema(source: string): Table[] {
  const rules = readRules(source);
  // Section banners name the domain that owns the tables below them.
  const sections = [...source.matchAll(/^-{20,}\n-- (.+)\n-{20,}$/gm)].map((m) => ({
    at: m.index,
    title: m[1].trim(),
  }));
  const tables: Table[] = [];

  for (const match of source.matchAll(
    /^create table (?:if not exists )?(public|private)\.(\w+) \(([\s\S]*?)\);[ \t]*$/gm,
  )) {
    const [, schema, name, body] = match;
    const columns: Column[] = [];
    for (const part of splitTopLevel(body.replace(/--.*$/gm, ""))) {
      const foreign = part.match(/^foreign key \(([^)]*)\) references (?:public\.)?([\w.]+)/i);
      if (foreign) {
        const local = foreign[1]
          .split(",")
          .map((c) => c.trim())
          .at(-1);
        const column = columns.find((c) => c.name === local);
        if (column) column.references = foreign[2];
        continue;
      }
      if (/^(unique|primary key|check|constraint|exclude)\b/i.test(part)) continue;
      const column = parseColumn(part);
      if (column) columns.push(column);
    }
    tables.push({
      name,
      schema: schema as Table["schema"],
      area:
        schema === "private"
          ? "Server internals"
          : (sections.filter((s) => s.at < match.index).at(-1)?.title ?? "Other"),
      columns,
      read: schema === "private" ? "no table access" : (rules.get(name) ?? "internal roles"),
    });
  }

  for (const [, name, part] of source.matchAll(
    /^alter table (?:only )?public\.(\w+)\s+add column (?:if not exists )?([^;]+);/gim,
  )) {
    const column = parseColumn(part.trim());
    if (column) tables.find((t) => t.name === name)?.columns.push(column);
  }
  return tables;
}

export function loadSchema() {
  const directory = join(process.cwd(), "supabase", "migrations");
  const files = readdirSync(directory)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  return {
    files,
    tables: parseSchema(files.map((f) => readFileSync(join(directory, f), "utf8")).join("\n")),
  };
}
