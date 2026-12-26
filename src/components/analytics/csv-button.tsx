"use client";

import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import { toCsv } from "@/lib/domain/csv";
import { t } from "@/lib/i18n/analytics";

export function CsvButton({ name, rows, columns }: { name: string; rows: Record<string, unknown>[]; columns: { key: string; label: string }[] }) {
  function download() {
    const url = URL.createObjectURL(new Blob([toCsv(rows, columns)], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: `${name}.csv` }).click();
    URL.revokeObjectURL(url);
  }
  return (
    <Button variant="outline" size="sm" onClick={download}>
      <Download aria-hidden /> {t.analytics.export}
    </Button>
  );
}
