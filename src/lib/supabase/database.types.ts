
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "_oceanx_migrations": {
                  Row: {
                    "applied_at": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "applied_at"?: string,"name": string
                  }
                  Update: {
                    "applied_at"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"ai_activity_logs": {
                  Row: {
                    "action": string,"created_at": string,"details": NonNullable<Json>,"employee_id": string | null,"id": string,"level": string,"task_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"created_at"?: string,"details"?: NonNullable<Json>,"employee_id"?: string | null,"id"?: string,"level"?: string,"task_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"created_at"?: string,"details"?: NonNullable<Json>,"employee_id"?: string | null,"id"?: string,"level"?: string,"task_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_activity_logs_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "ai_employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_activity_logs_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "ai_tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_approvals": {
                  Row: {
                    "action_type": string,"approval_number": string,"created_at": string,"decided_at": string | null,"decided_by": string | null,"decision_comment": string | null,"executed_at": string | null,"execution_result": Json | null,"id": string,"payload": NonNullable<Json>,"requested_by_employee_id": string | null,"requested_by_user": string | null,"status": string,"summary": string | null,"target_id": string | null,"target_table": string | null,"task_id": string | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action_type": string,"approval_number"?: string,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decision_comment"?: string | null,"executed_at"?: string | null,"execution_result"?: Json | null,"id"?: string,"payload"?: NonNullable<Json>,"requested_by_employee_id"?: string | null,"requested_by_user"?: string | null,"status"?: string,"summary"?: string | null,"target_id"?: string | null,"target_table"?: string | null,"task_id"?: string | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "action_type"?: string,"approval_number"?: string,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"decision_comment"?: string | null,"executed_at"?: string | null,"execution_result"?: Json | null,"id"?: string,"payload"?: NonNullable<Json>,"requested_by_employee_id"?: string | null,"requested_by_user"?: string | null,"status"?: string,"summary"?: string | null,"target_id"?: string | null,"target_table"?: string | null,"task_id"?: string | null,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_approvals_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_approvals_requested_by_employee_id_fkey"
      columns: ["requested_by_employee_id"]
isOneToOne: false
      referencedRelation: "ai_employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_approvals_requested_by_user_fkey"
      columns: ["requested_by_user"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_approvals_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "ai_tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_conversations": {
                  Row: {
                    "ceo_read_at": string | null,"channel": string,"created_at": string,"employee_id": string,"id": string,"started_by_employee": boolean,"title": string | null,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "ceo_read_at"?: string | null,"channel"?: string,"created_at"?: string,"employee_id": string,"id"?: string,"started_by_employee"?: boolean,"title"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "ceo_read_at"?: string | null,"channel"?: string,"created_at"?: string,"employee_id"?: string,"id"?: string,"started_by_employee"?: boolean,"title"?: string | null,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_conversations_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "ai_employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_conversations_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_employees": {
                  Row: {
                    "allowed_tools": (string)[],"avatar_color": string,"created_at": string,"department": string,"designation": string,"effort": string,"id": string,"is_executive": boolean,"job_description": string,"max_tokens": number,"model": string,"name": string,"reports_to": string | null,"responsibilities": (string)[],"slug": string,"sort_order": number,"status": string,"system_prompt_override": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "allowed_tools"?: (string)[],"avatar_color"?: string,"created_at"?: string,"department": string,"designation": string,"effort"?: string,"id"?: string,"is_executive"?: boolean,"job_description": string,"max_tokens"?: number,"model"?: string,"name": string,"reports_to"?: string | null,"responsibilities"?: (string)[],"slug": string,"sort_order"?: number,"status"?: string,"system_prompt_override"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "allowed_tools"?: (string)[],"avatar_color"?: string,"created_at"?: string,"department"?: string,"designation"?: string,"effort"?: string,"id"?: string,"is_executive"?: boolean,"job_description"?: string,"max_tokens"?: number,"model"?: string,"name"?: string,"reports_to"?: string | null,"responsibilities"?: (string)[],"slug"?: string,"sort_order"?: number,"status"?: string,"system_prompt_override"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"ai_meeting_messages": {
                  Row: {
                    "content": string,"created_at": string,"employee_id": string | null,"id": string,"meeting_id": string,"round": number | null,"speaker_type": string,"tool_events": NonNullable<Json>,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"created_at"?: string,"employee_id"?: string | null,"id"?: string,"meeting_id": string,"round"?: number | null,"speaker_type": string,"tool_events"?: NonNullable<Json>,"user_id"?: string | null
                  }
                  Update: {
                    "content"?: string,"created_at"?: string,"employee_id"?: string | null,"id"?: string,"meeting_id"?: string,"round"?: number | null,"speaker_type"?: string,"tool_events"?: NonNullable<Json>,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_meeting_messages_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "ai_employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_meeting_messages_meeting_id_fkey"
      columns: ["meeting_id"]
isOneToOne: false
      referencedRelation: "ai_meetings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_meeting_messages_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_meetings": {
                  Row: {
                    "action_items": NonNullable<Json>,"agenda": string,"chair_id": string,"concluded_at": string | null,"cost_usd": number,"created_at": string,"created_by": string | null,"current_round": number,"decisions": NonNullable<Json>,"error": string | null,"id": string,"kind": string,"meeting_number": string,"next_speaker": number,"participant_ids": (string)[],"rounds": number,"status": string,"summary": string | null,"title": string,"turn_seq": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action_items"?: NonNullable<Json>,"agenda"?: string,"chair_id": string,"concluded_at"?: string | null,"cost_usd"?: number,"created_at"?: string,"created_by"?: string | null,"current_round"?: number,"decisions"?: NonNullable<Json>,"error"?: string | null,"id"?: string,"kind"?: string,"meeting_number"?: string,"next_speaker"?: number,"participant_ids": (string)[],"rounds"?: number,"status"?: string,"summary"?: string | null,"title": string,"turn_seq"?: number,"updated_at"?: string
                  }
                  Update: {
                    "action_items"?: NonNullable<Json>,"agenda"?: string,"chair_id"?: string,"concluded_at"?: string | null,"cost_usd"?: number,"created_at"?: string,"created_by"?: string | null,"current_round"?: number,"decisions"?: NonNullable<Json>,"error"?: string | null,"id"?: string,"kind"?: string,"meeting_number"?: string,"next_speaker"?: number,"participant_ids"?: (string)[],"rounds"?: number,"status"?: string,"summary"?: string | null,"title"?: string,"turn_seq"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_meetings_chair_id_fkey"
      columns: ["chair_id"]
isOneToOne: false
      referencedRelation: "ai_employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_meetings_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_memories": {
                  Row: {
                    "content": string,"created_at": string,"created_by_employee_id": string | null,"created_by_user": string | null,"employee_id": string | null,"id": string,"source": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content": string,"created_at"?: string,"created_by_employee_id"?: string | null,"created_by_user"?: string | null,"employee_id"?: string | null,"id"?: string,"source"?: string
                  }
                  Update: {
                    "content"?: string,"created_at"?: string,"created_by_employee_id"?: string | null,"created_by_user"?: string | null,"employee_id"?: string | null,"id"?: string,"source"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_memories_created_by_employee_id_fkey"
      columns: ["created_by_employee_id"]
isOneToOne: false
      referencedRelation: "ai_employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_memories_created_by_user_fkey"
      columns: ["created_by_user"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_memories_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "ai_employees"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_messages": {
                  Row: {
                    "api_content": Json | null,"attachments": NonNullable<Json>,"content": string,"conversation_id": string,"created_at": string,"id": string,"role": string,"task_id": string | null,"tool_events": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "api_content"?: Json | null,"attachments"?: NonNullable<Json>,"content"?: string,"conversation_id": string,"created_at"?: string,"id"?: string,"role": string,"task_id"?: string | null,"tool_events"?: NonNullable<Json>
                  }
                  Update: {
                    "api_content"?: Json | null,"attachments"?: NonNullable<Json>,"content"?: string,"conversation_id"?: string,"created_at"?: string,"id"?: string,"role"?: string,"task_id"?: string | null,"tool_events"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "ai_conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_messages_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "ai_tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_task_outputs": {
                  Row: {
                    "content": string | null,"created_at": string,"data": Json | null,"employee_id": string | null,"file_name": string | null,"id": string,"mime_type": string | null,"output_type": string,"size_bytes": number | null,"storage_path": string | null,"task_id": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content"?: string | null,"created_at"?: string,"data"?: Json | null,"employee_id"?: string | null,"file_name"?: string | null,"id"?: string,"mime_type"?: string | null,"output_type": string,"size_bytes"?: number | null,"storage_path"?: string | null,"task_id": string,"title": string
                  }
                  Update: {
                    "content"?: string | null,"created_at"?: string,"data"?: Json | null,"employee_id"?: string | null,"file_name"?: string | null,"id"?: string,"mime_type"?: string | null,"output_type"?: string,"size_bytes"?: number | null,"storage_path"?: string | null,"task_id"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_task_outputs_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "ai_employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_task_outputs_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "ai_tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_tasks": {
                  Row: {
                    "attempts": number,"completed_at": string | null,"conversation_id": string | null,"created_at": string,"created_by_employee_id": string | null,"created_by_user": string | null,"deadline": string | null,"description": string,"employee_id": string,"error": string | null,"id": string,"input": NonNullable<Json>,"max_attempts": number,"parent_task_id": string | null,"priority": string,"requires_approval": boolean,"result_summary": string | null,"started_at": string | null,"status": string,"task_number": string,"task_type": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"completed_at"?: string | null,"conversation_id"?: string | null,"created_at"?: string,"created_by_employee_id"?: string | null,"created_by_user"?: string | null,"deadline"?: string | null,"description": string,"employee_id": string,"error"?: string | null,"id"?: string,"input"?: NonNullable<Json>,"max_attempts"?: number,"parent_task_id"?: string | null,"priority"?: string,"requires_approval"?: boolean,"result_summary"?: string | null,"started_at"?: string | null,"status"?: string,"task_number"?: string,"task_type"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "attempts"?: number,"completed_at"?: string | null,"conversation_id"?: string | null,"created_at"?: string,"created_by_employee_id"?: string | null,"created_by_user"?: string | null,"deadline"?: string | null,"description"?: string,"employee_id"?: string,"error"?: string | null,"id"?: string,"input"?: NonNullable<Json>,"max_attempts"?: number,"parent_task_id"?: string | null,"priority"?: string,"requires_approval"?: boolean,"result_summary"?: string | null,"started_at"?: string | null,"status"?: string,"task_number"?: string,"task_type"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_tasks_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "ai_conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_tasks_created_by_employee_id_fkey"
      columns: ["created_by_employee_id"]
isOneToOne: false
      referencedRelation: "ai_employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_tasks_created_by_user_fkey"
      columns: ["created_by_user"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_tasks_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "ai_employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_tasks_parent_task_id_fkey"
      columns: ["parent_task_id"]
isOneToOne: false
      referencedRelation: "ai_tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_usage": {
                  Row: {
                    "cache_read_tokens": number,"cache_write_tokens": number,"conversation_id": string | null,"cost_usd": number,"created_at": string,"employee_id": string | null,"error": string | null,"id": string,"input_tokens": number,"latency_ms": number | null,"model": string,"output_tokens": number,"provider": string,"purpose": string,"success": boolean,"task_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cache_read_tokens"?: number,"cache_write_tokens"?: number,"conversation_id"?: string | null,"cost_usd"?: number,"created_at"?: string,"employee_id"?: string | null,"error"?: string | null,"id"?: string,"input_tokens"?: number,"latency_ms"?: number | null,"model": string,"output_tokens"?: number,"provider"?: string,"purpose"?: string,"success"?: boolean,"task_id"?: string | null
                  }
                  Update: {
                    "cache_read_tokens"?: number,"cache_write_tokens"?: number,"conversation_id"?: string | null,"cost_usd"?: number,"created_at"?: string,"employee_id"?: string | null,"error"?: string | null,"id"?: string,"input_tokens"?: number,"latency_ms"?: number | null,"model"?: string,"output_tokens"?: number,"provider"?: string,"purpose"?: string,"success"?: boolean,"task_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_usage_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "ai_conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_usage_employee_id_fkey"
      columns: ["employee_id"]
isOneToOne: false
      referencedRelation: "ai_employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_usage_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "ai_tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"actor_label": string | null,"actor_type": string,"after_data": Json | null,"before_data": Json | null,"created_at": string,"entity_id": string | null,"entity_type": string,"id": string,"ip_hash": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"actor_label"?: string | null,"actor_type"?: string,"after_data"?: Json | null,"before_data"?: Json | null,"created_at"?: string,"entity_id"?: string | null,"entity_type": string,"id"?: string,"ip_hash"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"actor_label"?: string | null,"actor_type"?: string,"after_data"?: Json | null,"before_data"?: Json | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string,"id"?: string,"ip_hash"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"cart_items": {
                  Row: {
                    "cart_id": string,"created_at": string,"id": string,"product_id": string,"quantity": number
                  }
                  ComputedFields: never
                  Insert: {
                    "cart_id": string,"created_at"?: string,"id"?: string,"product_id": string,"quantity"?: number
                  }
                  Update: {
                    "cart_id"?: string,"created_at"?: string,"id"?: string,"product_id"?: string,"quantity"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "cart_items_cart_id_fkey"
      columns: ["cart_id"]
isOneToOne: false
      referencedRelation: "carts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cart_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"carts": {
                  Row: {
                    "converted_order_id": string | null,"created_at": string,"currency": string,"id": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "converted_order_id"?: string | null,"created_at"?: string,"currency"?: string,"id"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "converted_order_id"?: string | null,"created_at"?: string,"currency"?: string,"id"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "carts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"customers": {
                  Row: {
                    "country": string | null,"created_at": string,"email": string,"full_name": string | null,"id": string,"internal_notes": string | null,"is_blocked": boolean,"orders_count": number,"paid_orders": number,"phone": string | null,"profile_id": string | null,"total_spent_mvr": number,"total_spent_usd": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "country"?: string | null,"created_at"?: string,"email": string,"full_name"?: string | null,"id"?: string,"internal_notes"?: string | null,"is_blocked"?: boolean,"orders_count"?: number,"paid_orders"?: number,"phone"?: string | null,"profile_id"?: string | null,"total_spent_mvr"?: number,"total_spent_usd"?: number,"updated_at"?: string
                  }
                  Update: {
                    "country"?: string | null,"created_at"?: string,"email"?: string,"full_name"?: string | null,"id"?: string,"internal_notes"?: string | null,"is_blocked"?: boolean,"orders_count"?: number,"paid_orders"?: number,"phone"?: string | null,"profile_id"?: string | null,"total_spent_mvr"?: number,"total_spent_usd"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "customers_profile_id_fkey"
      columns: ["profile_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"discount_codes": {
                  Row: {
                    "code": string,"created_at": string,"created_by": string | null,"currency": string | null,"description": string | null,"discount_type": string,"ends_at": string | null,"id": string,"is_active": boolean,"max_uses": number | null,"min_order_amount": number | null,"per_customer_limit": number | null,"product_ids": (string)[] | null,"starts_at": string | null,"updated_at": string,"uses_count": number,"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"created_by"?: string | null,"currency"?: string | null,"description"?: string | null,"discount_type": string,"ends_at"?: string | null,"id"?: string,"is_active"?: boolean,"max_uses"?: number | null,"min_order_amount"?: number | null,"per_customer_limit"?: number | null,"product_ids"?: (string)[] | null,"starts_at"?: string | null,"updated_at"?: string,"uses_count"?: number,"value": number
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"created_by"?: string | null,"currency"?: string | null,"description"?: string | null,"discount_type"?: string,"ends_at"?: string | null,"id"?: string,"is_active"?: boolean,"max_uses"?: number | null,"min_order_amount"?: number | null,"per_customer_limit"?: number | null,"product_ids"?: (string)[] | null,"starts_at"?: string | null,"updated_at"?: string,"uses_count"?: number,"value"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "discount_codes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"download_logs": {
                  Row: {
                    "created_at": string,"file_id": string | null,"file_name": string | null,"id": string,"ip_hash": string | null,"permission_id": string | null,"product_id": string | null,"reason": string | null,"status": string,"user_agent": string | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"file_id"?: string | null,"file_name"?: string | null,"id"?: string,"ip_hash"?: string | null,"permission_id"?: string | null,"product_id"?: string | null,"reason"?: string | null,"status": string,"user_agent"?: string | null,"user_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"file_id"?: string | null,"file_name"?: string | null,"id"?: string,"ip_hash"?: string | null,"permission_id"?: string | null,"product_id"?: string | null,"reason"?: string | null,"status"?: string,"user_agent"?: string | null,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "download_logs_file_id_fkey"
      columns: ["file_id"]
isOneToOne: false
      referencedRelation: "product_files"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "download_logs_permission_id_fkey"
      columns: ["permission_id"]
isOneToOne: false
      referencedRelation: "download_permissions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "download_logs_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "download_logs_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"download_permissions": {
                  Row: {
                    "created_at": string,"downloads_used": number,"expires_at": string | null,"id": string,"max_downloads": number,"order_id": string,"order_item_id": string,"product_id": string,"revoke_reason": string | null,"revoked_at": string | null,"revoked_by": string | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"downloads_used"?: number,"expires_at"?: string | null,"id"?: string,"max_downloads": number,"order_id": string,"order_item_id": string,"product_id": string,"revoke_reason"?: string | null,"revoked_at"?: string | null,"revoked_by"?: string | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"downloads_used"?: number,"expires_at"?: string | null,"id"?: string,"max_downloads"?: number,"order_id"?: string,"order_item_id"?: string,"product_id"?: string,"revoke_reason"?: string | null,"revoked_at"?: string | null,"revoked_by"?: string | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "download_permissions_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "download_permissions_order_item_id_fkey"
      columns: ["order_item_id"]
isOneToOne: true
      referencedRelation: "order_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "download_permissions_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "download_permissions_revoked_by_fkey"
      columns: ["revoked_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "download_permissions_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"email_logs": {
                  Row: {
                    "campaign_id": string | null,"created_at": string,"error": string | null,"events": NonNullable<Json>,"id": string,"order_id": string | null,"provider": string,"provider_message_id": string | null,"status": string,"subject": string,"template": string,"to_email": string,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_id"?: string | null,"created_at"?: string,"error"?: string | null,"events"?: NonNullable<Json>,"id"?: string,"order_id"?: string | null,"provider"?: string,"provider_message_id"?: string | null,"status"?: string,"subject": string,"template": string,"to_email": string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "campaign_id"?: string | null,"created_at"?: string,"error"?: string | null,"events"?: NonNullable<Json>,"id"?: string,"order_id"?: string | null,"provider"?: string,"provider_message_id"?: string | null,"status"?: string,"subject"?: string,"template"?: string,"to_email"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "email_logs_campaign_id_fkey"
      columns: ["campaign_id"]
isOneToOne: false
      referencedRelation: "marketing_campaigns"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "email_logs_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "email_logs_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"exchange_rates": {
                  Row: {
                    "base_currency": string,"created_at": string,"effective_date": string,"id": string,"quote_currency": string,"rate": number,"recorded_by": string | null,"source": string
                  }
                  ComputedFields: never
                  Insert: {
                    "base_currency"?: string,"created_at"?: string,"effective_date": string,"id"?: string,"quote_currency"?: string,"rate": number,"recorded_by"?: string | null,"source": string
                  }
                  Update: {
                    "base_currency"?: string,"created_at"?: string,"effective_date"?: string,"id"?: string,"quote_currency"?: string,"rate"?: number,"recorded_by"?: string | null,"source"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "exchange_rates_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"expenses": {
                  Row: {
                    "amount": number,"category": string,"created_at": string,"currency": string,"description": string,"expense_date": string,"id": string,"recorded_by": string | null,"source": string,"vendor": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"category": string,"created_at"?: string,"currency": string,"description": string,"expense_date"?: string,"id"?: string,"recorded_by"?: string | null,"source"?: string,"vendor"?: string | null
                  }
                  Update: {
                    "amount"?: number,"category"?: string,"created_at"?: string,"currency"?: string,"description"?: string,"expense_date"?: string,"id"?: string,"recorded_by"?: string | null,"source"?: string,"vendor"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "expenses_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"factory_projects": {
                  Row: {
                    "created_at": string,"created_by": string | null,"error": string | null,"id": string,"idea": string,"product_id": string | null,"qa_report": Json | null,"revision": number,"root_task_id": string | null,"spec": Json | null,"stage_log": NonNullable<Json>,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"error"?: string | null,"id"?: string,"idea": string,"product_id"?: string | null,"qa_report"?: Json | null,"revision"?: number,"root_task_id"?: string | null,"spec"?: Json | null,"stage_log"?: NonNullable<Json>,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"error"?: string | null,"id"?: string,"idea"?: string,"product_id"?: string | null,"qa_report"?: Json | null,"revision"?: number,"root_task_id"?: string | null,"spec"?: Json | null,"stage_log"?: NonNullable<Json>,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "factory_projects_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "factory_projects_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "factory_projects_root_task_id_fkey"
      columns: ["root_task_id"]
isOneToOne: false
      referencedRelation: "ai_tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"jobs": {
                  Row: {
                    "attempts": number,"created_at": string,"dedupe_key": string | null,"finished_at": string | null,"id": number,"last_error": string | null,"locked_by": string | null,"locked_until": string | null,"max_attempts": number,"payload": NonNullable<Json>,"priority": number,"result": Json | null,"run_at": string,"status": string,"type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"created_at"?: string,"dedupe_key"?: string | null,"finished_at"?: string | null,"id"?: never,"last_error"?: string | null,"locked_by"?: string | null,"locked_until"?: string | null,"max_attempts"?: number,"payload"?: NonNullable<Json>,"priority"?: number,"result"?: Json | null,"run_at"?: string,"status"?: string,"type": string,"updated_at"?: string
                  }
                  Update: {
                    "attempts"?: number,"created_at"?: string,"dedupe_key"?: string | null,"finished_at"?: string | null,"id"?: never,"last_error"?: string | null,"locked_by"?: string | null,"locked_until"?: string | null,"max_attempts"?: number,"payload"?: NonNullable<Json>,"priority"?: number,"result"?: Json | null,"run_at"?: string,"status"?: string,"type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"marketing_campaigns": {
                  Row: {
                    "campaign_type": string,"channel": string,"content": string,"content_dv": string | null,"created_at": string,"created_by_employee_id": string | null,"created_by_user": string | null,"details": NonNullable<Json>,"id": string,"metrics": NonNullable<Json>,"product_id": string | null,"publish_result": Json | null,"published_at": string | null,"scheduled_for": string | null,"status": string,"task_id": string | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "campaign_type": string,"channel"?: string,"content"?: string,"content_dv"?: string | null,"created_at"?: string,"created_by_employee_id"?: string | null,"created_by_user"?: string | null,"details"?: NonNullable<Json>,"id"?: string,"metrics"?: NonNullable<Json>,"product_id"?: string | null,"publish_result"?: Json | null,"published_at"?: string | null,"scheduled_for"?: string | null,"status"?: string,"task_id"?: string | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "campaign_type"?: string,"channel"?: string,"content"?: string,"content_dv"?: string | null,"created_at"?: string,"created_by_employee_id"?: string | null,"created_by_user"?: string | null,"details"?: NonNullable<Json>,"id"?: string,"metrics"?: NonNullable<Json>,"product_id"?: string | null,"publish_result"?: Json | null,"published_at"?: string | null,"scheduled_for"?: string | null,"status"?: string,"task_id"?: string | null,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "marketing_campaigns_created_by_employee_id_fkey"
      columns: ["created_by_employee_id"]
isOneToOne: false
      referencedRelation: "ai_employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "marketing_campaigns_created_by_user_fkey"
      columns: ["created_by_user"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "marketing_campaigns_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "marketing_campaigns_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "ai_tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"newsletter_subscribers": {
                  Row: {
                    "created_at": string,"email": string,"id": string,"source": string,"status": string,"unsubscribe_token": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"email": string,"id"?: string,"source"?: string,"status"?: string,"unsubscribe_token"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"email"?: string,"id"?: string,"source"?: string,"status"?: string,"unsubscribe_token"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"notifications": {
                  Row: {
                    "body": string | null,"created_at": string,"id": string,"link": string | null,"read_at": string | null,"title": string,"type": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"title": string,"type": string,"user_id"?: string | null
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"title"?: string,"type"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"order_items": {
                  Row: {
                    "created_at": string,"currency": string,"id": string,"line_total": number,"order_id": string,"product_id": string,"product_name": string,"quantity": number,"sku": string,"unit_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"currency": string,"id"?: string,"line_total": number,"order_id": string,"product_id": string,"product_name": string,"quantity"?: number,"sku": string,"unit_price": number
                  }
                  Update: {
                    "created_at"?: string,"currency"?: string,"id"?: string,"line_total"?: number,"order_id"?: string,"product_id"?: string,"product_name"?: string,"quantity"?: number,"sku"?: string,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "order_items_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "cancelled_at": string | null,"country": string,"created_at": string,"currency": string,"customer_id": string | null,"customer_note": string | null,"discount_amount": number,"discount_code": string | null,"discount_code_id": string | null,"email": string,"expires_at": string | null,"full_name": string,"id": string,"order_number": string,"paid_at": string | null,"payment_method": string,"payment_status": Database["public"]['Enums']["payment_status"],"phone": string | null,"refunded_at": string | null,"status": Database["public"]['Enums']["order_status"],"subtotal": number,"total": number,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelled_at"?: string | null,"country": string,"created_at"?: string,"currency": string,"customer_id"?: string | null,"customer_note"?: string | null,"discount_amount"?: number,"discount_code"?: string | null,"discount_code_id"?: string | null,"email": string,"expires_at"?: string | null,"full_name": string,"id"?: string,"order_number"?: string,"paid_at"?: string | null,"payment_method"?: string,"payment_status"?: Database["public"]['Enums']["payment_status"],"phone"?: string | null,"refunded_at"?: string | null,"status"?: Database["public"]['Enums']["order_status"],"subtotal": number,"total": number,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "cancelled_at"?: string | null,"country"?: string,"created_at"?: string,"currency"?: string,"customer_id"?: string | null,"customer_note"?: string | null,"discount_amount"?: number,"discount_code"?: string | null,"discount_code_id"?: string | null,"email"?: string,"expires_at"?: string | null,"full_name"?: string,"id"?: string,"order_number"?: string,"paid_at"?: string | null,"payment_method"?: string,"payment_status"?: Database["public"]['Enums']["payment_status"],"phone"?: string | null,"refunded_at"?: string | null,"status"?: Database["public"]['Enums']["order_status"],"subtotal"?: number,"total"?: number,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "orders_customer_id_fkey"
      columns: ["customer_id"]
isOneToOne: false
      referencedRelation: "customers"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_discount_code_id_fkey"
      columns: ["discount_code_id"]
isOneToOne: false
      referencedRelation: "discount_codes"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "orders_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_receipts": {
                  Row: {
                    "ai_checked_at": string | null,"ai_extraction": Json | null,"ai_flags": (string)[],"created_at": string,"file_name": string,"id": string,"mime_type": string,"order_id": string,"payment_id": string,"sha256": string | null,"size_bytes": number,"storage_path": string,"uploaded_by": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_checked_at"?: string | null,"ai_extraction"?: Json | null,"ai_flags"?: (string)[],"created_at"?: string,"file_name": string,"id"?: string,"mime_type": string,"order_id": string,"payment_id": string,"sha256"?: string | null,"size_bytes": number,"storage_path": string,"uploaded_by": string
                  }
                  Update: {
                    "ai_checked_at"?: string | null,"ai_extraction"?: Json | null,"ai_flags"?: (string)[],"created_at"?: string,"file_name"?: string,"id"?: string,"mime_type"?: string,"order_id"?: string,"payment_id"?: string,"sha256"?: string | null,"size_bytes"?: number,"storage_path"?: string,"uploaded_by"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_receipts_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payment_receipts_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payment_receipts_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payment_settings": {
                  Row: {
                    "account_name": string | null,"account_number": string | null,"bank_name": string | null,"branch": string | null,"created_at": string,"currency": string,"display_name": string,"iban": string | null,"id": string,"instructions": string | null,"instructions_dv": string | null,"is_active": boolean,"payment_window_hours": number,"provider": string,"swift_code": string | null,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "account_name"?: string | null,"account_number"?: string | null,"bank_name"?: string | null,"branch"?: string | null,"created_at"?: string,"currency": string,"display_name": string,"iban"?: string | null,"id"?: string,"instructions"?: string | null,"instructions_dv"?: string | null,"is_active"?: boolean,"payment_window_hours"?: number,"provider"?: string,"swift_code"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "account_name"?: string | null,"account_number"?: string | null,"bank_name"?: string | null,"branch"?: string | null,"created_at"?: string,"currency"?: string,"display_name"?: string,"iban"?: string | null,"id"?: string,"instructions"?: string | null,"instructions_dv"?: string | null,"is_active"?: boolean,"payment_window_hours"?: number,"provider"?: string,"swift_code"?: string | null,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"payments": {
                  Row: {
                    "amount": number,"claimed_paid_at": string | null,"created_at": string,"currency": string,"id": string,"internal_note": string | null,"order_id": string,"payer_name": string | null,"provider": string,"provider_payload": NonNullable<Json>,"rejection_reason": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"status": Database["public"]['Enums']["payment_status"],"submitted_at": string | null,"transaction_reference": string | null,"updated_at": string,"verification_note": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"claimed_paid_at"?: string | null,"created_at"?: string,"currency": string,"id"?: string,"internal_note"?: string | null,"order_id": string,"payer_name"?: string | null,"provider"?: string,"provider_payload"?: NonNullable<Json>,"rejection_reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["payment_status"],"submitted_at"?: string | null,"transaction_reference"?: string | null,"updated_at"?: string,"verification_note"?: string | null
                  }
                  Update: {
                    "amount"?: number,"claimed_paid_at"?: string | null,"created_at"?: string,"currency"?: string,"id"?: string,"internal_note"?: string | null,"order_id"?: string,"payer_name"?: string | null,"provider"?: string,"provider_payload"?: NonNullable<Json>,"rejection_reason"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["payment_status"],"submitted_at"?: string | null,"transaction_reference"?: string | null,"updated_at"?: string,"verification_note"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payments_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "payments_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"product_bundle_items": {
                  Row: {
                    "bundle_product_id": string,"item_product_id": string,"sort_order": number
                  }
                  ComputedFields: never
                  Insert: {
                    "bundle_product_id": string,"item_product_id": string,"sort_order"?: number
                  }
                  Update: {
                    "bundle_product_id"?: string,"item_product_id"?: string,"sort_order"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_bundle_items_bundle_product_id_fkey"
      columns: ["bundle_product_id"]
isOneToOne: false
      referencedRelation: "product_bundles"
      referencedColumns: ["product_id"]
    },{
      foreignKeyName: "product_bundle_items_item_product_id_fkey"
      columns: ["item_product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_bundles": {
                  Row: {
                    "created_at": string,"product_id": string,"savings_note": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"product_id": string,"savings_note"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"product_id"?: string,"savings_note"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_bundles_product_id_fkey"
      columns: ["product_id"]
isOneToOne: true
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_categories": {
                  Row: {
                    "created_at": string,"description": string | null,"icon": string | null,"id": string,"is_active": boolean,"name": string,"name_dv": string | null,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"icon"?: string | null,"id"?: string,"is_active"?: boolean,"name": string,"name_dv"?: string | null,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"icon"?: string | null,"id"?: string,"is_active"?: boolean,"name"?: string,"name_dv"?: string | null,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"product_files": {
                  Row: {
                    "checksum_sha256": string | null,"created_at": string,"file_format": string,"file_name": string,"id": string,"is_active": boolean,"mime_type": string,"product_id": string,"size_bytes": number,"sort_order": number,"storage_path": string,"version_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "checksum_sha256"?: string | null,"created_at"?: string,"file_format": string,"file_name": string,"id"?: string,"is_active"?: boolean,"mime_type": string,"product_id": string,"size_bytes": number,"sort_order"?: number,"storage_path": string,"version_id"?: string | null
                  }
                  Update: {
                    "checksum_sha256"?: string | null,"created_at"?: string,"file_format"?: string,"file_name"?: string,"id"?: string,"is_active"?: boolean,"mime_type"?: string,"product_id"?: string,"size_bytes"?: number,"sort_order"?: number,"storage_path"?: string,"version_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_files_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_files_version_id_fkey"
      columns: ["version_id"]
isOneToOne: false
      referencedRelation: "product_versions"
      referencedColumns: ["id"]
    }
                  ]
                },"product_ideas": {
                  Row: {
                    "ceo_comment": string | null,"created_at": string,"decided_at": string | null,"decided_by": string | null,"factory_project_id": string | null,"id": string,"marketing_angle": string | null,"pitch": string,"proposed_by_employee_id": string | null,"proposed_by_user": string | null,"rationale": string | null,"status": string,"suggested_category_slug": string | null,"suggested_price_mvr": number | null,"suggested_price_usd": number | null,"target_customer": string | null,"task_id": string | null,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ceo_comment"?: string | null,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"factory_project_id"?: string | null,"id"?: string,"marketing_angle"?: string | null,"pitch": string,"proposed_by_employee_id"?: string | null,"proposed_by_user"?: string | null,"rationale"?: string | null,"status"?: string,"suggested_category_slug"?: string | null,"suggested_price_mvr"?: number | null,"suggested_price_usd"?: number | null,"target_customer"?: string | null,"task_id"?: string | null,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "ceo_comment"?: string | null,"created_at"?: string,"decided_at"?: string | null,"decided_by"?: string | null,"factory_project_id"?: string | null,"id"?: string,"marketing_angle"?: string | null,"pitch"?: string,"proposed_by_employee_id"?: string | null,"proposed_by_user"?: string | null,"rationale"?: string | null,"status"?: string,"suggested_category_slug"?: string | null,"suggested_price_mvr"?: number | null,"suggested_price_usd"?: number | null,"target_customer"?: string | null,"task_id"?: string | null,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_ideas_decided_by_fkey"
      columns: ["decided_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_ideas_factory_project_id_fkey"
      columns: ["factory_project_id"]
isOneToOne: false
      referencedRelation: "factory_projects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_ideas_proposed_by_employee_id_fkey"
      columns: ["proposed_by_employee_id"]
isOneToOne: false
      referencedRelation: "ai_employees"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_ideas_proposed_by_user_fkey"
      columns: ["proposed_by_user"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_ideas_task_id_fkey"
      columns: ["task_id"]
isOneToOne: false
      referencedRelation: "ai_tasks"
      referencedColumns: ["id"]
    }
                  ]
                },"product_images": {
                  Row: {
                    "alt": string | null,"created_at": string,"id": string,"kind": string,"product_id": string,"sort_order": number,"storage_path": string | null,"url": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alt"?: string | null,"created_at"?: string,"id"?: string,"kind"?: string,"product_id": string,"sort_order"?: number,"storage_path"?: string | null,"url": string
                  }
                  Update: {
                    "alt"?: string | null,"created_at"?: string,"id"?: string,"kind"?: string,"product_id"?: string,"sort_order"?: number,"storage_path"?: string | null,"url"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_images_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"product_reviews": {
                  Row: {
                    "body": string | null,"created_at": string,"id": string,"product_id": string,"rating": number,"status": string,"title": string | null,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"created_at"?: string,"id"?: string,"product_id": string,"rating": number,"status"?: string,"title"?: string | null,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "body"?: string | null,"created_at"?: string,"id"?: string,"product_id"?: string,"rating"?: number,"status"?: string,"title"?: string | null,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_reviews_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_reviews_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"product_versions": {
                  Row: {
                    "changelog": string | null,"created_at": string,"created_by": string | null,"id": string,"product_id": string,"snapshot": NonNullable<Json>,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "changelog"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"product_id": string,"snapshot"?: NonNullable<Json>,"version": string
                  }
                  Update: {
                    "changelog"?: string | null,"created_at"?: string,"created_by"?: string | null,"id"?: string,"product_id"?: string,"snapshot"?: NonNullable<Json>,"version"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_versions_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "product_versions_product_id_fkey"
      columns: ["product_id"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["id"]
    }
                  ]
                },"products": {
                  Row: {
                    "category_id": string | null,"cover_image_url": string | null,"created_at": string,"created_by": string | null,"description": string | null,"description_dv": string | null,"download_expiry_days": number,"download_limit": number,"factory_project_id": string | null,"file_formats": (string)[],"id": string,"instructions": string | null,"is_bestseller": boolean,"is_featured": boolean,"is_free": boolean,"license_info": string | null,"name": string,"name_dv": string | null,"price_mvr": number | null,"price_usd": number | null,"product_type": string,"published_at": string | null,"rating_avg": number | null,"rating_count": number,"sale_ends_at": string | null,"sale_price_mvr": number | null,"sale_price_usd": number | null,"sale_starts_at": string | null,"sales_count": number,"search_vector": unknown,"seo_description": string | null,"seo_title": string | null,"short_description": string | null,"short_description_dv": string | null,"sku": string,"slug": string,"source": string,"status": Database["public"]['Enums']["product_status"],"tags": (string)[],"total_file_size": number,"updated_at": string,"version": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id"?: string | null,"cover_image_url"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"description_dv"?: string | null,"download_expiry_days"?: number,"download_limit"?: number,"factory_project_id"?: string | null,"file_formats"?: (string)[],"id"?: string,"instructions"?: string | null,"is_bestseller"?: boolean,"is_featured"?: boolean,"is_free"?: boolean,"license_info"?: string | null,"name": string,"name_dv"?: string | null,"price_mvr"?: number | null,"price_usd"?: number | null,"product_type"?: string,"published_at"?: string | null,"rating_avg"?: number | null,"rating_count"?: number,"sale_ends_at"?: string | null,"sale_price_mvr"?: number | null,"sale_price_usd"?: number | null,"sale_starts_at"?: string | null,"sales_count"?: number,"search_vector"?: unknown,"seo_description"?: string | null,"seo_title"?: string | null,"short_description"?: string | null,"short_description_dv"?: string | null,"sku"?: string,"slug": string,"source"?: string,"status"?: Database["public"]['Enums']["product_status"],"tags"?: (string)[],"total_file_size"?: number,"updated_at"?: string,"version"?: string
                  }
                  Update: {
                    "category_id"?: string | null,"cover_image_url"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"description_dv"?: string | null,"download_expiry_days"?: number,"download_limit"?: number,"factory_project_id"?: string | null,"file_formats"?: (string)[],"id"?: string,"instructions"?: string | null,"is_bestseller"?: boolean,"is_featured"?: boolean,"is_free"?: boolean,"license_info"?: string | null,"name"?: string,"name_dv"?: string | null,"price_mvr"?: number | null,"price_usd"?: number | null,"product_type"?: string,"published_at"?: string | null,"rating_avg"?: number | null,"rating_count"?: number,"sale_ends_at"?: string | null,"sale_price_mvr"?: number | null,"sale_price_usd"?: number | null,"sale_starts_at"?: string | null,"sales_count"?: number,"search_vector"?: unknown,"seo_description"?: string | null,"seo_title"?: string | null,"short_description"?: string | null,"short_description_dv"?: string | null,"sku"?: string,"slug"?: string,"source"?: string,"status"?: Database["public"]['Enums']["product_status"],"tags"?: (string)[],"total_file_size"?: number,"updated_at"?: string,"version"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "products_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "product_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "products_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "products_factory_project_fk"
      columns: ["factory_project_id"]
isOneToOne: false
      referencedRelation: "factory_projects"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"country": string | null,"created_at": string,"email": string,"full_name": string | null,"id": string,"last_seen_at": string | null,"marketing_opt_in": boolean,"order_emails": boolean,"phone": string | null,"preferred_currency": string,"preferred_language": string,"role": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"country"?: string | null,"created_at"?: string,"email": string,"full_name"?: string | null,"id": string,"last_seen_at"?: string | null,"marketing_opt_in"?: boolean,"order_emails"?: boolean,"phone"?: string | null,"preferred_currency"?: string,"preferred_language"?: string,"role"?: string,"updated_at"?: string
                  }
                  Update: {
                    "avatar_url"?: string | null,"country"?: string | null,"created_at"?: string,"email"?: string,"full_name"?: string | null,"id"?: string,"last_seen_at"?: string | null,"marketing_opt_in"?: boolean,"order_emails"?: boolean,"phone"?: string | null,"preferred_currency"?: string,"preferred_language"?: string,"role"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_role_fkey"
      columns: ["role"]
isOneToOne: false
      referencedRelation: "roles"
      referencedColumns: ["key"]
    }
                  ]
                },"rate_limits": {
                  Row: {
                    "count": number,"key": string,"window_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "count"?: number,"key": string,"window_start": string
                  }
                  Update: {
                    "count"?: number,"key"?: string,"window_start"?: string
                  }
                  Relationships: [
                    
                  ]
                },"revenue_records": {
                  Row: {
                    "amount": number,"currency": string,"discount_amount": number,"id": string,"kind": string,"order_id": string | null,"payment_id": string | null,"recorded_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"currency": string,"discount_amount"?: number,"id"?: string,"kind": string,"order_id"?: string | null,"payment_id"?: string | null,"recorded_at"?: string
                  }
                  Update: {
                    "amount"?: number,"currency"?: string,"discount_amount"?: number,"id"?: string,"kind"?: string,"order_id"?: string | null,"payment_id"?: string | null,"recorded_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "revenue_records_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "revenue_records_payment_id_fkey"
      columns: ["payment_id"]
isOneToOne: false
      referencedRelation: "payments"
      referencedColumns: ["id"]
    }
                  ]
                },"roles": {
                  Row: {
                    "created_at": string,"description": string | null,"key": string,"name": string,"permissions": NonNullable<Json>,"rank": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"key": string,"name": string,"permissions"?: NonNullable<Json>,"rank"?: number
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"key"?: string,"name"?: string,"permissions"?: NonNullable<Json>,"rank"?: number
                  }
                  Relationships: [
                    
                  ]
                },"store_settings": {
                  Row: {
                    "description": string | null,"is_public": boolean,"is_sensitive": boolean,"key": string,"updated_at": string,"updated_by": string | null,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string | null,"is_public"?: boolean,"is_sensitive"?: boolean,"key": string,"updated_at"?: string,"updated_by"?: string | null,"value": NonNullable<Json>
                  }
                  Update: {
                    "description"?: string | null,"is_public"?: boolean,"is_sensitive"?: boolean,"key"?: string,"updated_at"?: string,"updated_by"?: string | null,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "store_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"support_messages": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"is_internal": boolean,"sender_id": string | null,"sender_type": string,"ticket_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"id"?: string,"is_internal"?: boolean,"sender_id"?: string | null,"sender_type": string,"ticket_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"is_internal"?: boolean,"sender_id"?: string | null,"sender_type"?: string,"ticket_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_messages_ticket_id_fkey"
      columns: ["ticket_id"]
isOneToOne: false
      referencedRelation: "support_tickets"
      referencedColumns: ["id"]
    }
                  ]
                },"support_tickets": {
                  Row: {
                    "category": string,"created_at": string,"email": string,"escalation_reason": string | null,"id": string,"language": string,"name": string | null,"order_id": string | null,"priority": string,"resolved_at": string | null,"satisfaction": number | null,"source": string,"status": string,"subject": string,"ticket_number": string,"updated_at": string,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "category"?: string,"created_at"?: string,"email": string,"escalation_reason"?: string | null,"id"?: string,"language"?: string,"name"?: string | null,"order_id"?: string | null,"priority"?: string,"resolved_at"?: string | null,"satisfaction"?: number | null,"source"?: string,"status"?: string,"subject": string,"ticket_number"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Update: {
                    "category"?: string,"created_at"?: string,"email"?: string,"escalation_reason"?: string | null,"id"?: string,"language"?: string,"name"?: string | null,"order_id"?: string | null,"priority"?: string,"resolved_at"?: string | null,"satisfaction"?: number | null,"source"?: string,"status"?: string,"subject"?: string,"ticket_number"?: string,"updated_at"?: string,"user_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "support_tickets_order_id_fkey"
      columns: ["order_id"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "support_tickets_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "check_rate_limit":
{ Args: { "p_key": string,"p_limit": number,"p_window_seconds": number }; Returns: boolean
                           },
"claim_jobs":
{ Args: { "p_lease_seconds"?: number,"p_limit"?: number,"p_worker": string }; Returns: {
              "attempts": number,
"created_at": string,
"dedupe_key": string | null,
"finished_at": string | null,
"id": number,
"last_error": string | null,
"locked_by": string | null,
"locked_until": string | null,
"max_attempts": number,
"payload": NonNullable<Json>,
"priority": number,
"result": Json | null,
"run_at": string,
"status": string,
"type": string,
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "jobs"
        isOneToOne: false
        isSetofReturn: true
      } },
"consume_download":
{ Args: { "p_permission_id": string,"p_user_id": string }; Returns: {
              "created_at": string,
"downloads_used": number,
"expires_at": string | null,
"id": string,
"max_downloads": number,
"order_id": string,
"order_item_id": string,
"product_id": string,
"revoke_reason": string | null,
"revoked_at": string | null,
"revoked_by": string | null,
"user_id": string
            }
                          SetofOptions: {
        from: "*"
        to: "download_permissions"
        isOneToOne: true
        isSetofReturn: false
      } },
"current_role_key":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"expire_stale_orders":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"fulfill_free_order":
{ Args: { "p_order_id": string }; Returns: Json
                           },
"fulfill_order":
{ Args: { "p_actor": string,"p_note"?: string,"p_order_id": string,"p_payment_id": string }; Returns: Json
                           },
"has_purchased":
{ Args: { "p_product_id": string }; Returns: boolean
                           },
"increment_meeting_cost":
{ Args: { "p_amount": number,"p_meeting_id": string }; Returns: undefined
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_owner":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"promote_to_owner":
{ Args: { "p_email": string }; Returns: string
                           },
"refund_order":
{ Args: { "p_actor": string,"p_order_id": string,"p_reason": string }; Returns: Json
                           }
          }
          Enums: {
            "order_status": "pending_payment"|"payment_review"|"paid"|"cancelled"|"expired"|"refunded","payment_status": "awaiting_payment"|"receipt_submitted"|"under_review"|"verified"|"rejected"|"expired"|"refunded","product_status": "draft"|"ai_processing"|"awaiting_review"|"approved"|"published"|"rejected"|"archived"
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
  "public": {
          Enums: {
            "order_status": ["pending_payment", "payment_review", "paid", "cancelled", "expired", "refunded"],"payment_status": ["awaiting_payment", "receipt_submitted", "under_review", "verified", "rejected", "expired", "refunded"],"product_status": ["draft", "ai_processing", "awaiting_review", "approved", "published", "rejected", "archived"]
          }
        }
} as const
