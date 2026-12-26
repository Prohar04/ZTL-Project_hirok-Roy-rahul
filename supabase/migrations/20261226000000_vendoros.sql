-- VendorOS schema. Additive only: creates new objects and drops nothing.
--
-- Security model (see docs/ARCHITECTURE.md):
--   reads  : RLS by workspace membership and the acting staff member's role
--   writes : RLS additionally requires the server-only x-app-key header, so a visitor who calls
--            PostgREST directly with their own token cannot bypass business validation
--   portal : anon has no table access, only the portal_* functions, which take the raw link token

create extension if not exists vector with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;

create table private.config (key text primary key, value text not null);
create table private.rate_limits (key text not null, window_start timestamptz not null, hits int not null default 1, primary key (key, window_start));
create table private.upload_grants (path text primary key, expires_at timestamptz not null);
create table private.ai_spend (day date primary key, cost numeric(12,6) not null default 0);

---------------------------------------------------------------------------------------------------
-- Tenancy
---------------------------------------------------------------------------------------------------
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(name) between 1 and 120),
  kind text not null default 'primary' check (kind in ('primary','isolation')),
  status text not null default 'active' check (status in ('active','archived')),
  industry text not null default 'general' check (industry in ('financial_services','healthcare','saas','manufacturing','retail','public_sector','general')),
  base_currency char(3) not null default 'USD',
  timezone text not null default 'UTC',
  risk_appetite text not null default 'balanced' check (risk_appetite in ('cautious','balanced','open')),
  ai_paused boolean not null default false,
  alert_days int[] not null default '{180,90,60,30}',
  setup_completed boolean not null default false,
  logo_path text,
  seeded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index workspaces_one_active on public.workspaces (owner_user_id, kind) where status = 'active';

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null, cost_center text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id), unique (workspace_id, name)
);

create table public.staff (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null, email text not null, title text,
  role text not null check (role in ('owner','procurement','risk_analyst','compliance','legal','finance','approver','requester')),
  department_id uuid,
  active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, department_id) references public.departments(workspace_id, id)
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  active_staff_id uuid references public.staff(id) on delete set null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table public.organization_profiles (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null unique references public.workspaces(id) on delete cascade,
  legal_name text not null, website text, description text,
  regions text[] not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.industry_configurations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  industry text not null, version int not null default 1, active boolean not null default true,
  required_documents jsonb not null default '{}', review_cadence_months jsonb not null default '{}',
  framework_mappings text[] not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, industry, version)
);

---------------------------------------------------------------------------------------------------
-- Vendors
---------------------------------------------------------------------------------------------------
create table public.vendors (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null check (length(name) between 1 and 200),
  legal_name text, registration_number text, tax_id text, website text, domain text,
  category text not null default 'Other', description text, ownership text,
  tier text check (tier in ('critical','high','medium','low')),
  inherent_score int check (inherent_score between 0 and 100),
  status text not null default 'requested' check (status in ('requested','screening','collecting_information','in_assessment','pending_approval','approved','approved_with_conditions','active','under_review','suspended','rejected','offboarding','offboarded')),
  business_owner_id uuid, department_id uuid,
  data_types text[] not null default '{}', system_access text[] not null default '{}', locations text[] not null default '{}',
  annual_value numeric(18,2) check (annual_value >= 0), currency char(3) not null default 'USD',
  single_source boolean not null default false,
  next_review_date date, stage_due_date date, stage_entered_at timestamptz not null default now(),
  blockers text,
  needs_rescore boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, business_owner_id) references public.staff(workspace_id, id),
  foreign key (workspace_id, department_id) references public.departments(workspace_id, id)
);
create index on public.vendors (workspace_id, status);
create index on public.vendors (workspace_id, lower(domain));

create table public.vendor_contacts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null,
  name text not null, email text not null, phone text, title text, is_primary boolean not null default false,
  consent_recorded_at timestamptz, consent_basis text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade
);

create table public.vendor_services (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null,
  name text not null, description text, criticality text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade
);

create table public.vendor_identifiers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null,
  type text not null check (type in ('registration_number','tax_id','domain','duns','lei')),
  value text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, type, value, vendor_id),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade
);

create table public.vendor_relationships (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null,
  related_name text not null, relationship text not null default 'subprocessor' check (relationship in ('subprocessor','fourth_party','parent','reseller')),
  service text, location text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade
);

create table public.vendor_status_history (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null,
  from_status text, to_status text not null, reason text, changed_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade
);

create table public.intake_requests (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid,
  vendor_name text not null, website text, registration_number text, tax_id text,
  category text not null default 'Other', service_description text not null, business_justification text not null default '',
  data_types text[] not null default '{}', system_access text[] not null default '{}',
  annual_value numeric(18,2) check (annual_value >= 0), currency char(3) not null default 'USD',
  needed_by date, requested_by uuid not null,
  status text not null default 'submitted' check (status in ('draft','submitted','duplicate_review','screening','in_progress','approved','rejected')),
  tier text, duplicate_matches jsonb not null default '[]', checklist jsonb not null default '[]', decision_reason text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade,
  foreign key (workspace_id, requested_by) references public.staff(workspace_id, id)
);

create table public.portal_links (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null,
  token_hash text not null unique, label text, expires_at timestamptz not null, revoked_at timestamptz,
  created_by uuid, last_used_at timestamptz, use_count int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade
);

---------------------------------------------------------------------------------------------------
-- Risk
---------------------------------------------------------------------------------------------------
create table public.risk_models (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null, version int not null, active boolean not null default true, industry text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id), unique (workspace_id, version)
);

create table public.risk_model_factors (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  model_id uuid not null,
  key text not null, label text not null, domain text not null,
  weight numeric(6,2) not null check (weight > 0), unknown_value int not null default 75 check (unknown_value between 0 and 100),
  evidence_types text[] not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (model_id, key),
  foreign key (workspace_id, model_id) references public.risk_models(workspace_id, id) on delete cascade
);

create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null,
  title text not null, scope text,
  trigger text not null default 'manual' check (trigger in ('onboarding','schedule','renewal','material_change','monitoring_event','manual')),
  domains text[] not null default '{security,privacy,financial,resilience,compliance,sanctions,esg,concentration}',
  status text not null default 'in_progress' check (status in ('in_progress','pending_review','completed')),
  inherent_score int, control_effectiveness int, residual_score int,
  owner_id uuid, due_date date,
  decision text check (decision in ('accept','accept_with_conditions','reject')), decision_rationale text,
  decided_by uuid, decided_at timestamptz, next_review_date date,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade,
  foreign key (workspace_id, owner_id) references public.staff(workspace_id, id)
);

create table public.risk_factor_values (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null,
  factor_key text not null, value int not null check (value between 0 and 100),
  confidence numeric(4,3), source text not null, evidence_id uuid, proposed_by text not null default 'rules' check (proposed_by in ('ai','rules','human','monitoring')),
  status text not null default 'accepted' check (status in ('proposed','accepted','rejected')),
  observed_at timestamptz not null default now(), expires_at date,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade
);
create index on public.risk_factor_values (vendor_id, factor_key, observed_at desc);

create table public.risk_scores (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null,
  model_id uuid not null, model_version int not null,
  score int not null check (score between 0 and 100), level text not null check (level in ('low','medium','high','critical')),
  previous_score int, reason text not null,
  inputs jsonb not null, breakdown jsonb not null,
  computed_at timestamptz not null default clock_timestamp(),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade,
  foreign key (workspace_id, model_id) references public.risk_models(workspace_id, id)
);
create index on public.risk_scores (vendor_id, computed_at desc);

create table public.score_overrides (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null,
  score int not null check (score between 0 and 100), reason text not null,
  requested_by uuid not null, approved_by uuid, expires_at date not null,
  status text not null default 'requested' check (status in ('requested','approved','rejected','expired')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (approved_by is null or approved_by <> requested_by),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade
);

create table public.findings (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null, assessment_id uuid,
  title text not null, description text,
  domain text not null default 'security', severity text not null check (severity in ('low','medium','high','critical')),
  status text not null default 'open' check (status in ('draft','open','remediation','accepted','closed','dismissed')),
  owner_id uuid, due_date date,
  source text not null default 'manual' check (source in ('manual','ai','rules','monitoring')),
  confidence numeric(4,3), citation jsonb, confirmed_by uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade,
  foreign key (workspace_id, assessment_id) references public.assessments(workspace_id, id) on delete cascade,
  foreign key (workspace_id, owner_id) references public.staff(workspace_id, id)
);

create table public.remediation_actions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  finding_id uuid not null,
  title text not null, owner_id uuid, due_date date, notes text,
  status text not null default 'open' check (status in ('open','in_progress','done')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, finding_id) references public.findings(workspace_id, id) on delete cascade,
  foreign key (workspace_id, owner_id) references public.staff(workspace_id, id)
);

