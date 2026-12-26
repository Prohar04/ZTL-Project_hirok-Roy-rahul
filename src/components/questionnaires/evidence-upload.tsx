"use client";

import { Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/api/client";
import { label } from "@/lib/i18n/en";
import { q } from "@/lib/i18n/questionnaires";
import { acceptAttribute, evidenceTypes, MAX_UPLOAD_BYTES, putFile } from "@/lib/questionnaires/upload";

const json = (body: unknown) => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const select = "border-input bg-background h-9 w-full rounded-lg border px-2 text-sm";

export function EvidenceUpload({ vendors, vendorId }: { vendors: { id: string; name: string }[]; vendorId?: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("file") as File;
    if (!file.size) return toast.error("Choose a file.");
    if (file.size > MAX_UPLOAD_BYTES) return toast.error("Files are limited to 10 MB.");
    setBusy(true);
    try {
      const upload = await apiFetch<{ path: string; signedUrl: string }>("/api/evidence/upload", json({ mime: file.type, size: file.size }));
      await putFile(upload.signedUrl, file);
      const fields = Object.fromEntries(["vendorId", "title", "type", "issuer", "validFrom", "expiresAt"].map((k) => [k, form.get(k) || null]));
      const result = await apiFetch<{ message: string }>("/api/evidence", json({ ...fields, path: upload.path, fileName: file.name }));
      toast.success(result.message);
      setOpen(false);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm"><Upload aria-hidden /> Upload evidence</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Upload evidence</DialogTitle>
          <DialogDescription>PDF, Word, text, PNG or JPEG up to 10 MB. {q.scanNotice}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="ev-file">File</Label>
            <Input id="ev-file" name="file" type="file" accept={acceptAttribute} required />
          </div>
          {vendorId ? <input type="hidden" name="vendorId" value={vendorId} /> : (
            <div className="space-y-1.5">
              <Label htmlFor="ev-vendor">Vendor</Label>
              <select id="ev-vendor" name="vendorId" required className={select} defaultValue="">
                <option value="" disabled>Select…</option>
                {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
              </select>
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="ev-title">Title</Label>
            <Input id="ev-title" name="title" required minLength={2} maxLength={200} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ev-type">Type</Label>
            <select id="ev-type" name="type" required className={select} defaultValue="other">
              {evidenceTypes.map((t) => <option key={t} value={t}>{label(t)}</option>)}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ev-issuer">Issuer</Label>
            <Input id="ev-issuer" name="issuer" maxLength={200} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="ev-from">Valid from</Label>
              <Input id="ev-from" name="validFrom" type="date" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ev-to">Expires</Label>
              <Input id="ev-to" name="expiresAt" type="date" />
            </div>
          </div>
          <Button type="submit" disabled={busy} className="w-full">{busy ? "Uploading…" : "Upload"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
