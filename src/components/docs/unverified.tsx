/**
 * Marks behaviour described from the design while its module is still being built. Remove each use once the
 * code has been checked against the sentence it follows.
 */
export function Unverified() {
  return (
    <span className="ml-1 rounded border px-1 text-xs whitespace-nowrap text-muted-foreground">
      design, not yet verified
    </span>
  );
}