create table public.risk_exceptions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null, finding_id uuid not null,
  rationale text not null, requested_by uuid not null, accepted_by uuid, expires_at date not null,
  status text not null default 'requested' check (status in ('requested','accepted','rejected','expired')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (accepted_by is null or accepted_by <> requested_by),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade,
  foreign key (workspace_id, finding_id) references public.findings(workspace_id, id) on delete cascade,
  foreign key (workspace_id, requested_by) references public.staff(workspace_id, id),
  foreign key (workspace_id, accepted_by) references public.staff(workspace_id, id)
);

---------------------------------------------------------------------------------------------------
-- Questionnaires and evidence
---------------------------------------------------------------------------------------------------
create table public.questionnaire_templates (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null, domain text not null default 'security', description text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id)
);

create table public.questionnaire_versions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  template_id uuid not null, version int not null,
  status text not null default 'draft' check (status in ('draft','published')), published_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id), unique (template_id, version),
  foreign key (workspace_id, template_id) references public.questionnaire_templates(workspace_id, id) on delete cascade
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  version_id uuid not null,
  key text not null, section text not null default 'General', position int not null default 0,
  text text not null, type text not null default 'yes_no' check (type in ('yes_no','text','choice','number','date')),
  options text[] not null default '{}', weight int not null default 1, required boolean not null default true,
  condition jsonb, evidence_type text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id), unique (version_id, key),
  foreign key (workspace_id, version_id) references public.questionnaire_versions(workspace_id, id) on delete cascade
);

create table public.control_mappings (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  question_id uuid not null, framework text not null, control_ref text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, question_id) references public.questions(workspace_id, id) on delete cascade
);

create table public.questionnaire_assignments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null, version_id uuid not null, assessment_id uuid,
  title text not null,
  status text not null default 'sent' check (status in ('sent','in_progress','submitted','clarification','accepted')),
  due_date date, assigned_by uuid, submitted_at timestamptz, accepted_at timestamptz, accepted_by uuid,
  reminder_count int not null default 0, last_reminded_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade,
  foreign key (workspace_id, version_id) references public.questionnaire_versions(workspace_id, id),
  foreign key (workspace_id, assessment_id) references public.assessments(workspace_id, id) on delete set null (assessment_id)
);

create table public.evidence_documents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null,
  title text not null,
  type text not null default 'other' check (type in ('soc2_report','iso27001_certificate','pentest_report','insurance_certificate','dpa','privacy_policy','continuity_plan','financial_statement','esg_report','access_removal','data_return','other')),
  issuer text, valid_from date, expires_at date,
  status text not null default 'pending_review' check (status in ('pending_review','valid','expired','rejected')),
  storage_path text, file_name text, mime_type text, size_bytes int,
  pages jsonb not null default '[]',
  processing_status text not null default 'ready' check (processing_status in ('queued','processing','ready','failed','needs_ocr')),
  processing_error text,
  scan_status text not null default 'not_scanned' check (scan_status in ('not_scanned','clean','infected')),
  uploaded_by text not null default 'staff' check (uploaded_by in ('staff','vendor','seed')),
  assignment_id uuid, question_id uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade
);

create table public.answers (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  assignment_id uuid not null, question_id uuid not null,
  value text,
  ai_value text, ai_confidence numeric(4,3), ai_citation jsonb,
  ai_status text not null default 'none' check (ai_status in ('none','unconfirmed','confirmed','rejected')),
  flags jsonb not null default '[]',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (assignment_id, question_id),
  foreign key (workspace_id, assignment_id) references public.questionnaire_assignments(workspace_id, id) on delete cascade,
  foreign key (workspace_id, question_id) references public.questions(workspace_id, id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  assignment_id uuid not null, question_id uuid,
  author_kind text not null check (author_kind in ('staff','vendor')), author_name text not null,
  body text not null check (length(body) between 1 and 4000), is_clarification boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, assignment_id) references public.questionnaire_assignments(workspace_id, id) on delete cascade
);

---------------------------------------------------------------------------------------------------
-- Contracts
---------------------------------------------------------------------------------------------------
create table public.contracts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null,
  title text not null, type text not null default 'saas' check (type in ('msa','sow','saas','dpa','nda','other')),
  status text not null default 'draft' check (status in ('draft','active','expired','terminated')),
  value numeric(18,2) check (value >= 0), currency char(3) not null default 'USD',
  fx_rate numeric(18,8) not null default 1, fx_date date not null default current_date, base_value numeric(18,2),
  effective_date date, end_date date, auto_renewal boolean, notice_period_days int check (notice_period_days >= 0),
  owner_id uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade,
  foreign key (workspace_id, owner_id) references public.staff(workspace_id, id)
);

create table public.contract_versions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  contract_id uuid not null,
  version int not null default 1, kind text not null default 'original' check (kind in ('original','amendment')),
  effective_date date, file_name text, storage_path text,
  pages jsonb not null default '[]',
  processing_status text not null default 'ready' check (processing_status in ('queued','processing','ready','failed','needs_ocr')),
  processing_error text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id), unique (contract_id, version),
  foreign key (workspace_id, contract_id) references public.contracts(workspace_id, id) on delete cascade
);

create table public.contract_fields (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  contract_id uuid not null, version_id uuid not null,
  key text not null, label text not null, value text, page int, quote text, confidence numeric(4,3),
  status text not null default 'unverified' check (status in ('unverified','confirmed','corrected','not_found')),
  extracted_by text not null default 'rules', verified_by uuid, verified_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (version_id, key),
  foreign key (workspace_id, contract_id) references public.contracts(workspace_id, id) on delete cascade,
  foreign key (workspace_id, version_id) references public.contract_versions(workspace_id, id) on delete cascade
);

create table public.clause_playbooks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  clause_type text not null, title text not null, required boolean not null default true,
  preferred text not null, acceptable text not null, unacceptable text not null, fallback_wording text not null,
  keywords text[] not null default '{}', unacceptable_patterns text[] not null default '{}', preferred_patterns text[] not null default '{}',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, clause_type)
);

create table public.contract_clauses (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  contract_id uuid not null,
  clause_type text not null, title text not null, quote text, page int,
  assessment text not null check (assessment in ('preferred','acceptable','unacceptable','missing')),
  explanation text, fallback_wording text,
  status text not null default 'open' check (status in ('open','accepted','resolved')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (contract_id, clause_type),
  foreign key (workspace_id, contract_id) references public.contracts(workspace_id, id) on delete cascade
);

create table public.obligations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  contract_id uuid not null, vendor_id uuid not null,
  title text not null, description text, party text not null default 'vendor' check (party in ('vendor','us')),
  due_date date, recurrence text, owner_id uuid, page int, quote text,
  status text not null default 'open' check (status in ('open','done','waived')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, contract_id) references public.contracts(workspace_id, id) on delete cascade,
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade,
  foreign key (workspace_id, owner_id) references public.staff(workspace_id, id)
);

create table public.renewals (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  contract_id uuid not null unique, vendor_id uuid not null,
  end_date date not null, notice_deadline date not null, auto_renewal boolean not null default false,
  dates_verified boolean not null default false, owner_id uuid,
  stage text not null default 'upcoming' check (stage in ('upcoming','in_review','decided')),
  decision text check (decision in ('renew','renegotiate','replace','exit')), decision_reason text,
  decided_by uuid, decided_at timestamptz, review_pack jsonb,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, contract_id) references public.contracts(workspace_id, id) on delete cascade,
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade,
  foreign key (workspace_id, owner_id) references public.staff(workspace_id, id)
);

---------------------------------------------------------------------------------------------------
-- Procurement and spend
---------------------------------------------------------------------------------------------------
create table public.exchange_rates (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  currency char(3) not null, rate_to_base numeric(18,8) not null check (rate_to_base > 0), rate_date date not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, currency, rate_date)
);

