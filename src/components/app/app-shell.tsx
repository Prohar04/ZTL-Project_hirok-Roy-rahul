"use client";

import { Bell, Search, Sparkles } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { ThemeToggle } from "@/components/shared/theme-toggle";
import { Button } from "@/components/ui/button";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInset,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar,
} from "@/components/ui/sidebar";
import { useApiAction } from "@/hooks/use-api-action";
import { apiFetch } from "@/lib/api/client";
import { createClient } from "@/lib/supabase/client";
import { en, label } from "@/lib/i18n/en";

import { navGroups } from "./nav";

type Notice = { id: string; title: string; body: string | null; link: string | null; read_at: string | null; delivery: string };
type Props = {
  children: ReactNode;
  workspace: { id: string; name: string };
  workspaces: { id: string; name: string }[];
  staffId: string;
  staff: { id: string; name: string; role: string }[];
  notifications: Notice[];
};

const selectClass = "border-input bg-background h-8 max-w-44 truncate rounded-lg border px-2 text-sm";

function Navigation() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const active = (href: string) => (href === "/app" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <nav aria-label="Main">
      {navGroups.map((group) => (
        <SidebarGroup key={group.label}>
          <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {group.items.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton asChild isActive={active(item.href)}>
                    <Link href={item.href} aria-current={active(item.href) ? "page" : undefined} onClick={() => setOpenMobile(false)}>
                      <item.icon aria-hidden />
                      <span>{item.label}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </nav>
  );
}

function Breadcrumbs() {
  const parts = usePathname().split("/").filter(Boolean).slice(1);
  const names = new Map(navGroups.flatMap((g) => g.items.map((i) => [i.href, i.label])));
  return (
    <nav aria-label="Breadcrumb" className="text-muted-foreground hidden min-w-0 items-center gap-1 truncate text-sm md:flex">
      <Link href="/app" className="hover:text-foreground">{en.nav.overview}</Link>
      {parts.map((part, index) => {
        const href = `/app/${parts.slice(0, index + 1).join("/")}`;
        const name = names.get(href) ?? (part.length > 20 ? "Record" : label(part));
        return (
          <span key={href} className="flex items-center gap-1">
            <span aria-hidden>/</span>
            {index === parts.length - 1 ? <span className="text-foreground">{name}</span> : <Link href={href} className="hover:text-foreground">{name}</Link>}
          </span>
        );
      })}
    </nav>
  );
}

function GlobalSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<{ group: string; id: string; label: string; href: string }[]>([]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const abort = new AbortController();
    const timer = setTimeout(() => {
      apiFetch<typeof results>(`/api/search?q=${encodeURIComponent(term)}`, { signal: abort.signal }).then(setResults).catch(() => null);
    }, 200);
    return () => { clearTimeout(timer); abort.abort(); };
  }, [term]);

  const go = (href: string) => { setOpen(false); setTerm(""); router.push(href); };

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)} aria-label="Search or ask AI">
        <Search aria-hidden /> <span className="hidden lg:inline">Search</span>
        <kbd className="text-muted-foreground hidden text-xs lg:inline">⌘K</kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Search and AI command" description="Find records or ask the AI Command Center">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Search vendors, contracts, evidence, tasks, or ask…" value={term} onValueChange={setTerm} />
          <CommandList>
            <CommandEmpty>Type at least two characters.</CommandEmpty>
            {term.length > 2 ? (
              <CommandGroup heading="AI">
                <CommandItem value="ask-ai" onSelect={() => go(`/app/command?q=${encodeURIComponent(term)}`)}>
                  <Sparkles aria-hidden /> Ask: “{term}”
                </CommandItem>
              </CommandGroup>
            ) : null}
            {[...new Set(results.map((r) => r.group))].map((group) => (
              <CommandGroup key={group} heading={group}>
                {results.filter((r) => r.group === group).map((r) => (
                  <CommandItem key={r.id} value={r.id} onSelect={() => go(r.href)}>{r.label}</CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}

function Notifications({ workspaceId, items }: { workspaceId: string; items: Notice[] }) {
  const router = useRouter();
  const { run } = useApiAction();
  const unread = items.filter((n) => !n.read_at).length;

  // Realtime: refresh server data when a new notification is written for this workspace.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`notices:${workspaceId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notification_events", filter: `workspace_id=eq.${workspaceId}` }, () => router.refresh())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [workspaceId, router]);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="icon" className="relative" aria-label={`Notifications, ${unread} unread`}>
          <Bell />
          {unread ? <span className="bg-primary text-primary-foreground absolute -top-1 -right-1 rounded-full px-1 text-[10px] tabular-nums">{unread}</span> : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="max-h-96 w-80 overflow-y-auto p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <p className="text-sm font-medium">Notifications</p>
          {unread ? <Button variant="ghost" size="sm" onClick={() => run("/api/notifications/read")}>Mark read</Button> : null}
        </div>
        {items.length ? (
          <ul>
            {items.map((n) => (
              <li key={n.id} className="border-b last:border-0">
                <Link href={n.link ?? "/app/tasks"} className="hover:bg-muted block px-3 py-2 text-sm">
                  <span className={n.read_at ? "" : "font-semibold"}>{n.title}</span>
                  {n.body ? <span className="text-muted-foreground block text-xs">{n.body}</span> : null}
                  {n.delivery === "simulated_email" ? <span className="text-muted-foreground block text-xs">Email simulated — nothing was sent</span> : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="text-muted-foreground p-4 text-sm">No notifications.</p>}
      </PopoverContent>
    </Popover>
  );
}

export function AppShell({ children, workspace, workspaces, staffId, staff, notifications }: Props) {
  const { run, pending } = useApiAction();
  return (
    <SidebarProvider>
      <Sidebar>
        <SidebarHeader className="border-b px-4 py-3">
          <Link href="/" className="font-heading text-xl font-semibold tracking-tight">{en.product}</Link>
          <p className="text-muted-foreground truncate text-xs">{workspace.name}</p>
        </SidebarHeader>
        <SidebarContent><Navigation /></SidebarContent>
        <SidebarFooter className="text-muted-foreground border-t p-3 text-xs">
          {en.noAccount} <Link href="/privacy" className="underline">Privacy</Link>
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="min-w-0">
        <header className="bg-background/95 sticky top-0 z-20 flex flex-wrap items-center gap-2 border-b px-4 py-2">
          <SidebarTrigger aria-label="Toggle navigation" />
          <Breadcrumbs />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <select aria-label="Acting as staff member" className={selectClass} value={staffId} disabled={pending}
              onChange={(e) => run("/api/workspace/role", { staffId: e.target.value }, { success: "Role switched" })}>
              {staff.map((s) => <option key={s.id} value={s.id}>{label(s.role)} · {s.name}</option>)}
            </select>
            <select aria-label="Workspace" className={`${selectClass} hidden sm:block`} value={workspace.id} disabled={pending}
              onChange={(e) => run("/api/workspace/switch", { workspaceId: e.target.value })}>
              {workspaces.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
            <GlobalSearch />
            <Button variant="default" size="sm" asChild>
              <Link href="/app/command"><Sparkles aria-hidden /> <span className="hidden sm:inline">Ask AI</span><span className="sr-only sm:hidden">Ask AI</span></Link>
            </Button>
            <Notifications workspaceId={workspace.id} items={notifications} />
            <ThemeToggle />
          </div>
        </header>
        <div className="mx-auto w-full max-w-[1400px] flex-1 space-y-6 p-4 md:p-8">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
