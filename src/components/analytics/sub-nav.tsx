"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function SubNav({ label, items }: { label: string; items: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label} className="flex flex-wrap gap-1 border-b">
      {items.map((item) => (
        <Link key={item.href} href={item.href} aria-current={pathname === item.href ? "page" : undefined}
          className="text-muted-foreground aria-[current=page]:border-foreground aria-[current=page]:text-foreground -mb-px border-b-2 border-transparent px-3 py-2 text-sm">
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