create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  department_id uuid not null, fiscal_year int not null, amount numeric(18,2) not null check (amount >= 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, department_id, fiscal_year),
  foreign key (workspace_id, department_id) references public.departments(workspace_id, id) on delete cascade
);

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null,
  request_title text not null, amount numeric(18,2) not null check (amount >= 0), currency char(3) not null default 'USD',
  term_months int not null default 12, notes text, valid_until date, selected boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade
);

create table public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null, contract_id uuid, department_id uuid,
  number text not null, description text not null,
  status text not null default 'pending_approval' check (status in ('pending_approval','approved','rejected','closed')),
  total numeric(18,2) not null default 0, currency char(3) not null default 'USD',
  fx_rate numeric(18,8) not null default 1, fx_date date not null default current_date, base_total numeric(18,2) not null default 0,
  requested_by uuid not null, off_contract boolean not null default false, idempotency_key text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id), unique (workspace_id, number), unique (workspace_id, idempotency_key),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade,
  foreign key (workspace_id, contract_id) references public.contracts(workspace_id, id) on delete set null (contract_id),
  foreign key (workspace_id, requested_by) references public.staff(workspace_id, id)
);

create table public.purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  po_id uuid not null, description text not null,
  quantity numeric(12,2) not null check (quantity > 0), unit_price numeric(18,2) not null check (unit_price >= 0),
  amount numeric(18,2) generated always as (round(quantity * unit_price, 2)) stored,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, po_id) references public.purchase_orders(workspace_id, id) on delete cascade
);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null, po_id uuid,
  number text not null, amount numeric(18,2) not null check (amount >= 0), currency char(3) not null default 'USD',
  fx_rate numeric(18,8) not null default 1, fx_date date not null default current_date, base_amount numeric(18,2) not null,
  invoice_date date not null,
  status text not null default 'recorded' check (status in ('recorded','matched','flagged')),
  duplicate_suspected boolean not null default false, off_contract boolean not null default false,
  source text not null default 'manual' check (source in ('manual','import','simulation')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade,
  foreign key (workspace_id, po_id) references public.purchase_orders(workspace_id, id) on delete set null (po_id)
);

create table public.spend_records (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null, department_id uuid, category text not null,
  period date not null, amount numeric(18,2) not null, source text not null default 'invoice',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade,
  foreign key (workspace_id, department_id) references public.departments(workspace_id, id)
);
create index on public.spend_records (workspace_id, period);

create table public.savings_records (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null, title text not null,
  baseline numeric(18,2) not null, achieved numeric(18,2) not null,
  savings numeric(18,2) generated always as (baseline - achieved) stored,
  method text not null, recorded_on date not null default current_date,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade
);

---------------------------------------------------------------------------------------------------
-- Performance and monitoring
---------------------------------------------------------------------------------------------------
create table public.performance_reviews (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null, period date not null,
  quality int not null check (quality between 1 and 5), delivery int not null check (delivery between 1 and 5),
  support int not null check (support between 1 and 5), comment text, reviewer_id uuid,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade
);

create table public.sla_metrics (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null, metric text not null, period date not null,
  target numeric(12,3) not null, actual numeric(12,3) not null, breached boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade
);

create table public.incidents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null, title text not null, description text,
  severity text not null check (severity in ('low','medium','high','critical')),
  status text not null default 'open' check (status in ('open','resolved')), occurred_on date not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade
);

create table public.monitoring_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid,
  provider text not null, provider_event_id text not null,
  type text not null check (type in ('breach','rating_change','certificate_expiry','sanctions_hit','adverse_media','financial_downgrade','ownership_change','sla_breach')),
  severity text not null check (severity in ('low','medium','high','critical')),
  title text not null, detail text, payload jsonb not null default '{}',
  match_confidence numeric(4,3), match_status text not null default 'possible' check (match_status in ('confirmed','possible','dismissed','unmatched')),
  match_reason text,
  status text not null default 'received' check (status in ('received','processed','error')), error text,
  actions jsonb not null default '[]', simulated boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, provider, provider_event_id),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade
);

create table public.screening_matches (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid not null,
  list_name text not null, matched_name text not null, score numeric(4,3) not null,
  status text not null default 'possible' check (status in ('possible','confirmed','dismissed')),
  reason text, decided_by uuid, decided_at timestamptz, simulated boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade
);

---------------------------------------------------------------------------------------------------
-- Workflow
---------------------------------------------------------------------------------------------------
create table public.approval_policies (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  subject_type text not null check (subject_type in ('vendor_onboarding','risk_exception','purchase_order','renewal_decision','outbound_draft','score_override')),
  tiers text[] not null default '{}', min_amount numeric(18,2), sensitive_data_only boolean not null default false,
  steps jsonb not null, version int not null default 1, active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.approval_requests (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  subject_type text not null, subject_id uuid not null, vendor_id uuid,
  title text not null, requested_by uuid not null, amount numeric(18,2),
  status text not null default 'pending' check (status in ('pending','approved','approved_with_conditions','rejected','cancelled')),
  conditions text, policy_snapshot jsonb not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade,
  foreign key (workspace_id, requested_by) references public.staff(workspace_id, id)
);
create unique index approval_requests_one_pending on public.approval_requests (workspace_id, subject_type, subject_id) where status = 'pending';

create table public.approval_steps (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  request_id uuid not null, group_no int not null default 1, role text not null, label text not null,
  status text not null default 'waiting' check (status in ('waiting','pending','approved','rejected','skipped')),
  decided_by uuid, delegated_to uuid, comment text, due_date date, decided_at timestamptz, escalated_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, request_id) references public.approval_requests(workspace_id, id) on delete cascade,
  foreign key (workspace_id, decided_by) references public.staff(workspace_id, id),
  foreign key (workspace_id, delegated_to) references public.staff(workspace_id, id)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid,
  title text not null, description text,
  status text not null default 'open' check (status in ('open','done','cancelled')),
  priority text not null default 'medium' check (priority in ('low','medium','high','critical')),
  assignee_id uuid, assignee_role text, due_date date, link text,
  source text not null default 'manual' check (source in ('manual','system','ai','automation','monitoring')),
  dedupe_key text, escalated_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, dedupe_key),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade,
  foreign key (workspace_id, assignee_id) references public.staff(workspace_id, id)
);

create table public.automation_rules (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  name text not null,
  trigger text not null check (trigger in ('monitoring_event','evidence_expired','vendor_status_changed','finding_opened')),
  condition_field text, condition_value text,
  action text not null check (action in ('create_task','notify','start_assessment')),
  action_title text not null, action_role text not null default 'risk_analyst',
  enabled boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id)
);

create table public.automation_executions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  rule_id uuid not null, event_key text not null,
  status text not null check (status in ('succeeded','failed','blocked')), detail text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, rule_id, event_key),
  foreign key (workspace_id, rule_id) references public.automation_rules(workspace_id, id) on delete cascade
);

---------------------------------------------------------------------------------------------------
-- AI
---------------------------------------------------------------------------------------------------
create table public.ai_tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  agent text not null, kind text not null, prompt text,
  status text not null default 'completed' check (status in ('running','completed','failed','needs_approval')),
  provider text not null, model text, prompt_version text not null,
  answer text, citations jsonb not null default '[]', input jsonb not null default '{}', output jsonb not null default '{}',
  tokens int not null default 0, cost numeric(12,6) not null default 0, error text,
  created_by uuid, reviewer_id uuid, review_verdict text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id)
);

create table public.ai_actions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  task_id uuid not null, tool text not null, input jsonb not null default '{}', output jsonb,
  status text not null check (status in ('executed','blocked','pending_approval','failed','rejected')),
  level int not null, idempotency_key text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id), unique (workspace_id, idempotency_key),
  foreign key (workspace_id, task_id) references public.ai_tasks(workspace_id, id) on delete cascade
);

create table public.ai_approvals (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  action_id uuid not null unique, title text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected','failed')),
  requested_by uuid, decided_by uuid, decided_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, action_id) references public.ai_actions(workspace_id, id) on delete cascade
);

