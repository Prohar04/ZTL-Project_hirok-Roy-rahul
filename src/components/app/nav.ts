import {
  Activity, BarChart3, BookOpen, Bot, Building2, CalendarClock, ClipboardCheck, FileCheck2, FileSignature, FileText, Gauge,
  Inbox, ListChecks, ListTodo, Plug, Receipt, ScrollText, Settings, ShieldAlert, Sparkles, Users, Workflow,
} from "lucide-react";

import { en } from "@/lib/i18n/en";

const n = en.nav;

export const navGroups = [
  { label: n.groups.work, items: [
    { href: "/app", label: n.overview, icon: Gauge },
    { href: "/app/command", label: n.command, icon: Sparkles },
    { href: "/app/knowledge", label: n.knowledge, icon: BookOpen },
    { href: "/app/tasks", label: n.tasks, icon: ListTodo },
  ] },
  { label: n.groups.vendors, items: [
    { href: "/app/intake", label: n.intake, icon: Inbox },
    { href: "/app/vendors", label: n.vendors, icon: Building2 },
    { href: "/app/onboarding", label: n.onboarding, icon: ListChecks },
  ] },
  { label: n.groups.risk, items: [
    { href: "/app/assessments", label: n.assessments, icon: ShieldAlert },
    { href: "/app/questionnaires", label: n.questionnaires, icon: ClipboardCheck },
    { href: "/app/evidence", label: n.evidence, icon: FileCheck2 },
    { href: "/app/monitoring", label: n.monitoring, icon: Activity },
  ] },
  { label: n.groups.commercial, items: [
    { href: "/app/contracts", label: n.contracts, icon: FileSignature },
    { href: "/app/renewals", label: n.renewals, icon: CalendarClock },
    { href: "/app/spend", label: n.spend, icon: Receipt },
  ] },
  { label: n.groups.insight, items: [
    { href: "/app/analytics", label: n.analytics, icon: BarChart3 },
    { href: "/app/reports", label: n.reports, icon: FileText },
  ] },
  { label: n.groups.govern, items: [
    { href: "/app/automations", label: n.automations, icon: Workflow },
    { href: "/app/autonomy", label: n.autonomy, icon: Bot },
    { href: "/app/integrations", label: n.integrations, icon: Plug },
    { href: "/app/audit", label: n.audit, icon: ScrollText },
  ] },
  { label: n.groups.workspace, items: [
    { href: "/app/team", label: n.team, icon: Users },
    { href: "/app/settings", label: n.settings, icon: Settings },
  ] },
];
