
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "ai_actions": {
                  Row: {
                    "created_at": string,"id": string,"idempotency_key": string,"input": NonNullable<Json>,"level": number,"output": Json | null,"status": string,"task_id": string,"tool": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"idempotency_key": string,"input"?: NonNullable<Json>,"level": number,"output"?: Json | null,"status": string,"task_id": string,"tool": string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"idempotency_key"?: string,"input"?: NonNullable<Json>,"level"?: number,"output"?: Json | null,"status"?: string,"task_id"?: string,"tool"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_actions_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_actions_workspace_id_task_id_fkey"
      columns: ["workspace_id","task_id"]
isOneToOne: false
      referencedRelation: "ai_tasks"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"ai_approvals": {
                  Row: {
                    "action_id": string,"created_at": string,"decided_at": string | null,"decided_by": string | null,"id": string,"requested_by": string | null,"status": string,"title": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action_id": string,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"requested_by"?: string | null,"status"?: string,"title": string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "action_id"?: string,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"requested_by"?: string | null,"status"?: string,"title"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_approvals_workspace_id_action_id_fkey"
      columns: ["workspace_id","action_id"]
isOneToOne: false
      referencedRelation: "ai_actions"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "ai_approvals_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_memories": {
                  Row: {
                    "content": string,"created_at": string,"expires_on": string | null,"id": string,"source": string,"title": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"created_at"?: string,"expires_on"?: string | null,"id"?: string,"source"?: string,"title": string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "content"?: string,"created_at"?: string,"expires_on"?: string | null,"id"?: string,"source"?: string,"title"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_memories_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_policies": {
                  Row: {
                    "action_category": string,"agent": string,"confidence_threshold": number,"created_at": string,"id": string,"level": number,"updated_at": string,"vendor_tier": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action_category": string,"agent": string,"confidence_threshold"?: number,"created_at"?: string,"id"?: string,"level": number,"updated_at"?: string,"vendor_tier"?: string,"workspace_id": string
                  }
                  Update: {
                    "action_category"?: string,"agent"?: string,"confidence_threshold"?: number,"created_at"?: string,"id"?: string,"level"?: number,"updated_at"?: string,"vendor_tier"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_policies_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_tasks": {
                  Row: {
                    "agent": string,"answer": string | null,"citations": NonNullable<Json>,"cost": number,"created_at": string,"created_by": string | null,"error": string | null,"id": string,"input": NonNullable<Json>,"kind": string,"model": string | null,"output": NonNullable<Json>,"prompt": string | null,"prompt_version": string,"provider": string,"review_verdict": string | null,"reviewer_id": string | null,"status": string,"tokens": number,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "agent": string,"answer"?: string | null,"citations"?: NonNullable<Json>,"cost"?: number,"created_at"?: string,"created_by"?: string | null,"error"?: string | null,"id"?: string,"input"?: NonNullable<Json>,"kind": string,"model"?: string | null,"output"?: NonNullable<Json>,"prompt"?: string | null,"prompt_version": string,"provider": string,"review_verdict"?: string | null,"reviewer_id"?: string | null,"status"?: string,"tokens"?: number,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "agent"?: string,"answer"?: string | null,"citations"?: NonNullable<Json>,"cost"?: number,"created_at"?: string,"created_by"?: string | null,"error"?: string | null,"id"?: string,"input"?: NonNullable<Json>,"kind"?: string,"model"?: string | null,"output"?: NonNullable<Json>,"prompt"?: string | null,"prompt_version"?: string,"provider"?: string,"review_verdict"?: string | null,"reviewer_id"?: string | null,"status"?: string,"tokens"?: number,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_tasks_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"answers": {
                  Row: {
                    "ai_citation": Json | null,"ai_confidence": number | null,"ai_status": string,"ai_value": string | null,"assignment_id": string,"created_at": string,"flags": NonNullable<Json>,"id": string,"question_id": string,"updated_at": string,"value": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_citation"?: Json | null,"ai_confidence"?: number | null,"ai_status"?: string,"ai_value"?: string | null,"assignment_id": string,"created_at"?: string,"flags"?: NonNullable<Json>,"id"?: string,"question_id": string,"updated_at"?: string,"value"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "ai_citation"?: Json | null,"ai_confidence"?: number | null,"ai_status"?: string,"ai_value"?: string | null,"assignment_id"?: string,"created_at"?: string,"flags"?: NonNullable<Json>,"id"?: string,"question_id"?: string,"updated_at"?: string,"value"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "answers_workspace_id_assignment_id_fkey"
      columns: ["workspace_id","assignment_id"]
isOneToOne: false
      referencedRelation: "questionnaire_assignments"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "answers_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "answers_workspace_id_question_id_fkey"
      columns: ["workspace_id","question_id"]
isOneToOne: false
      referencedRelation: "questions"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"approval_policies": {
                  Row: {
                    "active": boolean,"created_at": string,"id": string,"min_amount": number | null,"name": string,"sensitive_data_only": boolean,"steps": NonNullable<Json>,"subject_type": string,"tiers": (string)[],"updated_at": string,"version": number,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"min_amount"?: number | null,"name": string,"sensitive_data_only"?: boolean,"steps": NonNullable<Json>,"subject_type": string,"tiers"?: (string)[],"updated_at"?: string,"version"?: number,"workspace_id": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"min_amount"?: number | null,"name"?: string,"sensitive_data_only"?: boolean,"steps"?: NonNullable<Json>,"subject_type"?: string,"tiers"?: (string)[],"updated_at"?: string,"version"?: number,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "approval_policies_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"approval_requests": {
                  Row: {
                    "amount": number | null,"conditions": string | null,"created_at": string,"id": string,"policy_snapshot": NonNullable<Json>,"requested_by": string,"status": string,"subject_id": string,"subject_type": string,"title": string,"updated_at": string,"vendor_id": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number | null,"conditions"?: string | null,"created_at"?: string,"id"?: string,"policy_snapshot": NonNullable<Json>,"requested_by": string,"status"?: string,"subject_id": string,"subject_type": string,"title": string,"updated_at"?: string,"vendor_id"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "amount"?: number | null,"conditions"?: string | null,"created_at"?: string,"id"?: string,"policy_snapshot"?: NonNullable<Json>,"requested_by"?: string,"status"?: string,"subject_id"?: string,"subject_type"?: string,"title"?: string,"updated_at"?: string,"vendor_id"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "approval_requests_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "approval_requests_workspace_id_requested_by_fkey"
      columns: ["workspace_id","requested_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "approval_requests_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "approval_requests_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"approval_steps": {
                  Row: {
                    "comment": string | null,"created_at": string,"decided_at": string | null,"decided_by": string | null,"delegated_to": string | null,"due_date": string | null,"escalated_at": string | null,"group_no": number,"id": string,"label": string,"request_id": string,"role": string,"status": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comment"?: string | null,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"delegated_to"?: string | null,"due_date"?: string | null,"escalated_at"?: string | null,"group_no"?: number,"id"?: string,"label": string,"request_id": string,"role": string,"status"?: string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "comment"?: string | null,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"delegated_to"?: string | null,"due_date"?: string | null,"escalated_at"?: string | null,"group_no"?: number,"id"?: string,"label"?: string,"request_id"?: string,"role"?: string,"status"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "approval_steps_workspace_id_decided_by_fkey"
      columns: ["workspace_id","decided_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "approval_steps_workspace_id_delegated_to_fkey"
      columns: ["workspace_id","delegated_to"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "approval_steps_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "approval_steps_workspace_id_request_id_fkey"
      columns: ["workspace_id","request_id"]
isOneToOne: false
      referencedRelation: "approval_requests"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"assessments": {
                  Row: {
                    "control_effectiveness": number | null,"created_at": string,"decided_at": string | null,"decided_by": string | null,"decision": string | null,"decision_rationale": string | null,"domains": (string)[],"due_date": string | null,"id": string,"inherent_score": number | null,"next_review_date": string | null,"owner_id": string | null,"residual_score": number | null,"scope": string | null,"status": string,"title": string,"trigger": string,"updated_at": string,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "control_effectiveness"?: number | null,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decision"?: string | null,"decision_rationale"?: string | null,"domains"?: (string)[],"due_date"?: string | null,"id"?: string,"inherent_score"?: number | null,"next_review_date"?: string | null,"owner_id"?: string | null,"residual_score"?: number | null,"scope"?: string | null,"status"?: string,"title": string,"trigger"?: string,"updated_at"?: string,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "control_effectiveness"?: number | null,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decision"?: string | null,"decision_rationale"?: string | null,"domains"?: (string)[],"due_date"?: string | null,"id"?: string,"inherent_score"?: number | null,"next_review_date"?: string | null,"owner_id"?: string | null,"residual_score"?: number | null,"scope"?: string | null,"status"?: string,"title"?: string,"trigger"?: string,"updated_at"?: string,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "assessments_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "assessments_workspace_id_owner_id_fkey"
      columns: ["workspace_id","owner_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "assessments_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "assessments_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"audit_events": {
                  Row: {
                    "action": string,"actor_kind": string,"actor_name": string | null,"actor_role": string | null,"actor_staff_id": string | null,"after": Json | null,"before": Json | null,"created_at": string,"id": number,"reason": string | null,"record_id": string | null,"record_type": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_kind"?: string,"actor_name"?: string | null,"actor_role"?: string | null,"actor_staff_id"?: string | null,"after"?: Json | null,"before"?: Json | null,"created_at"?: string,"id"?: never,"reason"?: string | null,"record_id"?: string | null,"record_type": string,"workspace_id": string
                  }
                  Update: {
                    "action"?: string,"actor_kind"?: string,"actor_name"?: string | null,"actor_role"?: string | null,"actor_staff_id"?: string | null,"after"?: Json | null,"before"?: Json | null,"created_at"?: string,"id"?: never,"reason"?: string | null,"record_id"?: string | null,"record_type"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_events_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"automation_executions": {
                  Row: {
                    "created_at": string,"detail": string | null,"event_key": string,"id": string,"rule_id": string,"status": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"detail"?: string | null,"event_key": string,"id"?: string,"rule_id": string,"status": string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"detail"?: string | null,"event_key"?: string,"id"?: string,"rule_id"?: string,"status"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "automation_executions_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "automation_executions_workspace_id_rule_id_fkey"
      columns: ["workspace_id","rule_id"]
isOneToOne: false
      referencedRelation: "automation_rules"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"automation_rules": {
                  Row: {
                    "action": string,"action_role": string,"action_title": string,"condition_field": string | null,"condition_value": string | null,"created_at": string,"enabled": boolean,"id": string,"name": string,"trigger": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"action_role"?: string,"action_title": string,"condition_field"?: string | null,"condition_value"?: string | null,"created_at"?: string,"enabled"?: boolean,"id"?: string,"name": string,"trigger": string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "action"?: string,"action_role"?: string,"action_title"?: string,"condition_field"?: string | null,"condition_value"?: string | null,"created_at"?: string,"enabled"?: boolean,"id"?: string,"name"?: string,"trigger"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "automation_rules_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"budgets": {
                  Row: {
                    "amount": number,"created_at": string,"department_id": string,"fiscal_year": number,"id": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"department_id": string,"fiscal_year": number,"id"?: string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"department_id"?: string,"fiscal_year"?: number,"id"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "budgets_workspace_id_department_id_fkey"
      columns: ["workspace_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "budgets_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"clause_playbooks": {
                  Row: {
                    "acceptable": string,"clause_type": string,"created_at": string,"fallback_wording": string,"id": string,"keywords": (string)[],"preferred": string,"preferred_patterns": (string)[],"required": boolean,"title": string,"unacceptable": string,"unacceptable_patterns": (string)[],"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "acceptable": string,"clause_type": string,"created_at"?: string,"fallback_wording": string,"id"?: string,"keywords"?: (string)[],"preferred": string,"preferred_patterns"?: (string)[],"required"?: boolean,"title": string,"unacceptable": string,"unacceptable_patterns"?: (string)[],"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "acceptable"?: string,"clause_type"?: string,"created_at"?: string,"fallback_wording"?: string,"id"?: string,"keywords"?: (string)[],"preferred"?: string,"preferred_patterns"?: (string)[],"required"?: boolean,"title"?: string,"unacceptable"?: string,"unacceptable_patterns"?: (string)[],"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "clause_playbooks_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"comments": {
                  Row: {
                    "assignment_id": string,"author_kind": string,"author_name": string,"body": string,"created_at": string,"id": string,"is_clarification": boolean,"question_id": string | null,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignment_id": string,"author_kind": string,"author_name": string,"body": string,"created_at"?: string,"id"?: string,"is_clarification"?: boolean,"question_id"?: string | null,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "assignment_id"?: string,"author_kind"?: string,"author_name"?: string,"body"?: string,"created_at"?: string,"id"?: string,"is_clarification"?: boolean,"question_id"?: string | null,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "comments_workspace_id_assignment_id_fkey"
      columns: ["workspace_id","assignment_id"]
isOneToOne: false
      referencedRelation: "questionnaire_assignments"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "comments_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"contract_clauses": {
                  Row: {
                    "assessment": string,"clause_type": string,"contract_id": string,"created_at": string,"explanation": string | null,"fallback_wording": string | null,"id": string,"page": number | null,"quote": string | null,"status": string,"title": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assessment": string,"clause_type": string,"contract_id": string,"created_at"?: string,"explanation"?: string | null,"fallback_wording"?: string | null,"id"?: string,"page"?: number | null,"quote"?: string | null,"status"?: string,"title": string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "assessment"?: string,"clause_type"?: string,"contract_id"?: string,"created_at"?: string,"explanation"?: string | null,"fallback_wording"?: string | null,"id"?: string,"page"?: number | null,"quote"?: string | null,"status"?: string,"title"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "contract_clauses_workspace_id_contract_id_fkey"
      columns: ["workspace_id","contract_id"]
isOneToOne: false
      referencedRelation: "contracts"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "contract_clauses_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"contract_fields": {
                  Row: {
                    "confidence": number | null,"contract_id": string,"created_at": string,"extracted_by": string,"id": string,"key": string,"label": string,"page": number | null,"quote": string | null,"status": string,"updated_at": string,"value": string | null,"verified_at": string | null,"verified_by": string | null,"version_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confidence"?: number | null,"contract_id": string,"created_at"?: string,"extracted_by"?: string,"id"?: string,"key": string,"label": string,"page"?: number | null,"quote"?: string | null,"status"?: string,"updated_at"?: string,"value"?: string | null,"verified_at"?: string | null,"verified_by"?: string | null,"version_id": string,"workspace_id": string
                  }
                  Update: {
                    "confidence"?: number | null,"contract_id"?: string,"created_at"?: string,"extracted_by"?: string,"id"?: string,"key"?: string,"label"?: string,"page"?: number | null,"quote"?: string | null,"status"?: string,"updated_at"?: string,"value"?: string | null,"verified_at"?: string | null,"verified_by"?: string | null,"version_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "contract_fields_workspace_id_contract_id_fkey"
      columns: ["workspace_id","contract_id"]
isOneToOne: false
      referencedRelation: "contracts"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "contract_fields_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "contract_fields_workspace_id_version_id_fkey"
      columns: ["workspace_id","version_id"]
isOneToOne: false
      referencedRelation: "contract_versions"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"contract_versions": {
                  Row: {
                    "contract_id": string,"created_at": string,"effective_date": string | null,"file_name": string | null,"id": string,"kind": string,"pages": NonNullable<Json>,"processing_error": string | null,"processing_status": string,"storage_path": string | null,"updated_at": string,"version": number,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "contract_id": string,"created_at"?: string,"effective_date"?: string | null,"file_name"?: string | null,"id"?: string,"kind"?: string,"pages"?: NonNullable<Json>,"processing_error"?: string | null,"processing_status"?: string,"storage_path"?: string | null,"updated_at"?: string,"version"?: number,"workspace_id": string
                  }
                  Update: {
                    "contract_id"?: string,"created_at"?: string,"effective_date"?: string | null,"file_name"?: string | null,"id"?: string,"kind"?: string,"pages"?: NonNullable<Json>,"processing_error"?: string | null,"processing_status"?: string,"storage_path"?: string | null,"updated_at"?: string,"version"?: number,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "contract_versions_workspace_id_contract_id_fkey"
      columns: ["workspace_id","contract_id"]
isOneToOne: false
      referencedRelation: "contracts"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "contract_versions_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"contracts": {
                  Row: {
                    "auto_renewal": boolean | null,"base_value": number | null,"created_at": string,"currency": string,"effective_date": string | null,"end_date": string | null,"fx_date": string,"fx_rate": number,"id": string,"notice_period_days": number | null,"owner_id": string | null,"status": string,"title": string,"type": string,"updated_at": string,"value": number | null,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auto_renewal"?: boolean | null,"base_value"?: number | null,"created_at"?: string,"currency"?: string,"effective_date"?: string | null,"end_date"?: string | null,"fx_date"?: string,"fx_rate"?: number,"id"?: string,"notice_period_days"?: number | null,"owner_id"?: string | null,"status"?: string,"title": string,"type"?: string,"updated_at"?: string,"value"?: number | null,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "auto_renewal"?: boolean | null,"base_value"?: number | null,"created_at"?: string,"currency"?: string,"effective_date"?: string | null,"end_date"?: string | null,"fx_date"?: string,"fx_rate"?: number,"id"?: string,"notice_period_days"?: number | null,"owner_id"?: string | null,"status"?: string,"title"?: string,"type"?: string,"updated_at"?: string,"value"?: number | null,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "contracts_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "contracts_workspace_id_owner_id_fkey"
      columns: ["workspace_id","owner_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "contracts_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "contracts_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"control_mappings": {
                  Row: {
                    "control_ref": string,"created_at": string,"framework": string,"id": string,"question_id": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "control_ref": string,"created_at"?: string,"framework": string,"id"?: string,"question_id": string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "control_ref"?: string,"created_at"?: string,"framework"?: string,"id"?: string,"question_id"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "control_mappings_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "control_mappings_workspace_id_question_id_fkey"
      columns: ["workspace_id","question_id"]
isOneToOne: false
      referencedRelation: "questions"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"departments": {
                  Row: {
                    "cost_center": string | null,"created_at": string,"id": string,"name": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cost_center"?: string | null,"created_at"?: string,"id"?: string,"name": string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "cost_center"?: string | null,"created_at"?: string,"id"?: string,"name"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "departments_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"drafts": {
                  Row: {
                    "ai_generated": boolean,"approved_by": string | null,"body": string,"citations": NonNullable<Json>,"created_at": string,"created_by": string,"id": string,"kind": string,"renewal_id": string | null,"sent_at": string | null,"status": string,"title": string,"updated_at": string,"vendor_id": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_generated"?: boolean,"approved_by"?: string | null,"body": string,"citations"?: NonNullable<Json>,"created_at"?: string,"created_by": string,"id"?: string,"kind": string,"renewal_id"?: string | null,"sent_at"?: string | null,"status"?: string,"title": string,"updated_at"?: string,"vendor_id"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "ai_generated"?: boolean,"approved_by"?: string | null,"body"?: string,"citations"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string,"id"?: string,"kind"?: string,"renewal_id"?: string | null,"sent_at"?: string | null,"status"?: string,"title"?: string,"updated_at"?: string,"vendor_id"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "drafts_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "drafts_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "drafts_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"evidence_documents": {
                  Row: {
                    "assignment_id": string | null,"created_at": string,"expires_at": string | null,"file_name": string | null,"id": string,"issuer": string | null,"mime_type": string | null,"pages": NonNullable<Json>,"processing_error": string | null,"processing_status": string,"question_id": string | null,"scan_status": string,"size_bytes": number | null,"status": string,"storage_path": string | null,"title": string,"type": string,"updated_at": string,"uploaded_by": string,"valid_from": string | null,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignment_id"?: string | null,"created_at"?: string,"expires_at"?: string | null,"file_name"?: string | null,"id"?: string,"issuer"?: string | null,"mime_type"?: string | null,"pages"?: NonNullable<Json>,"processing_error"?: string | null,"processing_status"?: string,"question_id"?: string | null,"scan_status"?: string,"size_bytes"?: number | null,"status"?: string,"storage_path"?: string | null,"title": string,"type"?: string,"updated_at"?: string,"uploaded_by"?: string,"valid_from"?: string | null,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "assignment_id"?: string | null,"created_at"?: string,"expires_at"?: string | null,"file_name"?: string | null,"id"?: string,"issuer"?: string | null,"mime_type"?: string | null,"pages"?: NonNullable<Json>,"processing_error"?: string | null,"processing_status"?: string,"question_id"?: string | null,"scan_status"?: string,"size_bytes"?: number | null,"status"?: string,"storage_path"?: string | null,"title"?: string,"type"?: string,"updated_at"?: string,"uploaded_by"?: string,"valid_from"?: string | null,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "evidence_documents_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "evidence_documents_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "evidence_documents_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"exchange_rates": {
                  Row: {
                    "created_at": string,"currency": string,"id": string,"rate_date": string,"rate_to_base": number,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"currency": string,"id"?: string,"rate_date": string,"rate_to_base": number,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"currency"?: string,"id"?: string,"rate_date"?: string,"rate_to_base"?: number,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "exchange_rates_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"findings": {
                  Row: {
                    "assessment_id": string | null,"citation": Json | null,"confidence": number | null,"confirmed_by": string | null,"created_at": string,"description": string | null,"domain": string,"due_date": string | null,"id": string,"owner_id": string | null,"severity": string,"source": string,"status": string,"title": string,"updated_at": string,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assessment_id"?: string | null,"citation"?: Json | null,"confidence"?: number | null,"confirmed_by"?: string | null,"created_at"?: string,"description"?: string | null,"domain"?: string,"due_date"?: string | null,"id"?: string,"owner_id"?: string | null,"severity": string,"source"?: string,"status"?: string,"title": string,"updated_at"?: string,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "assessment_id"?: string | null,"citation"?: Json | null,"confidence"?: number | null,"confirmed_by"?: string | null,"created_at"?: string,"description"?: string | null,"domain"?: string,"due_date"?: string | null,"id"?: string,"owner_id"?: string | null,"severity"?: string,"source"?: string,"status"?: string,"title"?: string,"updated_at"?: string,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "findings_workspace_id_assessment_id_fkey"
      columns: ["workspace_id","assessment_id"]
isOneToOne: false
      referencedRelation: "assessments"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "findings_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "findings_workspace_id_owner_id_fkey"
      columns: ["workspace_id","owner_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "findings_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "findings_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"idempotency_keys": {
                  Row: {
                    "created_at": string,"key": string,"response": Json | null,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"key": string,"response"?: Json | null,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"key"?: string,"response"?: Json | null,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "idempotency_keys_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"incidents": {
                  Row: {
                    "created_at": string,"description": string | null,"id": string,"occurred_on": string,"severity": string,"status": string,"title": string,"updated_at": string,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"id"?: string,"occurred_on": string,"severity": string,"status"?: string,"title": string,"updated_at"?: string,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"id"?: string,"occurred_on"?: string,"severity"?: string,"status"?: string,"title"?: string,"updated_at"?: string,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "incidents_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "incidents_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "incidents_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"industry_configurations": {
                  Row: {
                    "active": boolean,"created_at": string,"framework_mappings": (string)[],"id": string,"industry": string,"required_documents": NonNullable<Json>,"review_cadence_months": NonNullable<Json>,"updated_at": string,"version": number,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"framework_mappings"?: (string)[],"id"?: string,"industry": string,"required_documents"?: NonNullable<Json>,"review_cadence_months"?: NonNullable<Json>,"updated_at"?: string,"version"?: number,"workspace_id": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"framework_mappings"?: (string)[],"id"?: string,"industry"?: string,"required_documents"?: NonNullable<Json>,"review_cadence_months"?: NonNullable<Json>,"updated_at"?: string,"version"?: number,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "industry_configurations_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"intake_requests": {
                  Row: {
                    "annual_value": number | null,"business_justification": string,"category": string,"checklist": NonNullable<Json>,"created_at": string,"currency": string,"data_types": (string)[],"decision_reason": string | null,"duplicate_matches": NonNullable<Json>,"id": string,"needed_by": string | null,"registration_number": string | null,"requested_by": string,"service_description": string,"status": string,"system_access": (string)[],"tax_id": string | null,"tier": string | null,"updated_at": string,"vendor_id": string | null,"vendor_name": string,"website": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "annual_value"?: number | null,"business_justification"?: string,"category"?: string,"checklist"?: NonNullable<Json>,"created_at"?: string,"currency"?: string,"data_types"?: (string)[],"decision_reason"?: string | null,"duplicate_matches"?: NonNullable<Json>,"id"?: string,"needed_by"?: string | null,"registration_number"?: string | null,"requested_by": string,"service_description": string,"status"?: string,"system_access"?: (string)[],"tax_id"?: string | null,"tier"?: string | null,"updated_at"?: string,"vendor_id"?: string | null,"vendor_name": string,"website"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "annual_value"?: number | null,"business_justification"?: string,"category"?: string,"checklist"?: NonNullable<Json>,"created_at"?: string,"currency"?: string,"data_types"?: (string)[],"decision_reason"?: string | null,"duplicate_matches"?: NonNullable<Json>,"id"?: string,"needed_by"?: string | null,"registration_number"?: string | null,"requested_by"?: string,"service_description"?: string,"status"?: string,"system_access"?: (string)[],"tax_id"?: string | null,"tier"?: string | null,"updated_at"?: string,"vendor_id"?: string | null,"vendor_name"?: string,"website"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "intake_requests_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "intake_requests_workspace_id_requested_by_fkey"
      columns: ["workspace_id","requested_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "intake_requests_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "intake_requests_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"integration_accounts": {
                  Row: {
                    "adapter": string,"created_at": string,"id": string,"last_error": string | null,"last_health_at": string | null,"mode": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "adapter": string,"created_at"?: string,"id"?: string,"last_error"?: string | null,"last_health_at"?: string | null,"mode"?: string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "adapter"?: string,"created_at"?: string,"id"?: string,"last_error"?: string | null,"last_health_at"?: string | null,"mode"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "integration_accounts_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"invoices": {
                  Row: {
                    "amount": number,"base_amount": number,"created_at": string,"currency": string,"duplicate_suspected": boolean,"fx_date": string,"fx_rate": number,"id": string,"invoice_date": string,"number": string,"off_contract": boolean,"po_id": string | null,"source": string,"status": string,"updated_at": string,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"base_amount": number,"created_at"?: string,"currency"?: string,"duplicate_suspected"?: boolean,"fx_date"?: string,"fx_rate"?: number,"id"?: string,"invoice_date": string,"number": string,"off_contract"?: boolean,"po_id"?: string | null,"source"?: string,"status"?: string,"updated_at"?: string,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "amount"?: number,"base_amount"?: number,"created_at"?: string,"currency"?: string,"duplicate_suspected"?: boolean,"fx_date"?: string,"fx_rate"?: number,"id"?: string,"invoice_date"?: string,"number"?: string,"off_contract"?: boolean,"po_id"?: string | null,"source"?: string,"status"?: string,"updated_at"?: string,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "invoices_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invoices_workspace_id_po_id_fkey"
      columns: ["workspace_id","po_id"]
isOneToOne: false
      referencedRelation: "purchase_orders"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "invoices_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "invoices_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"knowledge_chunks": {
                  Row: {
                    "content": string,"created_at": string,"document_id": string,"embedding": string | null,"id": string,"position": number,"search": unknown,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"created_at"?: string,"document_id": string,"embedding"?: string | null,"id"?: string,"position": number,"search"?: never,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "content"?: string,"created_at"?: string,"document_id"?: string,"embedding"?: string | null,"id"?: string,"position"?: number,"search"?: never,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "knowledge_chunks_workspace_id_document_id_fkey"
      columns: ["workspace_id","document_id"]
isOneToOne: false
      referencedRelation: "knowledge_documents"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "knowledge_chunks_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"knowledge_documents": {
                  Row: {
                    "content": string,"created_at": string,"id": string,"kind": string,"retention_until": string | null,"title": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"created_at"?: string,"id"?: string,"kind"?: string,"retention_until"?: string | null,"title": string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "content"?: string,"created_at"?: string,"id"?: string,"kind"?: string,"retention_until"?: string | null,"title"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "knowledge_documents_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"monitoring_events": {
                  Row: {
                    "actions": NonNullable<Json>,"created_at": string,"detail": string | null,"error": string | null,"id": string,"match_confidence": number | null,"match_reason": string | null,"match_status": string,"payload": NonNullable<Json>,"provider": string,"provider_event_id": string,"severity": string,"simulated": boolean,"status": string,"title": string,"type": string,"updated_at": string,"vendor_id": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actions"?: NonNullable<Json>,"created_at"?: string,"detail"?: string | null,"error"?: string | null,"id"?: string,"match_confidence"?: number | null,"match_reason"?: string | null,"match_status"?: string,"payload"?: NonNullable<Json>,"provider": string,"provider_event_id": string,"severity": string,"simulated"?: boolean,"status"?: string,"title": string,"type": string,"updated_at"?: string,"vendor_id"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "actions"?: NonNullable<Json>,"created_at"?: string,"detail"?: string | null,"error"?: string | null,"id"?: string,"match_confidence"?: number | null,"match_reason"?: string | null,"match_status"?: string,"payload"?: NonNullable<Json>,"provider"?: string,"provider_event_id"?: string,"severity"?: string,"simulated"?: boolean,"status"?: string,"title"?: string,"type"?: string,"updated_at"?: string,"vendor_id"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "monitoring_events_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "monitoring_events_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "monitoring_events_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"notification_events": {
                  Row: {
                    "body": string | null,"created_at": string,"dedupe_key": string | null,"delivery": string,"id": string,"link": string | null,"read_at": string | null,"recipient_id": string | null,"recipient_role": string | null,"title": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"dedupe_key"?: string | null,"delivery"?: string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"recipient_id"?: string | null,"recipient_role"?: string | null,"title": string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"dedupe_key"?: string | null,"delivery"?: string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"recipient_id"?: string | null,"recipient_role"?: string | null,"title"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notification_events_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"obligations": {
                  Row: {
                    "contract_id": string,"created_at": string,"description": string | null,"due_date": string | null,"id": string,"owner_id": string | null,"page": number | null,"party": string,"quote": string | null,"recurrence": string | null,"status": string,"title": string,"updated_at": string,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "contract_id": string,"created_at"?: string,"description"?: string | null,"due_date"?: string | null,"id"?: string,"owner_id"?: string | null,"page"?: number | null,"party"?: string,"quote"?: string | null,"recurrence"?: string | null,"status"?: string,"title": string,"updated_at"?: string,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "contract_id"?: string,"created_at"?: string,"description"?: string | null,"due_date"?: string | null,"id"?: string,"owner_id"?: string | null,"page"?: number | null,"party"?: string,"quote"?: string | null,"recurrence"?: string | null,"status"?: string,"title"?: string,"updated_at"?: string,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "obligations_workspace_id_contract_id_fkey"
      columns: ["workspace_id","contract_id"]
isOneToOne: false
      referencedRelation: "contracts"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "obligations_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "obligations_workspace_id_owner_id_fkey"
      columns: ["workspace_id","owner_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "obligations_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "obligations_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"organization_profiles": {
                  Row: {
                    "created_at": string,"description": string | null,"id": string,"legal_name": string,"regions": (string)[],"updated_at": string,"website": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"id"?: string,"legal_name": string,"regions"?: (string)[],"updated_at"?: string,"website"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"id"?: string,"legal_name"?: string,"regions"?: (string)[],"updated_at"?: string,"website"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "organization_profiles_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: true
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"outbox_jobs": {
                  Row: {
                    "attempts": number,"created_at": string,"dedupe_key": string | null,"id": string,"kind": string,"last_error": string | null,"max_attempts": number,"payload": NonNullable<Json>,"run_after": string,"status": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"created_at"?: string,"dedupe_key"?: string | null,"id"?: string,"kind": string,"last_error"?: string | null,"max_attempts"?: number,"payload"?: NonNullable<Json>,"run_after"?: string,"status"?: string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "attempts"?: number,"created_at"?: string,"dedupe_key"?: string | null,"id"?: string,"kind"?: string,"last_error"?: string | null,"max_attempts"?: number,"payload"?: NonNullable<Json>,"run_after"?: string,"status"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "outbox_jobs_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"performance_reviews": {
                  Row: {
                    "comment": string | null,"created_at": string,"delivery": number,"id": string,"period": string,"quality": number,"reviewer_id": string | null,"support": number,"updated_at": string,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comment"?: string | null,"created_at"?: string,"delivery": number,"id"?: string,"period": string,"quality": number,"reviewer_id"?: string | null,"support": number,"updated_at"?: string,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "comment"?: string | null,"created_at"?: string,"delivery"?: number,"id"?: string,"period"?: string,"quality"?: number,"reviewer_id"?: string | null,"support"?: number,"updated_at"?: string,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "performance_reviews_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "performance_reviews_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "performance_reviews_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"portal_links": {
                  Row: {
                    "created_at": string,"created_by": string | null,"expires_at": string,"id": string,"label": string | null,"last_used_at": string | null,"revoked_at": string | null,"token_hash": string,"updated_at": string,"use_count": number,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"expires_at": string,"id"?: string,"label"?: string | null,"last_used_at"?: string | null,"revoked_at"?: string | null,"token_hash": string,"updated_at"?: string,"use_count"?: number,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"expires_at"?: string,"id"?: string,"label"?: string | null,"last_used_at"?: string | null,"revoked_at"?: string | null,"token_hash"?: string,"updated_at"?: string,"use_count"?: number,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "portal_links_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "portal_links_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "portal_links_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"last_seen_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"last_seen_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"last_seen_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"purchase_order_items": {
                  Row: {
                    "amount": number | null,"created_at": string,"description": string,"id": string,"po_id": string,"quantity": number,"unit_price": number,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: never,"created_at"?: string,"description": string,"id"?: string,"po_id": string,"quantity": number,"unit_price": number,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "amount"?: never,"created_at"?: string,"description"?: string,"id"?: string,"po_id"?: string,"quantity"?: number,"unit_price"?: number,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchase_order_items_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_order_items_workspace_id_po_id_fkey"
      columns: ["workspace_id","po_id"]
isOneToOne: false
      referencedRelation: "purchase_orders"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"purchase_orders": {
                  Row: {
                    "base_total": number,"contract_id": string | null,"created_at": string,"currency": string,"department_id": string | null,"description": string,"fx_date": string,"fx_rate": number,"id": string,"idempotency_key": string,"number": string,"off_contract": boolean,"requested_by": string,"status": string,"total": number,"updated_at": string,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base_total"?: number,"contract_id"?: string | null,"created_at"?: string,"currency"?: string,"department_id"?: string | null,"description": string,"fx_date"?: string,"fx_rate"?: number,"id"?: string,"idempotency_key": string,"number": string,"off_contract"?: boolean,"requested_by": string,"status"?: string,"total"?: number,"updated_at"?: string,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "base_total"?: number,"contract_id"?: string | null,"created_at"?: string,"currency"?: string,"department_id"?: string | null,"description"?: string,"fx_date"?: string,"fx_rate"?: number,"id"?: string,"idempotency_key"?: string,"number"?: string,"off_contract"?: boolean,"requested_by"?: string,"status"?: string,"total"?: number,"updated_at"?: string,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchase_orders_workspace_id_contract_id_fkey"
      columns: ["workspace_id","contract_id"]
isOneToOne: false
      referencedRelation: "contracts"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "purchase_orders_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "purchase_orders_workspace_id_requested_by_fkey"
      columns: ["workspace_id","requested_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "purchase_orders_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "purchase_orders_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"questionnaire_assignments": {
                  Row: {
                    "accepted_at": string | null,"accepted_by": string | null,"assessment_id": string | null,"assigned_by": string | null,"created_at": string,"due_date": string | null,"id": string,"last_reminded_at": string | null,"reminder_count": number,"status": string,"submitted_at": string | null,"title": string,"updated_at": string,"vendor_id": string,"version_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"assessment_id"?: string | null,"assigned_by"?: string | null,"created_at"?: string,"due_date"?: string | null,"id"?: string,"last_reminded_at"?: string | null,"reminder_count"?: number,"status"?: string,"submitted_at"?: string | null,"title": string,"updated_at"?: string,"vendor_id": string,"version_id": string,"workspace_id": string
                  }
                  Update: {
                    "accepted_at"?: string | null,"accepted_by"?: string | null,"assessment_id"?: string | null,"assigned_by"?: string | null,"created_at"?: string,"due_date"?: string | null,"id"?: string,"last_reminded_at"?: string | null,"reminder_count"?: number,"status"?: string,"submitted_at"?: string | null,"title"?: string,"updated_at"?: string,"vendor_id"?: string,"version_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "questionnaire_assignments_workspace_id_assessment_id_fkey"
      columns: ["workspace_id","assessment_id"]
isOneToOne: false
      referencedRelation: "assessments"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "questionnaire_assignments_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "questionnaire_assignments_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "questionnaire_assignments_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "questionnaire_assignments_workspace_id_version_id_fkey"
      columns: ["workspace_id","version_id"]
isOneToOne: false
      referencedRelation: "questionnaire_versions"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"questionnaire_templates": {
                  Row: {
                    "created_at": string,"description": string | null,"domain": string,"id": string,"name": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"domain"?: string,"id"?: string,"name": string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"domain"?: string,"id"?: string,"name"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "questionnaire_templates_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"questionnaire_versions": {
                  Row: {
                    "created_at": string,"id": string,"published_at": string | null,"status": string,"template_id": string,"updated_at": string,"version": number,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"published_at"?: string | null,"status"?: string,"template_id": string,"updated_at"?: string,"version": number,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"published_at"?: string | null,"status"?: string,"template_id"?: string,"updated_at"?: string,"version"?: number,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "questionnaire_versions_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "questionnaire_versions_workspace_id_template_id_fkey"
      columns: ["workspace_id","template_id"]
isOneToOne: false
      referencedRelation: "questionnaire_templates"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"questions": {
                  Row: {
                    "condition": Json | null,"created_at": string,"evidence_type": string | null,"id": string,"key": string,"options": (string)[],"position": number,"required": boolean,"section": string,"text": string,"type": string,"updated_at": string,"version_id": string,"weight": number,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "condition"?: Json | null,"created_at"?: string,"evidence_type"?: string | null,"id"?: string,"key": string,"options"?: (string)[],"position"?: number,"required"?: boolean,"section"?: string,"text": string,"type"?: string,"updated_at"?: string,"version_id": string,"weight"?: number,"workspace_id": string
                  }
                  Update: {
                    "condition"?: Json | null,"created_at"?: string,"evidence_type"?: string | null,"id"?: string,"key"?: string,"options"?: (string)[],"position"?: number,"required"?: boolean,"section"?: string,"text"?: string,"type"?: string,"updated_at"?: string,"version_id"?: string,"weight"?: number,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "questions_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "questions_workspace_id_version_id_fkey"
      columns: ["workspace_id","version_id"]
isOneToOne: false
      referencedRelation: "questionnaire_versions"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"quotes": {
                  Row: {
                    "amount": number,"created_at": string,"currency": string,"id": string,"notes": string | null,"request_title": string,"selected": boolean,"term_months": number,"updated_at": string,"valid_until": string | null,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"currency"?: string,"id"?: string,"notes"?: string | null,"request_title": string,"selected"?: boolean,"term_months"?: number,"updated_at"?: string,"valid_until"?: string | null,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"currency"?: string,"id"?: string,"notes"?: string | null,"request_title"?: string,"selected"?: boolean,"term_months"?: number,"updated_at"?: string,"valid_until"?: string | null,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "quotes_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "quotes_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "quotes_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"remediation_actions": {
                  Row: {
                    "created_at": string,"due_date": string | null,"finding_id": string,"id": string,"notes": string | null,"owner_id": string | null,"status": string,"title": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"due_date"?: string | null,"finding_id": string,"id"?: string,"notes"?: string | null,"owner_id"?: string | null,"status"?: string,"title": string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"due_date"?: string | null,"finding_id"?: string,"id"?: string,"notes"?: string | null,"owner_id"?: string | null,"status"?: string,"title"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "remediation_actions_workspace_id_finding_id_fkey"
      columns: ["workspace_id","finding_id"]
isOneToOne: false
      referencedRelation: "findings"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "remediation_actions_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "remediation_actions_workspace_id_owner_id_fkey"
      columns: ["workspace_id","owner_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"renewals": {
                  Row: {
                    "auto_renewal": boolean,"contract_id": string,"created_at": string,"dates_verified": boolean,"decided_at": string | null,"decided_by": string | null,"decision": string | null,"decision_reason": string | null,"end_date": string,"id": string,"notice_deadline": string,"owner_id": string | null,"review_pack": Json | null,"stage": string,"updated_at": string,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "auto_renewal"?: boolean,"contract_id": string,"created_at"?: string,"dates_verified"?: boolean,"decided_at"?: string | null,"decided_by"?: string | null,"decision"?: string | null,"decision_reason"?: string | null,"end_date": string,"id"?: string,"notice_deadline": string,"owner_id"?: string | null,"review_pack"?: Json | null,"stage"?: string,"updated_at"?: string,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "auto_renewal"?: boolean,"contract_id"?: string,"created_at"?: string,"dates_verified"?: boolean,"decided_at"?: string | null,"decided_by"?: string | null,"decision"?: string | null,"decision_reason"?: string | null,"end_date"?: string,"id"?: string,"notice_deadline"?: string,"owner_id"?: string | null,"review_pack"?: Json | null,"stage"?: string,"updated_at"?: string,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "renewals_workspace_id_contract_id_fkey"
      columns: ["workspace_id","contract_id"]
isOneToOne: false
      referencedRelation: "contracts"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "renewals_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "renewals_workspace_id_owner_id_fkey"
      columns: ["workspace_id","owner_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "renewals_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "renewals_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"risk_exceptions": {
                  Row: {
                    "accepted_by": string | null,"created_at": string,"expires_at": string,"finding_id": string,"id": string,"rationale": string,"requested_by": string,"status": string,"updated_at": string,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_by"?: string | null,"created_at"?: string,"expires_at": string,"finding_id": string,"id"?: string,"rationale": string,"requested_by": string,"status"?: string,"updated_at"?: string,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "accepted_by"?: string | null,"created_at"?: string,"expires_at"?: string,"finding_id"?: string,"id"?: string,"rationale"?: string,"requested_by"?: string,"status"?: string,"updated_at"?: string,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "risk_exceptions_workspace_id_accepted_by_fkey"
      columns: ["workspace_id","accepted_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "risk_exceptions_workspace_id_finding_id_fkey"
      columns: ["workspace_id","finding_id"]
isOneToOne: false
      referencedRelation: "findings"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "risk_exceptions_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "risk_exceptions_workspace_id_requested_by_fkey"
      columns: ["workspace_id","requested_by"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "risk_exceptions_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "risk_exceptions_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"risk_factor_values": {
                  Row: {
                    "confidence": number | null,"created_at": string,"evidence_id": string | null,"expires_at": string | null,"factor_key": string,"id": string,"observed_at": string,"proposed_by": string,"source": string,"status": string,"updated_at": string,"value": number,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "confidence"?: number | null,"created_at"?: string,"evidence_id"?: string | null,"expires_at"?: string | null,"factor_key": string,"id"?: string,"observed_at"?: string,"proposed_by"?: string,"source": string,"status"?: string,"updated_at"?: string,"value": number,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "confidence"?: number | null,"created_at"?: string,"evidence_id"?: string | null,"expires_at"?: string | null,"factor_key"?: string,"id"?: string,"observed_at"?: string,"proposed_by"?: string,"source"?: string,"status"?: string,"updated_at"?: string,"value"?: number,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "risk_factor_values_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "risk_factor_values_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "risk_factor_values_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"risk_model_factors": {
                  Row: {
                    "created_at": string,"domain": string,"evidence_types": (string)[],"id": string,"key": string,"label": string,"model_id": string,"unknown_value": number,"updated_at": string,"weight": number,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"domain": string,"evidence_types"?: (string)[],"id"?: string,"key": string,"label": string,"model_id": string,"unknown_value"?: number,"updated_at"?: string,"weight": number,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"domain"?: string,"evidence_types"?: (string)[],"id"?: string,"key"?: string,"label"?: string,"model_id"?: string,"unknown_value"?: number,"updated_at"?: string,"weight"?: number,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "risk_model_factors_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "risk_model_factors_workspace_id_model_id_fkey"
      columns: ["workspace_id","model_id"]
isOneToOne: false
      referencedRelation: "risk_models"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"risk_models": {
                  Row: {
                    "active": boolean,"created_at": string,"id": string,"industry": string,"name": string,"updated_at": string,"version": number,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"industry": string,"name": string,"updated_at"?: string,"version": number,"workspace_id": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"industry"?: string,"name"?: string,"updated_at"?: string,"version"?: number,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "risk_models_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"risk_scores": {
                  Row: {
                    "breakdown": NonNullable<Json>,"computed_at": string,"created_at": string,"id": string,"inputs": NonNullable<Json>,"level": string,"model_id": string,"model_version": number,"previous_score": number | null,"reason": string,"score": number,"updated_at": string,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "breakdown": NonNullable<Json>,"computed_at"?: string,"created_at"?: string,"id"?: string,"inputs": NonNullable<Json>,"level": string,"model_id": string,"model_version": number,"previous_score"?: number | null,"reason": string,"score": number,"updated_at"?: string,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "breakdown"?: NonNullable<Json>,"computed_at"?: string,"created_at"?: string,"id"?: string,"inputs"?: NonNullable<Json>,"level"?: string,"model_id"?: string,"model_version"?: number,"previous_score"?: number | null,"reason"?: string,"score"?: number,"updated_at"?: string,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "risk_scores_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "risk_scores_workspace_id_model_id_fkey"
      columns: ["workspace_id","model_id"]
isOneToOne: false
      referencedRelation: "risk_models"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "risk_scores_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "risk_scores_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"saved_views": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"params": string,"resource": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"params": string,"resource": string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"params"?: string,"resource"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "saved_views_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"savings_records": {
                  Row: {
                    "achieved": number,"baseline": number,"created_at": string,"id": string,"method": string,"recorded_on": string,"savings": number | null,"title": string,"updated_at": string,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "achieved": number,"baseline": number,"created_at"?: string,"id"?: string,"method": string,"recorded_on"?: string,"savings"?: never,"title": string,"updated_at"?: string,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "achieved"?: number,"baseline"?: number,"created_at"?: string,"id"?: string,"method"?: string,"recorded_on"?: string,"savings"?: never,"title"?: string,"updated_at"?: string,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "savings_records_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "savings_records_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "savings_records_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"score_overrides": {
                  Row: {
                    "approved_by": string | null,"created_at": string,"expires_at": string,"id": string,"reason": string,"requested_by": string,"score": number,"status": string,"updated_at": string,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_by"?: string | null,"created_at"?: string,"expires_at": string,"id"?: string,"reason": string,"requested_by": string,"score": number,"status"?: string,"updated_at"?: string,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "approved_by"?: string | null,"created_at"?: string,"expires_at"?: string,"id"?: string,"reason"?: string,"requested_by"?: string,"score"?: number,"status"?: string,"updated_at"?: string,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "score_overrides_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "score_overrides_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "score_overrides_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"screening_matches": {
                  Row: {
                    "created_at": string,"decided_at": string | null,"decided_by": string | null,"id": string,"list_name": string,"matched_name": string,"reason": string | null,"score": number,"simulated": boolean,"status": string,"updated_at": string,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"list_name": string,"matched_name": string,"reason"?: string | null,"score": number,"simulated"?: boolean,"status"?: string,"updated_at"?: string,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"id"?: string,"list_name"?: string,"matched_name"?: string,"reason"?: string | null,"score"?: number,"simulated"?: boolean,"status"?: string,"updated_at"?: string,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "screening_matches_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "screening_matches_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "screening_matches_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"sla_metrics": {
                  Row: {
                    "actual": number,"breached": boolean,"created_at": string,"id": string,"metric": string,"period": string,"target": number,"updated_at": string,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actual": number,"breached"?: boolean,"created_at"?: string,"id"?: string,"metric": string,"period": string,"target": number,"updated_at"?: string,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "actual"?: number,"breached"?: boolean,"created_at"?: string,"id"?: string,"metric"?: string,"period"?: string,"target"?: number,"updated_at"?: string,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sla_metrics_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sla_metrics_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "sla_metrics_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"spend_records": {
                  Row: {
                    "amount": number,"category": string,"created_at": string,"department_id": string | null,"id": string,"period": string,"source": string,"updated_at": string,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"category": string,"created_at"?: string,"department_id"?: string | null,"id"?: string,"period": string,"source"?: string,"updated_at"?: string,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "amount"?: number,"category"?: string,"created_at"?: string,"department_id"?: string | null,"id"?: string,"period"?: string,"source"?: string,"updated_at"?: string,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "spend_records_workspace_id_department_id_fkey"
      columns: ["workspace_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "spend_records_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "spend_records_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "spend_records_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"staff": {
                  Row: {
                    "active": boolean,"created_at": string,"department_id": string | null,"email": string,"id": string,"name": string,"role": string,"title": string | null,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"department_id"?: string | null,"email": string,"id"?: string,"name": string,"role": string,"title"?: string | null,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"department_id"?: string | null,"email"?: string,"id"?: string,"name"?: string,"role"?: string,"title"?: string | null,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "staff_workspace_id_department_id_fkey"
      columns: ["workspace_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "staff_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"subscription_records": {
                  Row: {
                    "created_at": string,"id": string,"plan": string,"status": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"plan"?: string,"status"?: string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"plan"?: string,"status"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subscription_records_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: true
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "assignee_id": string | null,"assignee_role": string | null,"created_at": string,"dedupe_key": string | null,"description": string | null,"due_date": string | null,"escalated_at": string | null,"id": string,"link": string | null,"priority": string,"source": string,"status": string,"title": string,"updated_at": string,"vendor_id": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "assignee_id"?: string | null,"assignee_role"?: string | null,"created_at"?: string,"dedupe_key"?: string | null,"description"?: string | null,"due_date"?: string | null,"escalated_at"?: string | null,"id"?: string,"link"?: string | null,"priority"?: string,"source"?: string,"status"?: string,"title": string,"updated_at"?: string,"vendor_id"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "assignee_id"?: string | null,"assignee_role"?: string | null,"created_at"?: string,"dedupe_key"?: string | null,"description"?: string | null,"due_date"?: string | null,"escalated_at"?: string | null,"id"?: string,"link"?: string | null,"priority"?: string,"source"?: string,"status"?: string,"title"?: string,"updated_at"?: string,"vendor_id"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_workspace_id_assignee_id_fkey"
      columns: ["workspace_id","assignee_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "tasks_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "tasks_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "tasks_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"vendor_contacts": {
                  Row: {
                    "consent_basis": string | null,"consent_recorded_at": string | null,"created_at": string,"email": string,"id": string,"is_primary": boolean,"name": string,"phone": string | null,"title": string | null,"updated_at": string,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "consent_basis"?: string | null,"consent_recorded_at"?: string | null,"created_at"?: string,"email": string,"id"?: string,"is_primary"?: boolean,"name": string,"phone"?: string | null,"title"?: string | null,"updated_at"?: string,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "consent_basis"?: string | null,"consent_recorded_at"?: string | null,"created_at"?: string,"email"?: string,"id"?: string,"is_primary"?: boolean,"name"?: string,"phone"?: string | null,"title"?: string | null,"updated_at"?: string,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vendor_contacts_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vendor_contacts_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "vendor_contacts_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"vendor_identifiers": {
                  Row: {
                    "created_at": string,"id": string,"type": string,"updated_at": string,"value": string,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"type": string,"updated_at"?: string,"value": string,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"type"?: string,"updated_at"?: string,"value"?: string,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vendor_identifiers_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vendor_identifiers_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "vendor_identifiers_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"vendor_relationships": {
                  Row: {
                    "created_at": string,"id": string,"location": string | null,"related_name": string,"relationship": string,"service": string | null,"updated_at": string,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"location"?: string | null,"related_name": string,"relationship"?: string,"service"?: string | null,"updated_at"?: string,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"location"?: string | null,"related_name"?: string,"relationship"?: string,"service"?: string | null,"updated_at"?: string,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vendor_relationships_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vendor_relationships_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "vendor_relationships_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"vendor_services": {
                  Row: {
                    "created_at": string,"criticality": string | null,"description": string | null,"id": string,"name": string,"updated_at": string,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"criticality"?: string | null,"description"?: string | null,"id"?: string,"name": string,"updated_at"?: string,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"criticality"?: string | null,"description"?: string | null,"id"?: string,"name"?: string,"updated_at"?: string,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vendor_services_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vendor_services_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "vendor_services_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"vendor_status_history": {
                  Row: {
                    "changed_by": string | null,"created_at": string,"from_status": string | null,"id": string,"reason": string | null,"to_status": string,"updated_at": string,"vendor_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_by"?: string | null,"created_at"?: string,"from_status"?: string | null,"id"?: string,"reason"?: string | null,"to_status": string,"updated_at"?: string,"vendor_id": string,"workspace_id": string
                  }
                  Update: {
                    "changed_by"?: string | null,"created_at"?: string,"from_status"?: string | null,"id"?: string,"reason"?: string | null,"to_status"?: string,"updated_at"?: string,"vendor_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vendor_status_history_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "vendor_status_history_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendor_overview"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "vendor_status_history_workspace_id_vendor_id_fkey"
      columns: ["workspace_id","vendor_id"]
isOneToOne: false
      referencedRelation: "vendors"
      referencedColumns: ["workspace_id","id"]
    }
                  ]
                },"vendors": {
                  Row: {
                    "annual_value": number | null,"blockers": string | null,"business_owner_id": string | null,"category": string,"created_at": string,"currency": string,"data_types": (string)[],"department_id": string | null,"description": string | null,"domain": string | null,"id": string,"inherent_score": number | null,"legal_name": string | null,"locations": (string)[],"name": string,"needs_rescore": boolean,"next_review_date": string | null,"ownership": string | null,"registration_number": string | null,"single_source": boolean,"stage_due_date": string | null,"stage_entered_at": string,"status": string,"system_access": (string)[],"tax_id": string | null,"tier": string | null,"updated_at": string,"website": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "annual_value"?: number | null,"blockers"?: string | null,"business_owner_id"?: string | null,"category"?: string,"created_at"?: string,"currency"?: string,"data_types"?: (string)[],"department_id"?: string | null,"description"?: string | null,"domain"?: string | null,"id"?: string,"inherent_score"?: number | null,"legal_name"?: string | null,"locations"?: (string)[],"name": string,"needs_rescore"?: boolean,"next_review_date"?: string | null,"ownership"?: string | null,"registration_number"?: string | null,"single_source"?: boolean,"stage_due_date"?: string | null,"stage_entered_at"?: string,"status"?: string,"system_access"?: (string)[],"tax_id"?: string | null,"tier"?: string | null,"updated_at"?: string,"website"?: string | null,"workspace_id": string
                  }
                  Update: {
                    "annual_value"?: number | null,"blockers"?: string | null,"business_owner_id"?: string | null,"category"?: string,"created_at"?: string,"currency"?: string,"data_types"?: (string)[],"department_id"?: string | null,"description"?: string | null,"domain"?: string | null,"id"?: string,"inherent_score"?: number | null,"legal_name"?: string | null,"locations"?: (string)[],"name"?: string,"needs_rescore"?: boolean,"next_review_date"?: string | null,"ownership"?: string | null,"registration_number"?: string | null,"single_source"?: boolean,"stage_due_date"?: string | null,"stage_entered_at"?: string,"status"?: string,"system_access"?: (string)[],"tax_id"?: string | null,"tier"?: string | null,"updated_at"?: string,"website"?: string | null,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "vendors_workspace_id_business_owner_id_fkey"
      columns: ["workspace_id","business_owner_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "vendors_workspace_id_department_id_fkey"
      columns: ["workspace_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "vendors_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"webhook_events": {
                  Row: {
                    "created_at": string,"error": string | null,"event_id": string,"id": string,"provider": string,"status": string,"updated_at": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"error"?: string | null,"event_id": string,"id"?: string,"provider": string,"status": string,"updated_at"?: string,"workspace_id": string
                  }
                  Update: {
                    "created_at"?: string,"error"?: string | null,"event_id"?: string,"id"?: string,"provider"?: string,"status"?: string,"updated_at"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "webhook_events_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"workspace_members": {
                  Row: {
                    "active_staff_id": string | null,"created_at": string,"updated_at": string,"user_id": string,"workspace_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "active_staff_id"?: string | null,"created_at"?: string,"updated_at"?: string,"user_id": string,"workspace_id": string
                  }
                  Update: {
                    "active_staff_id"?: string | null,"created_at"?: string,"updated_at"?: string,"user_id"?: string,"workspace_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "workspace_members_active_staff_id_fkey"
      columns: ["active_staff_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "workspace_members_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                },"workspaces": {
                  Row: {
                    "ai_paused": boolean,"alert_days": (number)[],"base_currency": string,"created_at": string,"id": string,"industry": string,"kind": string,"logo_path": string | null,"name": string,"owner_user_id": string,"risk_appetite": string,"seeded_at": string | null,"setup_completed": boolean,"status": string,"timezone": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_paused"?: boolean,"alert_days"?: (number)[],"base_currency"?: string,"created_at"?: string,"id"?: string,"industry"?: string,"kind"?: string,"logo_path"?: string | null,"name": string,"owner_user_id": string,"risk_appetite"?: string,"seeded_at"?: string | null,"setup_completed"?: boolean,"status"?: string,"timezone"?: string,"updated_at"?: string
                  }
                  Update: {
                    "ai_paused"?: boolean,"alert_days"?: (number)[],"base_currency"?: string,"created_at"?: string,"id"?: string,"industry"?: string,"kind"?: string,"logo_path"?: string | null,"name"?: string,"owner_user_id"?: string,"risk_appetite"?: string,"seeded_at"?: string | null,"setup_completed"?: boolean,"status"?: string,"timezone"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "vendor_overview": {
                  Row: {
                    "annual_value": number | null,"blockers": string | null,"business_owner_id": string | null,"category": string,"created_at": string,"currency": string,"data_types": (string)[],"department_id": string | null,"description": string | null,"domain": string | null,"id": string,"inherent_score": number | null,"legal_name": string | null,"level": string | null,"locations": (string)[],"name": string,"needs_rescore": boolean,"next_review_date": string | null,"open_findings": number | null,"owner_name": string | null,"ownership": string | null,"registration_number": string | null,"score": number | null,"scored_at": string | null,"single_source": boolean,"stage_due_date": string | null,"stage_entered_at": string,"status": string,"system_access": (string)[],"tax_id": string | null,"tier": string | null,"updated_at": string,"website": string | null,"workspace_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "vendors_workspace_id_business_owner_id_fkey"
      columns: ["workspace_id","business_owner_id"]
isOneToOne: false
      referencedRelation: "staff"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "vendors_workspace_id_department_id_fkey"
      columns: ["workspace_id","department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["workspace_id","id"]
    },{
      foreignKeyName: "vendors_workspace_id_fkey"
      columns: ["workspace_id"]
isOneToOne: false
      referencedRelation: "workspaces"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "ai_spend_today":
{ Args: { "p_cost"?: number }; Returns: number
                           },
"apply_approval":
{ Args: { "p_comment": string,"p_request": string,"p_staff": string,"p_status": string }; Returns: undefined
                           },
"claim_jobs":
{ Args: { "p_limit": number,"p_workspace": string }; Returns: {
              "attempts": number,
"created_at": string,
"dedupe_key": string | null,
"id": string,
"kind": string,
"last_error": string | null,
"max_attempts": number,
"payload": NonNullable<Json>,
"run_after": string,
"status": string,
"updated_at": string,
"workspace_id": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "outbox_jobs"
        isOneToOne: false
        isSetofReturn: true
      } },
"create_purchase_order":
{ Args: { "p_header": Json,"p_items": Json }; Returns: string
                           },
"decide_approval_step":
{ Args: { "p_approve": boolean,"p_comment": string,"p_conditions": string,"p_staff": string,"p_step": string }; Returns: string
                           },
"delete_my_data":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"hit_rate_limit":
{ Args: { "p_key": string,"p_max": number,"p_window_seconds": number }; Returns: boolean
                           },
"match_knowledge":
{ Args: { "p_embedding": string,"p_limit"?: number,"p_workspace": string }; Returns: {
              "content": string,"document_id": string,"similarity": number,"title": string
            }[]
                           },
"open_approval":
{ Args: { "p_request": Json,"p_steps": Json }; Returns: string
                           },
"portal_comment":
{ Args: { "p_assignment": string,"p_body": string,"p_question": string,"p_token": string }; Returns: undefined
                           },
"portal_save":
{ Args: { "p_answers": Json,"p_assignment": string,"p_submit": boolean,"p_token": string }; Returns: undefined
                           },
"portal_upload_done":
{ Args: { "p_assignment": string,"p_file_name": string,"p_path": string,"p_question": string,"p_token": string }; Returns: string
                           },
"portal_upload_path":
{ Args: { "p_assignment": string,"p_extension": string,"p_token": string }; Returns: string
                           },
"portal_view":
{ Args: { "p_token": string }; Returns: Json
                           },
"purge_abandoned":
{ Args: { "p_days"?: number }; Returns: Json
                           },
"run_scheduled_checks":
{ Args: { "p_workspace"?: string }; Returns: Json
                           },
"transition_vendor":
{ Args: { "p_from": string,"p_reason": string,"p_staff": string,"p_to": string,"p_vendor": string }; Returns: undefined
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