create table public.ai_policies (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  agent text not null check (agent in ('any','intake','assessment','contract','monitoring','analytics')),
  vendor_tier text not null default 'any' check (vendor_tier in ('any','critical','high','medium','low')),
  action_category text not null check (action_category in ('classification','extraction','reminder','report','task','scoring','triage')),
  level int not null check (level between 1 and 4), confidence_threshold numeric(4,3) not null default 0.700,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, agent, vendor_tier, action_category)
);

create table public.ai_memories (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null, content text not null, source text not null default 'staff', expires_on date,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.knowledge_documents (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  title text not null, kind text not null default 'policy' check (kind in ('policy','risk_appetite','playbook','decision','document')),
  content text not null, retention_until date,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id)
);

create table public.knowledge_chunks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  document_id uuid not null, position int not null, content text not null,
  embedding extensions.vector(1536),
  search tsvector generated always as (to_tsvector('english', content)) stored,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  foreign key (workspace_id, document_id) references public.knowledge_documents(workspace_id, id) on delete cascade
);
create index on public.knowledge_chunks using gin (search);

create table public.drafts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  vendor_id uuid, renewal_id uuid,
  kind text not null check (kind in ('remediation_request','renegotiation_brief','renewal_notice','termination_notice','vendor_comparison','board_report','audit_pack')),
  title text not null, body text not null, citations jsonb not null default '[]',
  status text not null default 'draft' check (status in ('draft','pending_approval','approved','rejected','sent_simulated')),
  ai_generated boolean not null default true, created_by uuid not null, approved_by uuid, sent_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, vendor_id) references public.vendors(workspace_id, id) on delete cascade
);

---------------------------------------------------------------------------------------------------
-- Platform
---------------------------------------------------------------------------------------------------
create table public.integration_accounts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  adapter text not null check (adapter in ('screening','ratings','company_data','spend','signature','notification','ai')),
  mode text not null default 'simulation' check (mode in ('simulation','disconnected')),
  last_health_at timestamptz, last_error text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, adapter)
);

create table public.audit_events (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  actor_staff_id uuid, actor_name text, actor_role text,
  actor_kind text not null default 'system' check (actor_kind in ('human','ai','vendor','system')),
  action text not null, record_type text not null, record_id uuid,
  before jsonb, after jsonb, reason text,
  created_at timestamptz not null default now()
);
create index on public.audit_events (workspace_id, created_at desc);
create index on public.audit_events (record_id);

create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  provider text not null, event_id text not null,
  status text not null check (status in ('processed','duplicate','failed')), error text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.idempotency_keys (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  key text not null, response jsonb,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key (workspace_id, key)
);

create table public.outbox_jobs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  kind text not null, payload jsonb not null default '{}',
  status text not null default 'queued' check (status in ('queued','running','done','failed')),
  attempts int not null default 0, max_attempts int not null default 3, last_error text,
  run_after timestamptz not null default now(), dedupe_key text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, dedupe_key)
);

create table public.notification_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  recipient_id uuid, recipient_role text,
  title text not null, body text, link text, read_at timestamptz,
  delivery text not null default 'in_app' check (delivery in ('in_app','simulated_email')),
  dedupe_key text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (workspace_id, dedupe_key)
);

create table public.subscription_records (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null unique references public.workspaces(id) on delete cascade,
  plan text not null default 'demo', status text not null default 'active',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

create table public.saved_views (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  resource text not null, name text not null, params text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);

---------------------------------------------------------------------------------------------------
-- Security functions
---------------------------------------------------------------------------------------------------
create function private.header(name text) returns text language sql stable as $$
  select nullif(current_setting('request.headers', true), '')::json ->> name
$$;

-- True only for requests made by our server, which alone holds the key behind x-app-key.
create function private.from_app() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from private.config
    where key = 'app_key_sha256'
      and value = encode(extensions.digest(coalesce(private.header('x-app-key'), ''), 'sha256'), 'hex'))
$$;

-- Set once by the operator: select private.set_app_key('<APP_SERVER_KEY>');
create function private.set_app_key(secret text) returns void language sql security definer set search_path = '' as $$
  insert into private.config (key, value)
  values ('app_key_sha256', encode(extensions.digest(secret, 'sha256'), 'hex'))
  on conflict (key) do update set value = excluded.value
$$;

create function private.my_workspaces() returns setof uuid language sql stable security definer set search_path = '' as $$
  select workspace_id from public.workspace_members where user_id = auth.uid()
  union
  select id from public.workspaces where owner_user_id = auth.uid()
$$;

-- Workspaces where the acting staff member holds one of `roles`. The server's own business
-- operations (x-system, valid only with the app key) may read the whole workspace.
create function private.role_workspaces(roles text[]) returns setof uuid language sql stable security definer set search_path = '' as $$
  select m.workspace_id from public.workspace_members m
  join public.staff s on s.id = m.active_staff_id
  where m.user_id = auth.uid() and s.role = any (roles)
  union
  select workspace_id from public.workspace_members
  where user_id = auth.uid() and private.header('x-system') = '1' and private.from_app()
$$;

create function private.my_staff_ids() returns setof uuid language sql stable security definer set search_path = '' as $$
  select active_staff_id from public.workspace_members where user_id = auth.uid() and active_staff_id is not null
$$;

create function private.upload_granted(object_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.upload_grants where path = object_name and expires_at > now())
$$;

create function private.under_quota(ws text) returns boolean language sql stable security definer set search_path = '' as $$
  select count(*) < 40 from storage.objects where bucket_id = 'documents' and name like ws || '/%'
$$;

---------------------------------------------------------------------------------------------------
-- Integrity triggers
---------------------------------------------------------------------------------------------------
create function private.touch() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create function private.purging() returns boolean language sql stable as $$
  select coalesce(current_setting('app.purging', true), '') = 'on'
$$;

create function private.append_only() returns trigger language plpgsql as $$
begin
  if private.purging() then return coalesce(new, old); end if;
  raise exception '% is append-only', tg_table_name using errcode = 'check_violation';
end $$;

-- Published questionnaire versions never change.
create function private.published_is_immutable() returns trigger language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  if private.purging() then return coalesce(new, old); end if;
  if tg_table_name = 'questionnaire_versions' then
    if old.status = 'published' then raise exception 'A published questionnaire version is immutable' using errcode = 'check_violation'; end if;
  else
    v := case when tg_op = 'INSERT' then new.version_id else old.version_id end;
    if exists (select 1 from public.questionnaire_versions where id = v and status = 'published') then
      raise exception 'Questions of a published version are immutable' using errcode = 'check_violation';
    end if;
  end if;
  return coalesce(new, old);
end $$;

-- Segregation of duties: nobody decides a request they raised.
create function private.separate_duties() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.decided_by is not null and new.decided_by = (select requested_by from public.approval_requests where id = new.request_id) then
    raise exception 'You cannot approve your own request' using errcode = 'check_violation';
  end if;
  return new;
end $$;

-- One audit writer for every material change. Actor and reason come from server request headers.
create function private.audit() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) - 'pages' - 'inputs' - 'breakdown' - 'token_hash' - 'search' - 'embedding' end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) - 'pages' - 'inputs' - 'breakdown' - 'token_hash' - 'search' - 'embedding' end;
  trusted boolean := private.from_app();
  noise text[] := array['updated_at','last_used_at','use_count','needs_rescore'];
  actor uuid;
  ws uuid;
  why text;
begin
  if private.purging() then return null; end if;
  -- Knowledge and memory text is kept as a fingerprint only: the log cannot be edited, and deleting must erase.
  if o ? 'content' and tg_table_name in ('knowledge_documents', 'knowledge_chunks', 'ai_memories') then o := o || jsonb_build_object('content', 'redacted:' || md5(o ->> 'content')); end if;
  if n ? 'content' and tg_table_name in ('knowledge_documents', 'knowledge_chunks', 'ai_memories') then n := n || jsonb_build_object('content', 'redacted:' || md5(n ->> 'content')); end if;
  if trusted and private.header('x-seed') = '1' then return null; end if;
  if tg_op = 'UPDATE' and (o - noise) = (n - noise) then return null; end if;
  ws := coalesce(n ->> 'workspace_id', o ->> 'workspace_id', case when tg_table_name = 'workspaces' then coalesce(n ->> 'id', o ->> 'id') end)::uuid;
  if not exists (select 1 from public.workspaces where id = ws) then return null; end if;
  if trusted then actor := nullif(private.header('x-actor'), '')::uuid; end if;
  begin
    why := convert_from(decode(private.header('x-reason'), 'base64'), 'utf8');
  exception when others then why := null;
  end;
  insert into public.audit_events (workspace_id, actor_staff_id, actor_name, actor_role, actor_kind, action, record_type, record_id, before, after, reason)
  select ws, actor, s.name, s.role,
    coalesce(nullif(current_setting('app.actor_kind', true), ''), case when trusted then private.header('x-actor-kind') end, 'system'),
    lower(tg_op), tg_table_name, coalesce(n ->> 'id', o ->> 'id')::uuid, o, n, why
  from (select 1) x left join public.staff s on s.id = actor and s.workspace_id = ws;
  return null;
