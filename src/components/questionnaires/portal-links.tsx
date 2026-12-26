"use client";

import { Copy, ExternalLink } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { ActionButton } from "@/components/shared/action-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api/client";
import { formatDate } from "@/lib/domain/dates";
import { q } from "@/lib/i18n/questionnaires";

const create = (body: unknown) =>
  apiFetch<{ path: string }>("/api/portal-links", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** Opens the vendor's side in a new tab with a one-day link, so a demo visitor can play the vendor. */
export function VendorPersonaButton({ vendorId }: { vendorId: string }) {
  const [busy, setBusy] = useState(false);
  async function open() {
    // Opened before the request so pop-up blockers allow it.
    const tab = window.open("about:blank", "_blank");
    setBusy(true);
    try {
      const { path } = await create({ vendorId, label: "Demo vendor persona", days: 1 });
      if (tab) tab.location.assign(path);
      else window.location.assign(path);
    } catch (error) {
      tab?.close();
      toast.error(error instanceof Error ? error.message : "Could not open the vendor view.");
    } finally {
      setBusy(false);
    }
  }
  return <Button variant="outline" size="sm" onClick={open} disabled={busy}><ExternalLink aria-hidden /> Vendor persona</Button>;
}

export type LinkRow = { id: string; label: string | null; expires_at: string; revoked_at: string | null; last_used_at: string | null };

export function PortalLinks({ vendorId, links, canManage }: { vendorId: string; links: LinkRow[]; canManage: boolean }) {
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  // Read once per mount: rendering must not depend on the clock.
  const [now] = useState(() => Date.now());

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const { path } = await create({ vendorId, label: form.get("label"), days: Number(form.get("days")) });
      setUrl(window.location.origin + path);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create the link.");
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.error("Copy failed. Select the link and copy it by hand.");
    }
  }

  return (
    <div className="space-y-3 text-sm">
      {canManage ? (
        <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label htmlFor={`link-label-${vendorId}`}>Label</Label>
            <Input id={`link-label-${vendorId}`} name="label" defaultValue="Vendor contact" required maxLength={80} className="w-48" />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`link-days-${vendorId}`}>Days valid</Label>
            <Input id={`link-days-${vendorId}`} name="days" type="number" min={1} max={90} defaultValue={14} required className="w-24" />
          </div>
          <Button type="submit" size="sm" disabled={busy}>Create portal link</Button>
          <VendorPersonaButton vendorId={vendorId} />
        </form>
      ) : null}
      {url ? (
        <div role="status" className="space-y-1 rounded-lg border p-3">
          <p className="font-medium">{q.linkOnce}</p>
          <div className="flex gap-2">
            <Input aria-label="Portal link" readOnly value={url} onFocus={(e) => e.target.select()} />
            <Button variant="outline" size="icon" aria-label="Copy link" onClick={copy}><Copy /></Button>
          </div>
        </div>
      ) : null}
      {links.length ? (
        <ul className="divide-y rounded-lg border">
          {links.map((link) => {
            const dead = link.revoked_at ? "Revoked" : Date.parse(link.expires_at) < now ? "Expired" : null;
            return (
              <li key={link.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <span className={dead ? "text-muted-foreground line-through" : "font-medium"}>{link.label ?? "Portal link"}</span>
                <span className="text-muted-foreground text-xs">
                  {dead ?? `Expires ${formatDate(link.expires_at)}`}
                  {link.last_used_at ? ` · last used ${formatDate(link.last_used_at)}` : " · not used yet"}
                </span>
                {canManage && !dead ? (
                  <ActionButton url={`/api/portal-links/${link.id}`} method="DELETE" variant="ghost" confirm="The vendor will no longer be able to open this link.">
                    Revoke
                  </ActionButton>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : <p className="text-muted-foreground">No portal links.</p>}
    </div>
  );
}
