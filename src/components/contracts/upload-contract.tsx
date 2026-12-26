"use client";

import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApiAction } from "@/hooks/use-api-action";
import { apiFetch } from "@/lib/api/client";
import { label } from "@/lib/i18n/en";
import { createClient } from "@/lib/supabase/client";

type Props = {
  trigger: string;
  /** Set to add an amendment to an existing contract. */
  contractId?: string;
  vendors?: { id: string; name: string }[];
  vendorId?: string;
};

const select = "border-input bg-background h-9 w-full rounded-lg border px-2 text-sm";

export function UploadContract({ trigger, contractId, vendors, vendorId }: Props) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);
  const { run, pending } = useApiAction();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const file = form.get("file") as File;
    const text = (name: string) => (form.get(name) as string) || null;
    if (!file?.size) return setError("Choose a file.");
    if (file.size > 10 * 1024 * 1024) return setError("Files are limited to 10 MB.");
    setError("");
    setUploading(true);
    try {
      const grant = await apiFetch<{ path: string; token: string; contentType: string }>("/api/contracts/upload", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fileName: file.name }),
      });
      // A browser may leave a .docx untyped, so the type follows the extension.
      const sent = await createClient().storage.from("documents").uploadToSignedUrl(grant.path, grant.token, new Blob([file], { type: grant.contentType }), { contentType: grant.contentType });
      if (sent.error) throw new Error(`The upload failed: ${sent.error.message}`);
      const done = await run("/api/contracts", {
        path: grant.path, fileName: file.name, contractId, effectiveDate: text("effectiveDate"),
        vendorId: vendorId ?? text("vendorId"), title: text("title"), type: text("type"), status: text("status"),
      });
      if (done !== undefined) setOpen(false);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "The upload failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); setError(""); }}>
      <DialogTrigger asChild>
        <Button size="sm">{trigger}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{trigger}</DialogTitle>
          <DialogDescription>PDF, Word (.docx) or plain text, up to 10 MB. Use fictitious documents in this demo.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="contract-file">File</Label>
            <Input id="contract-file" name="file" type="file" accept=".pdf,.docx,.txt" required />
          </div>
          {contractId ? (
            <div className="space-y-1.5">
              <Label htmlFor="contract-effective">Amendment effective date</Label>
              <Input id="contract-effective" name="effectiveDate" type="date" />
            </div>
          ) : (
            <>
              {vendorId ? null : (
                <div className="space-y-1.5">
                  <Label htmlFor="contract-vendor">Vendor</Label>
                  <select id="contract-vendor" name="vendorId" required className={select}>
                    <option value="">Select…</option>
                    {vendors?.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                  </select>
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="contract-title">Title</Label>
                <Input id="contract-title" name="title" required maxLength={200} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="contract-type">Type</Label>
                  <select id="contract-type" name="type" className={select} defaultValue="saas">
                    {["msa", "sow", "saas", "dpa", "nda", "other"].map((t) => <option key={t} value={t}>{label(t)}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contract-status">Status</Label>
                  <select id="contract-status" name="status" className={select} defaultValue="active">
                    <option value="active">Active (signed)</option>
                    <option value="draft">Draft (under review)</option>
                  </select>
                </div>
              </div>
            </>
          )}
          {error ? <p role="alert" className="text-destructive text-sm">{error}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={uploading || pending}>{uploading || pending ? "Uploading…" : "Upload"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