end $$;

---------------------------------------------------------------------------------------------------
-- Row Level Security: one rule table, applied to every tenant table
---------------------------------------------------------------------------------------------------
do $$
declare
  everyone text := $q$array['owner','procurement','risk_analyst','compliance','legal','finance','approver','requester']$q$;
  internal text := $q$array['owner','procurement','risk_analyst','compliance','legal','finance','approver']$q$;
  money text := $q$array['owner','procurement','finance','approver','risk_analyst']$q$;
  t record;
  using_sql text;
begin
  for t in select c.relname as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind = 'r' loop
    execute format('alter table public.%I enable row level security', t.name);
    -- Table privileges stay with the role; RLS decides which rows.
    execute format('revoke all on public.%I from anon, authenticated', t.name);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t.name);

    if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = t.name and column_name = 'updated_at') then
      execute format('create trigger touch before update on public.%I for each row execute function private.touch()', t.name);
    end if;
    if t.name not in ('audit_events','notification_events','outbox_jobs','knowledge_chunks','saved_views','idempotency_keys','webhook_events','profiles','workspace_members') then
      execute format('create trigger audit after insert or update or delete on public.%I for each row execute function private.audit()', t.name);
    end if;

    if t.name in ('profiles', 'workspaces', 'workspace_members') then continue; end if;

    using_sql := case
      when t.name in ('departments','staff','organization_profiles','industry_configurations','vendors','vendor_contacts','vendor_services','vendor_status_history','approval_policies','saved_views')
        then format('workspace_id in (select private.role_workspaces(%s))', everyone)
      when t.name in ('budgets','quotes','purchase_orders','purchase_order_items','invoices','spend_records','savings_records','exchange_rates')
        then format('workspace_id in (select private.role_workspaces(%s))', money)
      when t.name in ('intake_requests','approval_requests') then format('workspace_id in (select private.role_workspaces(%s)) or requested_by in (select private.my_staff_ids())', internal)
      when t.name = 'tasks' then format('workspace_id in (select private.role_workspaces(%s)) or assignee_id in (select private.my_staff_ids())', internal)
      when t.name = 'notification_events' then format('workspace_id in (select private.role_workspaces(%s)) or recipient_id in (select private.my_staff_ids())', internal)
      else format('workspace_id in (select private.role_workspaces(%s))', internal)
    end;

    execute format('create policy read on public.%I for select to authenticated using (%s)', t.name, using_sql);
    execute format('create policy ins on public.%I for insert to authenticated with check (private.from_app() and workspace_id in (select private.my_workspaces()))', t.name);
    if t.name not in ('audit_events', 'risk_scores', 'vendor_status_history') then
      execute format('create policy upd on public.%I for update to authenticated using (private.from_app() and workspace_id in (select private.my_workspaces())) with check (private.from_app() and workspace_id in (select private.my_workspaces()))', t.name);
      execute format('create policy del on public.%I for delete to authenticated using (private.from_app() and workspace_id in (select private.my_workspaces()))', t.name);
    end if;
  end loop;
end $$;

create policy read on public.profiles for select to authenticated using (user_id = (select auth.uid()));
create policy ins on public.profiles for insert to authenticated with check (private.from_app() and user_id = (select auth.uid()));
create policy upd on public.profiles for update to authenticated using (private.from_app() and user_id = (select auth.uid()));

create policy read on public.workspaces for select to authenticated using (owner_user_id = (select auth.uid()));
create policy ins on public.workspaces for insert to authenticated with check (private.from_app() and owner_user_id = (select auth.uid()));
create policy upd on public.workspaces for update to authenticated using (private.from_app() and owner_user_id = (select auth.uid())) with check (private.from_app() and owner_user_id = (select auth.uid()));

create policy read on public.workspace_members for select to authenticated using (user_id = (select auth.uid()));
create policy ins on public.workspace_members for insert to authenticated
  with check (private.from_app() and user_id = (select auth.uid()) and workspace_id in (select id from public.workspaces where owner_user_id = (select auth.uid())));
create policy upd on public.workspace_members for update to authenticated
  using (private.from_app() and user_id = (select auth.uid()))
  with check (private.from_app() and user_id = (select auth.uid()) and workspace_id in (select id from public.workspaces where owner_user_id = (select auth.uid())));

create trigger append_only before update or delete on public.audit_events for each row execute function private.append_only();
create trigger append_only before update or delete on public.risk_scores for each row execute function private.append_only();
create trigger immutable before update or delete on public.questionnaire_versions for each row execute function private.published_is_immutable();
create trigger immutable before insert or update or delete on public.questions for each row execute function private.published_is_immutable();
-- A factor value backed by evidence can never outlive that evidence.
create function private.cap_factor_expiry() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.evidence_id is not null then
    new.expires_at := least(new.expires_at, (select expires_at from public.evidence_documents where id = new.evidence_id));
  end if;
  return new;
end $$;
create trigger cap_expiry before insert or update on public.risk_factor_values for each row execute function private.cap_factor_expiry();

create trigger separate_duties before insert or update on public.approval_steps for each row execute function private.separate_duties();

revoke all on all functions in schema private from public;
grant usage on schema private to anon, authenticated;
grant execute on function private.header(text), private.from_app(), private.my_workspaces(), private.role_workspaces(text[]), private.my_staff_ids(), private.upload_granted(text), private.under_quota(text), private.purging() to anon, authenticated;

