export type VersionRef = { id: string; version: number; kind: string; effective_date: string | null };
export type FieldRow = { version_id: string; key: string; value: string | null; status: string };

/** Original first, then amendments by their effective date and upload order. Later ones take precedence. */
export function precedence<V extends VersionRef>(versions: V[]): V[] {
  return [...versions].sort(
    (a, b) => Number(a.kind === "amendment") - Number(b.kind === "amendment") || (a.effective_date ?? "").localeCompare(b.effective_date ?? "") || a.version - b.version,
  );
}

/**
 * The value in force for each field. An amendment that says nothing about a field leaves it unchanged, and
 * an amendment's own start date never replaces the contract's.
 */
export function effectiveFields<F extends FieldRow>(versions: VersionRef[], fields: F[]) {
  const result = new Map<string, { field: F; version: VersionRef; replaced: F[] }>();
  for (const version of precedence(versions)) {
    for (const field of fields.filter((f) => f.version_id === version.id)) {
      if (field.status === "not_found" || field.value === null) continue;
      if (field.key === "effective_date" && version.kind === "amendment") continue;
      const before = result.get(field.key);
      result.set(field.key, { field, version, replaced: before ? [...before.replaced, before.field] : [] });
    }
  }
  return result;
}