---------------------------------------------------------------------------------------------------
-- Views (security_invoker: the caller's RLS applies)
---------------------------------------------------------------------------------------------------
create view public.vendor_overview with (security_invoker = true) as
select v.*, s.score, s.level, s.computed_at as scored_at, st.name as owner_name,
  (select count(*) from public.findings f where f.vendor_id = v.id and f.status in ('open','remediation')) as open_findings
from public.vendors v
left join lateral (select score, level, computed_at from public.risk_scores r where r.vendor_id = v.id order by computed_at desc limit 1) s on true
left join public.staff st on st.id = v.business_owner_id;
revoke all on public.vendor_overview from anon, authenticated;
grant select on public.vendor_overview to authenticated;

---------------------------------------------------------------------------------------------------
-- Transactional operations (security invoker: RLS still applies)
---------------------------------------------------------------------------------------------------
create function public.transition_vendor(p_vendor uuid, p_from text, p_to text, p_reason text, p_staff uuid)
returns void language plpgsql as $$
declare ws uuid;
begin
  update public.vendors set status = p_to, stage_entered_at = now(), stage_due_date = current_date + 14
  where id = p_vendor and status = p_from returning workspace_id into ws;
  if ws is null then raise exception 'The vendor is no longer in the % stage. Reload and try again.', p_from using errcode = 'serialization_failure'; end if;
  insert into public.vendor_status_history (workspace_id, vendor_id, from_status, to_status, reason, changed_by)
  values (ws, p_vendor, p_from, p_to, p_reason, p_staff);
end $$;

-- Decides one step, then opens the next group or closes the request. Returns the request status.
create function public.decide_approval_step(p_step uuid, p_approve boolean, p_staff uuid, p_comment text, p_conditions text)
returns text language plpgsql as $$
declare
  s public.approval_steps;
  r public.approval_requests;
  next_group int;
  result text := 'pending';
begin
  select * into s from public.approval_steps where id = p_step for update;
  if s.id is null then raise exception 'Approval step not found' using errcode = 'no_data_found'; end if;
  select * into r from public.approval_requests where id = s.request_id for update;
  if r.status <> 'pending' or s.status <> 'pending' then raise exception 'This step was already decided' using errcode = 'serialization_failure'; end if;

  update public.approval_steps set status = case when p_approve then 'approved' else 'rejected' end,
    decided_by = p_staff, comment = p_comment, decided_at = now() where id = p_step;
  if nullif(p_conditions, '') is not null then
    update public.approval_requests set conditions = concat_ws(E'\n', conditions, p_conditions) where id = r.id returning * into r;
  end if;

  if not p_approve then
    update public.approval_steps set status = 'skipped' where request_id = r.id and status in ('waiting','pending');
    result := 'rejected';
  elsif not exists (select 1 from public.approval_steps where request_id = r.id and group_no = s.group_no and status = 'pending') then
    select min(group_no) into next_group from public.approval_steps where request_id = r.id and status = 'waiting';
    if next_group is null then
      result := case when r.conditions is null then 'approved' else 'approved_with_conditions' end;
    else
      update public.approval_steps set status = 'pending' where request_id = r.id and group_no = next_group;
    end if;
  end if;
  if result <> 'pending' then
    update public.approval_requests set status = result where id = r.id;
    perform public.apply_approval(r.id, result, p_staff, p_comment);
  end if;
  return result;
end $$;

-- What each outcome does to its subject. Reached only through decide_approval_step.
create function public.apply_approval(p_request uuid, p_status text, p_staff uuid, p_comment text)
returns void language plpgsql as $$
declare
  r public.approval_requests;
  ok boolean := p_status <> 'rejected';
  finding uuid;
  vendor uuid;
begin
  select * into r from public.approval_requests where id = p_request;
  if r.status = 'pending' or r.status <> p_status then raise exception 'This request has not been decided' using errcode = 'check_violation'; end if;
  if r.subject_type = 'vendor_onboarding' then
    perform public.transition_vendor(r.subject_id, 'pending_approval', p_status, coalesce(nullif(p_comment, ''), 'Onboarding ' || p_status), p_staff);
    update public.intake_requests set status = case when ok then 'approved' else 'rejected' end, decision_reason = p_comment
    where vendor_id = r.subject_id and status = 'in_progress';
  elsif r.subject_type = 'risk_exception' then
    update public.risk_exceptions set status = case when ok then 'accepted' else 'rejected' end, accepted_by = p_staff
    where id = r.subject_id and status = 'requested' returning finding_id, vendor_id into finding, vendor;
    if ok then update public.findings set status = 'accepted' where id = finding; end if;
    update public.vendors set needs_rescore = true where id = vendor;
  elsif r.subject_type = 'purchase_order' then
    update public.purchase_orders set status = case when ok then 'approved' else 'rejected' end where id = r.subject_id;
  elsif r.subject_type = 'renewal_decision' then
    update public.renewals set stage = case when ok then 'decided' else 'in_review' end,
      decision = case when ok then decision end, decided_by = case when ok then p_staff end, decided_at = case when ok then now() end
    where id = r.subject_id;
  elsif r.subject_type = 'outbound_draft' then
    update public.drafts set status = case when ok then 'approved' else 'rejected' end, approved_by = p_staff where id = r.subject_id;
  elsif r.subject_type = 'score_override' then
    update public.score_overrides set status = case when ok then 'approved' else 'rejected' end, approved_by = p_staff
    where id = r.subject_id and status = 'requested' returning vendor_id into vendor;
    update public.vendors set needs_rescore = true where id = vendor;
  end if;
end $$;

-- Request and steps together; a second pending request for the same subject returns the first.
create function public.open_approval(p_request jsonb, p_steps jsonb)
returns uuid language plpgsql as $$
declare
  ws uuid := (p_request ->> 'workspace_id')::uuid;
  id_ uuid;
begin
  select id into id_ from public.approval_requests
  where workspace_id = ws and subject_type = p_request ->> 'subject_type' and subject_id = (p_request ->> 'subject_id')::uuid and status = 'pending';
  if id_ is not null then return id_; end if;
  insert into public.approval_requests (workspace_id, subject_type, subject_id, vendor_id, title, requested_by, amount, policy_snapshot)
  values (ws, p_request ->> 'subject_type', (p_request ->> 'subject_id')::uuid, (p_request ->> 'vendor_id')::uuid, p_request ->> 'title',
    (p_request ->> 'requested_by')::uuid, (p_request ->> 'amount')::numeric, p_request -> 'policy_snapshot')
  returning id into id_;
  insert into public.approval_steps (workspace_id, request_id, group_no, role, label, status, due_date)
  select ws, id_, (s ->> 'group_no')::int, s ->> 'role', s ->> 'label', s ->> 'status', (s ->> 'due_date')::date
  from jsonb_array_elements(p_steps) s;
  return id_;
end $$;

-- Header and lines in one transaction; replaying the idempotency key returns the first order.
create function public.create_purchase_order(p_header jsonb, p_items jsonb)
returns uuid language plpgsql as $$
declare
  ws uuid := (p_header ->> 'workspace_id')::uuid;
  po uuid;
  line_total numeric(18,2);
  rate numeric(18,8) := coalesce((p_header ->> 'fx_rate')::numeric, 1);
begin
  perform pg_advisory_xact_lock(hashtext('po:' || ws::text));
  select id into po from public.purchase_orders where workspace_id = ws and idempotency_key = p_header ->> 'idempotency_key';
  if po is not null then return po; end if;
  select sum(round((i ->> 'quantity')::numeric * (i ->> 'unit_price')::numeric, 2)) into line_total from jsonb_array_elements(p_items) i;
  if line_total is null then raise exception 'A purchase order needs at least one line' using errcode = 'check_violation'; end if;
  insert into public.purchase_orders (workspace_id, vendor_id, contract_id, department_id, number, description, total, currency, fx_rate, base_total, requested_by, off_contract, idempotency_key)
  values (ws, (p_header ->> 'vendor_id')::uuid, nullif(p_header ->> 'contract_id', '')::uuid, nullif(p_header ->> 'department_id', '')::uuid,
    'PO-' || lpad(((select count(*) from public.purchase_orders where workspace_id = ws) + 1001)::text, 5, '0'),
    p_header ->> 'description', line_total, p_header ->> 'currency', rate, round(line_total * rate, 2),
    (p_header ->> 'requested_by')::uuid, coalesce((p_header ->> 'off_contract')::boolean, false), p_header ->> 'idempotency_key')
  returning id into po;
  insert into public.purchase_order_items (workspace_id, po_id, description, quantity, unit_price)
  select ws, po, i ->> 'description', (i ->> 'quantity')::numeric, (i ->> 'unit_price')::numeric from jsonb_array_elements(p_items) i;
  return po;
end $$;

create function public.claim_jobs(p_workspace uuid, p_limit int)
returns setof public.outbox_jobs language sql as $$
  update public.outbox_jobs set status = 'running', attempts = attempts + 1
  where id in (
    select id from public.outbox_jobs
    where workspace_id = p_workspace and attempts < max_attempts and run_after <= now()
      -- a job left running by a timed-out function is retried after five minutes
      and (status in ('queued','failed') or (status = 'running' and updated_at < now() - interval '5 minutes'))
    order by created_at limit p_limit for update skip locked)
  returning *
$$;

-- Date-driven checks. Idempotent: every effect has a dedupe key. Cron passes null for all workspaces.
create function public.run_scheduled_checks(p_workspace uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare expired int; alerts int; overdue int; escalated int;
begin
  if not private.from_app() then raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  if p_workspace is not null and p_workspace not in (select private.my_workspaces()) then
    raise exception 'not allowed' using errcode = 'insufficient_privilege';
  end if;

  with gone as (
    update public.evidence_documents e set status = 'expired'
    where (p_workspace is null or e.workspace_id = p_workspace) and e.status = 'valid' and e.expires_at < current_date
    returning e.*),
  flagged as (
    update public.vendors v set needs_rescore = true where v.id in (select vendor_id from gone) returning v.id),
  t as (
    insert into public.tasks (workspace_id, vendor_id, title, priority, assignee_role, due_date, source, link, dedupe_key)
    select workspace_id, vendor_id, 'Renew expired evidence: ' || title, 'high', 'compliance', current_date + 14, 'system', '/app/evidence/' || id, 'evidence-expired:' || id from gone
    on conflict do nothing)
  select count(*) into expired from gone;

  update public.risk_exceptions e set status = 'expired'
  where (p_workspace is null or e.workspace_id = p_workspace) and e.status = 'accepted' and e.expires_at < current_date;
  update public.findings f set status = 'open'
  where (p_workspace is null or f.workspace_id = p_workspace) and f.status = 'accepted'
    and not exists (select 1 from public.risk_exceptions e where e.finding_id = f.id and e.status = 'accepted')
    and exists (select 1 from public.risk_exceptions e where e.finding_id = f.id and e.status = 'expired');
  with lapsed as (
    update public.score_overrides o set status = 'expired'
    where (p_workspace is null or o.workspace_id = p_workspace) and o.status = 'approved' and o.expires_at < current_date
    returning o.vendor_id)
  update public.vendors v set needs_rescore = true where v.id in (select vendor_id from lapsed);

  -- Only the tightest threshold already crossed fires, so a new contract does not raise every alert at once.
  with due as (
    select r.*, (select min(d) from unnest(w.alert_days) d where r.notice_deadline - current_date <= d) as threshold, c.title
    from public.renewals r
    join public.workspaces w on w.id = r.workspace_id
    join public.contracts c on c.id = r.contract_id
    where (p_workspace is null or r.workspace_id = p_workspace) and r.stage <> 'decided' and r.notice_deadline >= current_date),
  n as (
    insert into public.notification_events (workspace_id, recipient_id, recipient_role, title, body, link, dedupe_key, delivery)
    select workspace_id, owner_id, case when owner_id is null then 'procurement' end, 'Notice deadline in ' || (notice_deadline - current_date) || ' days: ' || title,
      'Cancel or renegotiate by ' || notice_deadline || case when auto_renewal then '. The contract renews automatically.' else '.' end,
      '/app/renewals/' || id, 'renewal:' || id || ':' || threshold, 'simulated_email'
    from due where threshold is not null
    on conflict do nothing returning 1),
  t as (
    insert into public.tasks (workspace_id, vendor_id, title, priority, assignee_id, assignee_role, due_date, source, link, dedupe_key)
    select workspace_id, vendor_id, 'Decide renewal: ' || title, case when threshold <= 60 then 'critical' else 'medium' end, owner_id, 'procurement', notice_deadline, 'system', '/app/renewals/' || id, 'renewal:' || id
    from due where threshold is not null
    on conflict do nothing)
  select count(*) into alerts from n;

  with n as (
    insert into public.notification_events (workspace_id, recipient_role, title, link, dedupe_key, delivery)
    select workspace_id, 'procurement', 'Questionnaire overdue: ' || title, '/app/questionnaires/' || id, 'overdue:' || id || ':' || due_date, 'simulated_email'
    from public.questionnaire_assignments
    where (p_workspace is null or workspace_id = p_workspace) and status in ('sent','in_progress','clarification') and due_date < current_date
    on conflict do nothing returning 1)
  select count(*) into overdue from n;

  with late as (
    update public.tasks set escalated_at = now()
    where (p_workspace is null or workspace_id = p_workspace) and status = 'open' and escalated_at is null and due_date < current_date - 7
    returning *),
  n as (
    insert into public.notification_events (workspace_id, recipient_role, title, link, dedupe_key)
    select workspace_id, 'owner', 'Escalated overdue task: ' || title, link, 'escalate:' || id from late
    on conflict do nothing returning 1)
  select count(*) into escalated from n;

  return jsonb_build_object('evidence_expired', expired, 'renewal_alerts', alerts, 'overdue_questionnaires', overdue, 'escalated', escalated);
end $$;

---------------------------------------------------------------------------------------------------
-- Abuse controls
---------------------------------------------------------------------------------------------------
create function public.hit_rate_limit(p_key text, p_max int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  n int;
begin
  if not private.from_app() then raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  insert into private.rate_limits (key, window_start) values (p_key, w)
  on conflict (key, window_start) do update set hits = private.rate_limits.hits + 1
  returning hits into n;
  return n <= p_max;
end $$;

-- Adds `p_cost` to today's global AI spend and returns the new total.
create function public.ai_spend_today(p_cost numeric default 0)
returns numeric language plpgsql security definer set search_path = '' as $$
declare total numeric;
begin
  if not private.from_app() then raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  insert into private.ai_spend (day, cost) values (current_date, greatest(p_cost, 0))
  on conflict (day) do update set cost = private.ai_spend.cost + greatest(p_cost, 0)
  returning cost into total;
  return total;
end $$;

-- Deletes anonymous users (and by cascade their workspaces) idle for p_days. Returns their file paths.
create function public.purge_abandoned(p_days int default 30)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare files jsonb; users int; stale uuid[];
begin
  if not private.from_app() then raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  perform set_config('app.purging', 'on', true);
  select coalesce(array_agg(u.id), '{}') into stale
    from auth.users u left join public.profiles p on p.user_id = u.id
    where u.is_anonymous and coalesce(p.last_seen_at, u.created_at) < now() - make_interval(days => greatest(p_days, 7));
  select coalesce(jsonb_agg(o.name), '[]') into files from storage.objects o
  where o.bucket_id = 'documents' and split_part(o.name, '/', 1) in (
    select id::text from public.workspaces where owner_user_id = any (stale) or (status = 'archived' and updated_at < now() - interval '1 day'));
  delete from public.workspaces where owner_user_id = any (stale);
  delete from auth.users where id = any (stale);
  get diagnostics users = row_count;
  -- Workspaces replaced by a demo reset.
  delete from public.workspaces where status = 'archived' and updated_at < now() - interval '1 day';
  delete from private.rate_limits where window_start < now() - interval '2 days';
  delete from private.upload_grants where expires_at < now();
  return jsonb_build_object('users_removed', users, 'files', files);
end $$;

-- A visitor erases everything about their own session. Returns their file paths for removal.
create function public.delete_my_data() returns jsonb language plpgsql security definer set search_path = '' as $$
declare files jsonb; me uuid := auth.uid();
begin
  if not private.from_app() or me is null then raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  perform set_config('app.purging', 'on', true);
  select coalesce(jsonb_agg(o.name), '[]') into files from storage.objects o
  where o.bucket_id = 'documents' and split_part(o.name, '/', 1) in (select id::text from public.workspaces where owner_user_id = me);
  delete from public.workspaces where owner_user_id = me;
  delete from auth.users where id = me and is_anonymous;
  return files;
end $$;

---------------------------------------------------------------------------------------------------
-- Vendor portal: the link token is the only capability, and only vendor-safe fields leave.
---------------------------------------------------------------------------------------------------
create function private.portal_link(p_token text) returns public.portal_links
language plpgsql security definer set search_path = '' as $$
declare l public.portal_links;
begin
  if not private.from_app() then raise exception 'not allowed' using errcode = 'insufficient_privilege'; end if;
  select * into l from public.portal_links
  where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and revoked_at is null and expires_at > now();
  if l.id is null then raise exception 'This link is invalid, expired or revoked.' using errcode = 'no_data_found'; end if;
  if not public.hit_rate_limit('portal:' || l.id, 120, 60) then raise exception 'Too many requests. Wait a minute.' using errcode = 'program_limit_exceeded'; end if;
  perform set_config('app.actor_kind', 'vendor', true);
  update public.portal_links set last_used_at = now(), use_count = use_count + 1 where id = l.id;
  return l;
end $$;

create function public.portal_view(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare l public.portal_links := private.portal_link(p_token);
begin
  return jsonb_build_object(
    'vendor', (select name from public.vendors where id = l.vendor_id),
    'buyer', (select name from public.workspaces where id = l.workspace_id),
    'expires_at', l.expires_at,
    'assignments', coalesce((select jsonb_agg(jsonb_build_object(
      'id', a.id, 'title', a.title, 'status', a.status, 'due_date', a.due_date,
      'questions', (select coalesce(jsonb_agg(jsonb_build_object(
          'id', q.id, 'key', q.key, 'section', q.section, 'text', q.text, 'type', q.type, 'options', q.options,
          'required', q.required, 'condition', q.condition, 'evidence_type', q.evidence_type,
          'value', (select value from public.answers x where x.assignment_id = a.id and x.question_id = q.id)) order by q.position), '[]')
        from public.questions q where q.version_id = a.version_id),
      'comments', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'question_id', c.question_id, 'author_kind', c.author_kind, 'author_name', c.author_name, 'body', c.body, 'created_at', c.created_at) order by c.created_at), '[]')
        from public.comments c where c.assignment_id = a.id),
      'files', (select coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'title', e.title, 'question_id', e.question_id, 'processing_status', e.processing_status, 'created_at', e.created_at) order by e.created_at), '[]')
        from public.evidence_documents e where e.assignment_id = a.id and e.uploaded_by = 'vendor')
      ) order by a.created_at desc) from public.questionnaire_assignments a where a.vendor_id = l.vendor_id), '[]'));
end $$;

create function private.portal_assignment(l public.portal_links, p_assignment uuid) returns public.questionnaire_assignments
language plpgsql security definer set search_path = '' as $$
declare a public.questionnaire_assignments;
begin
  select * into a from public.questionnaire_assignments where id = p_assignment and vendor_id = l.vendor_id and workspace_id = l.workspace_id for update;
  if a.id is null then raise exception 'Questionnaire not found.' using errcode = 'no_data_found'; end if;
  return a;
end $$;

create function public.portal_save(p_token text, p_assignment uuid, p_answers jsonb, p_submit boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  l public.portal_links := private.portal_link(p_token);
  a public.questionnaire_assignments := private.portal_assignment(l, p_assignment);
  missing int;
begin
  if a.status in ('submitted','accepted') then raise exception 'This questionnaire is already submitted.' using errcode = 'check_violation'; end if;
  insert into public.answers (workspace_id, assignment_id, question_id, value)
  select l.workspace_id, a.id, q.id, left(e.value, 4000)
  from jsonb_each_text(p_answers) e join public.questions q on q.id = e.key::uuid and q.version_id = a.version_id
  on conflict (assignment_id, question_id) do update set value = excluded.value;

  if p_submit then
    select count(*) into missing from public.questions q
    where q.version_id = a.version_id and q.required
      and (q.condition is null or exists (select 1 from public.questions p join public.answers x on x.question_id = p.id and x.assignment_id = a.id
             where p.version_id = a.version_id and p.key = q.condition ->> 'key' and x.value = q.condition ->> 'equals'))
      and not exists (select 1 from public.answers x where x.assignment_id = a.id and x.question_id = q.id and nullif(trim(x.value), '') is not null);
    if missing > 0 then raise exception '% required question(s) are still unanswered.', missing using errcode = 'check_violation'; end if;
    update public.questionnaire_assignments set status = 'submitted', submitted_at = now() where id = a.id;
    insert into public.tasks (workspace_id, vendor_id, title, assignee_role, due_date, source, link, dedupe_key)
    values (l.workspace_id, l.vendor_id, 'Review submitted questionnaire: ' || a.title, 'risk_analyst', current_date + 5, 'system', '/app/questionnaires/' || a.id, 'review:' || a.id)
    on conflict (workspace_id, dedupe_key) do update set status = 'open', due_date = current_date + 5;
  else
    update public.questionnaire_assignments set status = 'in_progress' where id = a.id and status = 'sent';
  end if;
end $$;

create function public.portal_comment(p_token text, p_assignment uuid, p_question uuid, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  l public.portal_links := private.portal_link(p_token);
  a public.questionnaire_assignments := private.portal_assignment(l, p_assignment);
begin
  insert into public.comments (workspace_id, assignment_id, question_id, author_kind, author_name, body)
  values (l.workspace_id, a.id, p_question, 'vendor', (select name from public.vendors where id = l.vendor_id), p_body);
end $$;

-- Grants a ten-minute upload to one random path. The bucket enforces size and type.
create function public.portal_upload_path(p_token text, p_assignment uuid, p_extension text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  l public.portal_links := private.portal_link(p_token);
  a public.questionnaire_assignments := private.portal_assignment(l, p_assignment);
  p text;
begin
  if a.status in ('submitted','accepted') then raise exception 'This questionnaire is already submitted.' using errcode = 'check_violation'; end if;
  if not public.hit_rate_limit('portal-upload:' || l.id, 15, 86400) then raise exception 'Upload limit reached for today.' using errcode = 'program_limit_exceeded'; end if;
  if not private.under_quota(l.workspace_id::text) then raise exception 'The file quota is full.' using errcode = 'program_limit_exceeded'; end if;
  p := l.workspace_id || '/vendor/' || l.vendor_id || '/' || gen_random_uuid() || '.' || regexp_replace(lower(p_extension), '[^a-z]', '', 'g');
  insert into private.upload_grants (path, expires_at) values (p, now() + interval '10 minutes');
  return p;
end $$;

create function public.portal_upload_done(p_token text, p_assignment uuid, p_question uuid, p_path text, p_file_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  l public.portal_links := private.portal_link(p_token);
  a public.questionnaire_assignments := private.portal_assignment(l, p_assignment);
  o record;
  doc uuid;
  kind text;
begin
  if p_path not like l.workspace_id || '/vendor/' || l.vendor_id || '/%' then raise exception 'Unknown upload.' using errcode = 'no_data_found'; end if;
  select (metadata ->> 'size')::int as size, metadata ->> 'mimetype' as mime into o from storage.objects where bucket_id = 'documents' and name = p_path;
  if not found then raise exception 'The file did not arrive. Upload it again.' using errcode = 'no_data_found'; end if;
  select evidence_type into kind from public.questions where id = p_question and version_id = a.version_id;
  insert into public.evidence_documents (workspace_id, vendor_id, title, type, storage_path, file_name, mime_type, size_bytes, processing_status, uploaded_by, assignment_id, question_id)
  values (l.workspace_id, l.vendor_id, left(p_file_name, 200), coalesce(kind, 'other'), p_path, left(p_file_name, 200), o.mime, o.size, 'queued', 'vendor', a.id, p_question)
  returning id into doc;
  insert into public.outbox_jobs (workspace_id, kind, payload, dedupe_key)
  values (l.workspace_id, 'parse_document', jsonb_build_object('table', 'evidence_documents', 'id', doc), 'parse:' || doc);
  delete from private.upload_grants where path = p_path;
  return doc;
end $$;

-- Semantic retrieval within one workspace (the caller's RLS still applies).
create function public.match_knowledge(p_workspace uuid, p_embedding text, p_limit int default 5)
returns table (document_id uuid, title text, content text, similarity float) language sql stable set search_path = 'public', 'extensions' as $$
  select c.document_id, d.title, c.content, 1 - (c.embedding <=> p_embedding::vector)
  from knowledge_chunks c join knowledge_documents d on d.id = c.document_id
  where c.workspace_id = p_workspace and c.embedding is not null
  order by c.embedding <=> p_embedding::vector limit least(p_limit, 20)
$$;

-- Functions are closed by default, then opened one by one.
revoke all on all functions in schema public from public, anon, authenticated;
grant execute on function public.transition_vendor(uuid, text, text, text, uuid), public.decide_approval_step(uuid, boolean, uuid, text, text), public.create_purchase_order(jsonb, jsonb), public.claim_jobs(uuid, int), public.apply_approval(uuid, text, uuid, text), public.open_approval(jsonb, jsonb), public.match_knowledge(uuid, text, int) to authenticated;
grant execute on function public.delete_my_data() to authenticated;
grant execute on function public.run_scheduled_checks(uuid), public.hit_rate_limit(text, int, int), public.ai_spend_today(numeric), public.purge_abandoned(int) to anon, authenticated;
grant execute on function public.portal_view(text), public.portal_save(text, uuid, jsonb, boolean), public.portal_comment(text, uuid, uuid, text), public.portal_upload_path(text, uuid, text), public.portal_upload_done(text, uuid, uuid, text, text) to anon, authenticated;

---------------------------------------------------------------------------------------------------
-- Storage: one private bucket, one folder per workspace
---------------------------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 10485760,
  array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','text/plain','image/png','image/jpeg'])
on conflict (id) do nothing;

create policy "documents read own workspace" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] in (select w::text from private.role_workspaces(array['owner','procurement','risk_analyst','compliance','legal','finance','approver']) w));
create policy "documents upload own workspace" on storage.objects for insert to authenticated
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] in (select w::text from private.my_workspaces() w) and private.under_quota((storage.foldername(name))[1]));
create policy "documents upload with portal grant" on storage.objects for insert to anon
  with check (bucket_id = 'documents' and private.upload_granted(name));

-- Realtime notifications (RLS applies to the change feed)
alter publication supabase_realtime add table public.notification_events;
