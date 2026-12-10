export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      ai_corrections: {
        Row: {
          corrected_reply: string
          created_at: string | null
          email_id: string | null
          id: string
          original_reply: string
          tone: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          corrected_reply: string
          created_at?: string | null
          email_id?: string | null
          id?: string
          original_reply: string
          tone?: string | null
          user_id: string
        }
        Update: {
          corrected_reply?: string
          created_at?: string | null
          email_id?: string | null
          id?: string
          original_reply?: string
          tone?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_corrections_email_id_fkey"
            columns: ["email_id"]
            isOneToOne: false
            referencedRelation: "emails"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_insights: {
        Row: {
          answer: string
          created_at: string | null
          id: string
          metadata: Json | null
          query: string | null
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answer: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          query?: string | null
          type: string
          user_id: string
        }
        Update: {
          answer?: string
          created_at?: string | null
          id?: string
          metadata?: Json | null
          query?: string | null
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      ai_job_state: {
        Row: {
          job_name: string
          locked_until: string | null
          paused_at: string | null
          paused_reason: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          job_name: string
          locked_until?: string | null
          paused_at?: string | null
          paused_reason?: string | null
          updated_at?: string
        }
        Update: {
          job_name?: string
          locked_until?: string | null
          paused_at?: string | null
          paused_reason?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      ai_notifications: {
        Row: {
          action_url: string | null
          created_at: string
          dedup_key: string | null
          id: string
          message: string
          read: boolean
          severity: string
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action_url?: string | null
          created_at?: string
          dedup_key?: string | null
          id?: string
          message: string
          read?: boolean
          severity?: string
          type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          action_url?: string | null
          created_at?: string
          dedup_key?: string | null
          id?: string
          message?: string
          read?: boolean
          severity?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          action: string
          created_at: string | null
          endpoint: string | null
          id: string
          ip_address: string | null
          status: string
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string | null
          endpoint?: string | null
          id?: string
          ip_address?: string | null
          status: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string | null
          endpoint?: string | null
          id?: string
          ip_address?: string | null
          status?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      blocked_senders: {
        Row: {
          created_at: string
          id: string
          sender_email: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          sender_email: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          sender_email?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          color: string | null
          created_at: string | null
          id: string
          name: string
          type: Database["public"]["Enums"]["transaction_type"]
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string | null
          id?: string
          name: string
          type: Database["public"]["Enums"]["transaction_type"]
          updated_at?: string | null
          user_id: string
        }
        Update: {
          color?: string | null
          created_at?: string | null
          id?: string
          name?: string
          type?: Database["public"]["Enums"]["transaction_type"]
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      contact_submissions: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
        }
        Relationships: []
      }
      cron_health: {
        Row: {
          job_name: string
          last_error: string | null
          last_error_at: string | null
          last_success_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          job_name: string
          last_error?: string | null
          last_error_at?: string | null
          last_success_at?: string | null
          updated_at?: string
        }
        Update: {
          job_name?: string
          last_error?: string | null
          last_error_at?: string | null
          last_success_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      customers: {
        Row: {
          address: string | null
          city: string | null
          company_name: string | null
          country: string | null
          created_at: string
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          postal_code: string | null
          updated_at: string
          user_id: string
          vat_number: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          city?: string | null
          company_name?: string | null
          country?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          postal_code?: string | null
          updated_at?: string
          user_id: string
          vat_number?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          company_name?: string | null
          country?: string | null
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          postal_code?: string | null
          updated_at?: string
          user_id?: string
          vat_number?: string | null
        }
        Relationships: []
      }
      documents: {
        Row: {
          ai_key_points: Json | null
          ai_risks: Json | null
          ai_summary: string | null
          created_at: string | null
          document_type: Database["public"]["Enums"]["document_type"]
          file_path: string
          id: string
          status: string | null
          title: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_key_points?: Json | null
          ai_risks?: Json | null
          ai_summary?: string | null
          created_at?: string | null
          document_type: Database["public"]["Enums"]["document_type"]
          file_path: string
          id?: string
          status?: string | null
          title: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          ai_key_points?: Json | null
          ai_risks?: Json | null
          ai_summary?: string | null
          created_at?: string | null
          document_type?: Database["public"]["Enums"]["document_type"]
          file_path?: string
          id?: string
          status?: string | null
          title?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      email_category_corrections: {
        Row: {
          corrected_category: string
          correction_count: number
          created_at: string
          email_id: string
          email_snippet: string | null
          email_subject: string | null
          id: string
          original_category: string
          sender_email: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          corrected_category: string
          correction_count?: number
          created_at?: string
          email_id: string
          email_snippet?: string | null
          email_subject?: string | null
          id?: string
          original_category: string
          sender_email?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          corrected_category?: string
          correction_count?: number
          created_at?: string
          email_id?: string
          email_snippet?: string | null
          email_subject?: string | null
          id?: string
          original_category?: string
          sender_email?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      email_connections: {
        Row: {
          access_token: string | null
          consecutive_failures: number
          created_at: string
          email_address: string
          encrypted_password: string | null
          first_failure_at: string | null
          id: string
          imap_host: string | null
          imap_port: number | null
          is_active: boolean | null
          last_sync_at: string | null
          provider: string
          refresh_token: string | null
          scopes: string[] | null
          smtp_host: string | null
          smtp_port: number | null
          sync_error: string | null
          token_expires_at: string | null
          updated_at: string
          use_ssl: boolean | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string | null
          consecutive_failures?: number
          created_at?: string
          email_address: string
          encrypted_password?: string | null
          first_failure_at?: string | null
          id?: string
          imap_host?: string | null
          imap_port?: number | null
          is_active?: boolean | null
          last_sync_at?: string | null
          provider: string
          refresh_token?: string | null
          scopes?: string[] | null
          smtp_host?: string | null
          smtp_port?: number | null
          sync_error?: string | null
          token_expires_at?: string | null
          updated_at?: string
          use_ssl?: boolean | null
          user_id: string
        }
        Update: {
          access_token?: string | null
          consecutive_failures?: number
          created_at?: string
          email_address?: string
          encrypted_password?: string | null
          first_failure_at?: string | null
          id?: string
          imap_host?: string | null
          imap_port?: number | null
          is_active?: boolean | null
          last_sync_at?: string | null
          provider?: string
          refresh_token?: string | null
          scopes?: string[] | null
          smtp_host?: string | null
          smtp_port?: number | null
          sync_error?: string | null
          token_expires_at?: string | null
          updated_at?: string
          use_ssl?: boolean | null
          user_id?: string
        }
        Relationships: []
      }
      email_image_preferences: {
        Row: {
          mode: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          mode?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          mode?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      email_image_trusted_senders: {
        Row: {
          created_at: string
          id: string
          sender_email: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          sender_email: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          sender_email?: string
          user_id?: string
        }
        Relationships: []
      }
      emails: {
        Row: {
          ai_category: string | null
          ai_classified_at: string | null
          ai_urgency: string | null
          attachment_metadata: NonNullable<Json>
          auto_reply_suppressed: boolean
          body_html: string | null
          body_text: string | null
          category_from_correction: boolean
          cc_emails: string[] | null
          connection_id: string | null
          created_at: string
          customer_sentiment: string | null
          draft_data: Json | null
          external_id: string
          folder: string
          follow_up_at: string | null
          follow_up_pending: boolean
          from_email: string
          from_name: string | null
          has_attachments: boolean | null
          id: string
          inbox_returned_at: string | null
          is_read: boolean | null
          is_starred: boolean | null
          labels: string[] | null
          list_unsubscribe: string | null
          list_unsubscribe_post: string | null
          message_id: string | null
          received_at: string
          reference_ids: string[]
          send_at: string | null
          send_error: string | null
          send_payload: Json | null
          send_status: string | null
          smtp_accepted_at: string | null
          snippet: string | null
          snoozed_until: string | null
          spam_move_pending: boolean
          subject: string | null
          thread_id: string | null
          thread_summary: string | null
          thread_summary_updated_at: string | null
          to_emails: string[] | null
          trashed_at: string | null
          undo_until: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_category?: string | null
          ai_classified_at?: string | null
          ai_urgency?: string | null
          attachment_metadata?: NonNullable<Json>
          auto_reply_suppressed?: boolean
          body_html?: string | null
          body_text?: string | null
          category_from_correction?: boolean
          cc_emails?: string[] | null
          connection_id?: string | null
          created_at?: string
          customer_sentiment?: string | null
          draft_data?: Json | null
          external_id: string
          folder?: string
          follow_up_at?: string | null
          follow_up_pending?: boolean
          from_email: string
          from_name?: string | null
          has_attachments?: boolean | null
          id?: string
          inbox_returned_at?: string | null
          is_read?: boolean | null
          is_starred?: boolean | null
          labels?: string[] | null
          list_unsubscribe?: string | null
          list_unsubscribe_post?: string | null
          message_id?: string | null
          received_at: string
          reference_ids?: string[]
          send_at?: string | null
          send_error?: string | null
          send_payload?: Json | null
          send_status?: string | null
          smtp_accepted_at?: string | null
          snippet?: string | null
          snoozed_until?: string | null
          spam_move_pending?: boolean
          subject?: string | null
          thread_id?: string | null
          thread_summary?: string | null
          thread_summary_updated_at?: string | null
          to_emails?: string[] | null
          trashed_at?: string | null
          undo_until?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_category?: string | null
          ai_classified_at?: string | null
          ai_urgency?: string | null
          attachment_metadata?: NonNullable<Json>
          auto_reply_suppressed?: boolean
          body_html?: string | null
          body_text?: string | null
          category_from_correction?: boolean
          cc_emails?: string[] | null
          connection_id?: string | null
          created_at?: string
          customer_sentiment?: string | null
          draft_data?: Json | null
          external_id?: string
          folder?: string
          follow_up_at?: string | null
          follow_up_pending?: boolean
          from_email?: string
          from_name?: string | null
          has_attachments?: boolean | null
          id?: string
          inbox_returned_at?: string | null
          is_read?: boolean | null
          is_starred?: boolean | null
          labels?: string[] | null
          list_unsubscribe?: string | null
          list_unsubscribe_post?: string | null
          message_id?: string | null
          received_at?: string
          reference_ids?: string[]
          send_at?: string | null
          send_error?: string | null
          send_payload?: Json | null
          send_status?: string | null
          smtp_accepted_at?: string | null
          snippet?: string | null
          snoozed_until?: string | null
          spam_move_pending?: boolean
          subject?: string | null
          thread_id?: string | null
          thread_summary?: string | null
          thread_summary_updated_at?: string | null
          to_emails?: string[] | null
          trashed_at?: string | null
          undo_until?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "emails_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "email_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "emails_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: false
            referencedRelation: "email_connections_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          ai_summary: string | null
          amount: number | null
          category: Database["public"]["Enums"]["transaction_category"] | null
          created_at: string | null
          customer_id: string | null
          due_date: string | null
          file_path: string
          id: string
          invoice_date: string | null
          invoice_number: string | null
          status: string | null
          supplier: string | null
          supplier_id: string | null
          updated_at: string | null
          user_id: string
          vat_amount: number | null
        }
        ComputedFields: never
        Insert: {
          ai_summary?: string | null
          amount?: number | null
          category?: Database["public"]["Enums"]["transaction_category"] | null
          created_at?: string | null
          customer_id?: string | null
          due_date?: string | null
          file_path: string
          id?: string
          invoice_date?: string | null
          invoice_number?: string | null
          status?: string | null
          supplier?: string | null
          supplier_id?: string | null
          updated_at?: string | null
          user_id: string
          vat_amount?: number | null
        }
        Update: {
          ai_summary?: string | null
          amount?: number | null
          category?: Database["public"]["Enums"]["transaction_category"] | null
          created_at?: string | null
          customer_id?: string | null
          due_date?: string | null
          file_path?: string
          id?: string
          invoice_date?: string | null
          invoice_number?: string | null
          status?: string | null
          supplier?: string | null
          supplier_id?: string | null
          updated_at?: string | null
          user_id?: string
          vat_amount?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "invoices_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      mail_document_imports: {
        Row: {
          attachment_key: string
          created_at: string
          document_id: string
          email_id: string | null
          file_path: string | null
          id: string
          kind: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_key: string
          created_at?: string
          document_id?: string
          email_id?: string | null
          file_path?: string | null
          id?: string
          kind: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          attachment_key?: string
          created_at?: string
          document_id?: string
          email_id?: string | null
          file_path?: string | null
          id?: string
          kind?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mail_document_imports_email_id_fkey"
            columns: ["email_id"]
            isOneToOne: false
            referencedRelation: "emails"
            referencedColumns: ["id"]
          },
        ]
      }
      mail_preferences: {
        Row: {
          created_at: string
          default_connection_id: string | null
          notification_mode: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_connection_id?: string | null
          notification_mode?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          default_connection_id?: string | null
          notification_mode?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      mail_saved_views: {
        Row: {
          created_at: string
          id: string
          name: string
          query: string
          updated_at: string
          user_id: string
          view: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          query: string
          updated_at?: string
          user_id: string
          view?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          query?: string
          updated_at?: string
          user_id?: string
          view?: string
        }
        Relationships: []
      }
      mail_send_preferences: {
        Row: {
          undo_seconds: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          undo_seconds?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          undo_seconds?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      mail_send_queue_config: {
        Row: {
          apikey: string
          callback_url: string
          singleton: boolean
        }
        ComputedFields: never
        Insert: {
          apikey: string
          callback_url: string
          singleton?: boolean
        }
        Update: {
          apikey?: string
          callback_url?: string
          singleton?: boolean
        }
        Relationships: []
      }
      mail_sync_state: {
        Row: {
          connection_id: string
          lock_token: string | null
          locked_until: string | null
          provider_state: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          connection_id: string
          lock_token?: string | null
          locked_until?: string | null
          provider_state?: NonNullable<Json>
        }
        Update: {
          connection_id?: string
          lock_token?: string | null
          locked_until?: string | null
          provider_state?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "mail_sync_state_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: true
            referencedRelation: "email_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mail_sync_state_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: true
            referencedRelation: "email_connections_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      mail_vacation_replies: {
        Row: {
          audit_id: string
          created_at: string
          last_claimed_at: string
          sender_email: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          audit_id: string
          created_at?: string
          last_claimed_at?: string
          sender_email: string
          updated_at?: string
          user_id: string
        }
        Update: {
          audit_id?: string
          created_at?: string
          last_claimed_at?: string
          sender_email?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      mailbox_preferences: {
        Row: {
          connection_id: string
          created_at: string
          signature: string
          updated_at: string
          user_id: string
          vacation_enabled: boolean
          vacation_end: string | null
          vacation_error: string | null
          vacation_start: string | null
          vacation_text: string
        }
        ComputedFields: never
        Insert: {
          connection_id: string
          created_at?: string
          signature?: string
          updated_at?: string
          user_id: string
          vacation_enabled?: boolean
          vacation_end?: string | null
          vacation_error?: string | null
          vacation_start?: string | null
          vacation_text?: string
        }
        Update: {
          connection_id?: string
          created_at?: string
          signature?: string
          updated_at?: string
          user_id?: string
          vacation_enabled?: boolean
          vacation_end?: string | null
          vacation_error?: string | null
          vacation_start?: string | null
          vacation_text?: string
        }
        Relationships: [
          {
            foreignKeyName: "mailbox_preferences_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: true
            referencedRelation: "email_connections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mailbox_preferences_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: true
            referencedRelation: "email_connections_safe"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          company_name: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          onboarding_completed: boolean
          phone: string | null
          updated_at: string
          vat_number: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          company_name?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          onboarding_completed?: boolean
          phone?: string | null
          updated_at?: string
          vat_number?: string | null
        }
        Update: {
          avatar_url?: string | null
          company_name?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          onboarding_completed?: boolean
          phone?: string | null
          updated_at?: string
          vat_number?: string | null
        }
        Relationships: []
      }
      quote_lines: {
        Row: {
          created_at: string
          description: string
          id: string
          quantity: number
          quote_id: string
          sort_order: number
          total: number
          unit_price: number
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          id?: string
          quantity?: number
          quote_id: string
          sort_order?: number
          total?: number
          unit_price?: number
          vat_rate?: number
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          quantity?: number
          quote_id?: string
          sort_order?: number
          total?: number
          unit_price?: number
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "quote_lines_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "quotes"
            referencedColumns: ["id"]
          },
        ]
      }
      quotes: {
        Row: {
          created_at: string
          customer_id: string | null
          description: string | null
          id: string
          notes: string | null
          quote_number: string | null
          status: string
          subtotal: number | null
          total: number | null
          updated_at: string
          user_id: string
          valid_until: string | null
          vat_amount: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_id?: string | null
          description?: string | null
          id?: string
          notes?: string | null
          quote_number?: string | null
          status?: string
          subtotal?: number | null
          total?: number | null
          updated_at?: string
          user_id: string
          valid_until?: string | null
          vat_amount?: number | null
        }
        Update: {
          created_at?: string
          customer_id?: string | null
          description?: string | null
          id?: string
          notes?: string | null
          quote_number?: string | null
          status?: string
          subtotal?: number | null
          total?: number | null
          updated_at?: string
          user_id?: string
          valid_until?: string | null
          vat_amount?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "quotes_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      receipts: {
        Row: {
          ai_summary: string | null
          amount: number | null
          category: Database["public"]["Enums"]["transaction_category"] | null
          created_at: string | null
          file_path: string
          id: string
          merchant: string | null
          receipt_date: string | null
          status: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_summary?: string | null
          amount?: number | null
          category?: Database["public"]["Enums"]["transaction_category"] | null
          created_at?: string | null
          file_path: string
          id?: string
          merchant?: string | null
          receipt_date?: string | null
          status?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          ai_summary?: string | null
          amount?: number | null
          category?: Database["public"]["Enums"]["transaction_category"] | null
          created_at?: string | null
          file_path?: string
          id?: string
          merchant?: string | null
          receipt_date?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      suppliers: {
        Row: {
          created_at: string
          email: string | null
          iban: string | null
          id: string
          name: string
          updated_at: string
          user_id: string
          vat_number: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          iban?: string | null
          id?: string
          name: string
          updated_at?: string
          user_id: string
          vat_number?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          iban?: string | null
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
          vat_number?: string | null
        }
        Relationships: []
      }
      team_invitations: {
        Row: {
          accepted: boolean | null
          created_at: string | null
          email: string
          expires_at: string
          id: string
          inviter_id: string
          organization_id: string | null
          role: Database["public"]["Enums"]["app_role"]
          token: string
        }
        ComputedFields: never
        Insert: {
          accepted?: boolean | null
          created_at?: string | null
          email: string
          expires_at: string
          id?: string
          inviter_id: string
          organization_id?: string | null
          role: Database["public"]["Enums"]["app_role"]
          token: string
        }
        Update: {
          accepted?: boolean | null
          created_at?: string | null
          email?: string
          expires_at?: string
          id?: string
          inviter_id?: string
          organization_id?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          token?: string
        }
        Relationships: []
      }
      templates: {
        Row: {
          body: string
          category: string
          created_at: string
          id: string
          language: string
          name: string
          subject: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          category?: string
          created_at?: string
          id?: string
          language?: string
          name: string
          subject?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          id?: string
          language?: string
          name?: string
          subject?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      time_entries: {
        Row: {
          billable: boolean | null
          created_at: string
          customer_id: string | null
          description: string | null
          duration_minutes: number | null
          end_time: string | null
          hourly_rate: number | null
          id: string
          invoiced: boolean | null
          project: string | null
          start_time: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          billable?: boolean | null
          created_at?: string
          customer_id?: string | null
          description?: string | null
          duration_minutes?: number | null
          end_time?: string | null
          hourly_rate?: number | null
          id?: string
          invoiced?: boolean | null
          project?: string | null
          start_time: string
          updated_at?: string
          user_id: string
        }
        Update: {
          billable?: boolean | null
          created_at?: string
          customer_id?: string | null
          description?: string | null
          duration_minutes?: number | null
          end_time?: string | null
          hourly_rate?: number | null
          id?: string
          invoiced?: boolean | null
          project?: string | null
          start_time?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_entries_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          amount: number
          category: Database["public"]["Enums"]["transaction_category"]
          created_at: string | null
          date: string
          description: string | null
          id: string
          type: Database["public"]["Enums"]["transaction_type"]
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category: Database["public"]["Enums"]["transaction_category"]
          created_at?: string | null
          date: string
          description?: string | null
          id?: string
          type: Database["public"]["Enums"]["transaction_type"]
          updated_at?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          category?: Database["public"]["Enums"]["transaction_category"]
          created_at?: string | null
          date?: string
          description?: string | null
          id?: string
          type?: Database["public"]["Enums"]["transaction_type"]
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      usage_tracking: {
        Row: {
          ai_call_count: number
          created_at: string | null
          email_count: number
          id: string
          month_year: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_call_count?: number
          created_at?: string | null
          email_count?: number
          id?: string
          month_year: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          ai_call_count?: number
          created_at?: string | null
          email_count?: number
          id?: string
          month_year?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_settings: {
        Row: {
          accent_color: string | null
          ai_custom_personality: string | null
          ai_personality: string | null
          ai_tone: string | null
          auto_categorize: boolean | null
          auto_export_enabled: boolean
          auto_process_invoice_attachments: boolean
          auto_reply_enabled: boolean | null
          auto_vat_calculation: boolean | null
          compact_layout: boolean | null
          created_at: string
          dashboard_widgets: Json | null
          email_signature: string | null
          id: string
          language: string | null
          monthly_summary: boolean | null
          preferred_tone: string | null
          quick_actions: Json | null
          review_requested_at: string | null
          sidebar_favorites: string[] | null
          sidebar_order: Json | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          subscription_current_period_end: string | null
          subscription_product_id: string | null
          subscription_status: string | null
          subscription_tier: string | null
          tag_suggestions: boolean | null
          theme: string | null
          trial_end_date: string | null
          trial_start_date: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accent_color?: string | null
          ai_custom_personality?: string | null
          ai_personality?: string | null
          ai_tone?: string | null
          auto_categorize?: boolean | null
          auto_export_enabled?: boolean
          auto_process_invoice_attachments?: boolean
          auto_reply_enabled?: boolean | null
          auto_vat_calculation?: boolean | null
          compact_layout?: boolean | null
          created_at?: string
          dashboard_widgets?: Json | null
          email_signature?: string | null
          id?: string
          language?: string | null
          monthly_summary?: boolean | null
          preferred_tone?: string | null
          quick_actions?: Json | null
          review_requested_at?: string | null
          sidebar_favorites?: string[] | null
          sidebar_order?: Json | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_current_period_end?: string | null
          subscription_product_id?: string | null
          subscription_status?: string | null
          subscription_tier?: string | null
          tag_suggestions?: boolean | null
          theme?: string | null
          trial_end_date?: string | null
          trial_start_date?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          accent_color?: string | null
          ai_custom_personality?: string | null
          ai_personality?: string | null
          ai_tone?: string | null
          auto_categorize?: boolean | null
          auto_export_enabled?: boolean
          auto_process_invoice_attachments?: boolean
          auto_reply_enabled?: boolean | null
          auto_vat_calculation?: boolean | null
          compact_layout?: boolean | null
          created_at?: string
          dashboard_widgets?: Json | null
          email_signature?: string | null
          id?: string
          language?: string | null
          monthly_summary?: boolean | null
          preferred_tone?: string | null
          quick_actions?: Json | null
          review_requested_at?: string | null
          sidebar_favorites?: string[] | null
          sidebar_order?: Json | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_current_period_end?: string | null
          subscription_product_id?: string | null
          subscription_status?: string | null
          subscription_tier?: string | null
          tag_suggestions?: boolean | null
          theme?: string | null
          trial_end_date?: string | null
          trial_start_date?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      email_connections_safe: {
        Row: {
          created_at: string | null
          email_address: string | null
          id: string | null
          imap_host: string | null
          imap_port: number | null
          is_active: boolean | null
          last_sync_at: string | null
          provider: string | null
          smtp_host: string | null
          smtp_port: number | null
          sync_error: string | null
          updated_at: string | null
          use_ssl: boolean | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email_address?: string | null
          id?: string | null
          imap_host?: string | null
          imap_port?: number | null
          is_active?: boolean | null
          last_sync_at?: string | null
          provider?: string | null
          smtp_host?: string | null
          smtp_port?: number | null
          sync_error?: string | null
          updated_at?: string | null
          use_ssl?: boolean | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          email_address?: string | null
          id?: string | null
          imap_host?: string | null
          imap_port?: number | null
          is_active?: boolean | null
          last_sync_at?: string | null
          provider?: string | null
          smtp_host?: string | null
          smtp_port?: number | null
          sync_error?: string | null
          updated_at?: string | null
          use_ssl?: boolean | null
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      acquire_ai_job_lock: {
        Args: { _job: string; _seconds: number }
        Returns: boolean
      }
      choose_free_plan: { Args: Record<PropertyKey, never>; Returns: undefined }
      claim_mail_sync: {
        Args: { _connection_id: string; _token: string }
        Returns: {
          connection_id: string
          lock_token: string | null
          locked_until: string | null
          provider_state: NonNullable<Json>
        }[]
        SetofOptions: {
          from: "*"
          to: "mail_sync_state"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_vacation_reply: {
        Args: { _connection_id: string; _email_id: string; _user_id: string }
        Returns: string
      }
      consume_usage: {
        Args: { _kind: string; _limit: number; _user_id: string }
        Returns: boolean
      }
      cron_secret_matches: { Args: { _provided: string }; Returns: boolean }
      current_organization_id: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_cron_health: {
        Args: Record<PropertyKey, never>
        Returns: {
          active: boolean
          job_name: string
          last_error: string
          last_error_at: string
          last_run_at: string
          last_success_at: string
          schedule: string
        }[]
      }
      get_dashboard_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      get_mail_folder_counts: {
        Args: { _connection_id?: string }
        Returns: Json
      }
      get_onboarding_status: { Args: Record<PropertyKey, never>; Returns: Json }
      get_pending_mail_classification: {
        Args: { _limit?: number; _user_id?: string }
        Returns: {
          ai_classified_at: string
          body_text: string
          folder: string
          from_email: string
          from_name: string
          id: string
          labels: string[]
          list_unsubscribe: string
          received_at: string
          send_status: string
          snippet: string
          subject: string
          user_id: string
        }[]
      }
      get_team_members: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          full_name: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      log_audit_event: {
        Args: {
          _action: string
          _endpoint?: string
          _ip_address?: string
          _status: string
          _user_agent?: string
        }
        Returns: string
      }
      mail_reply_matches: {
        Args: {
          r: Omit<
            Database["public"]["Tables"]["emails"]["Row"],
            Database["public"]["Tables"]["emails"]["ComputedFields"]
          >
          s: Omit<
            Database["public"]["Tables"]["emails"]["Row"],
            Database["public"]["Tables"]["emails"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      process_mail_reminders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      refresh_mail_classification_job: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      refresh_mail_send_job: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      search_mail: {
        Args: {
          _connection_id?: string
          _filters?: Json
          _limit?: number
          _offset?: number
          _view?: string
        }
        Returns: {
          ai_category: string | null
          ai_classified_at: string | null
          ai_urgency: string | null
          attachment_metadata: NonNullable<Json>
          auto_reply_suppressed: boolean
          body_html: string | null
          body_text: string | null
          category_from_correction: boolean
          cc_emails: string[] | null
          connection_id: string | null
          created_at: string
          customer_sentiment: string | null
          draft_data: Json | null
          external_id: string
          folder: string
          follow_up_at: string | null
          follow_up_pending: boolean
          from_email: string
          from_name: string | null
          has_attachments: boolean | null
          id: string
          inbox_returned_at: string | null
          is_read: boolean | null
          is_starred: boolean | null
          labels: string[] | null
          list_unsubscribe: string | null
          list_unsubscribe_post: string | null
          message_id: string | null
          received_at: string
          reference_ids: string[]
          send_at: string | null
          send_error: string | null
          send_payload: Json | null
          send_status: string | null
          smtp_accepted_at: string | null
          snippet: string | null
          snoozed_until: string | null
          spam_move_pending: boolean
          subject: string | null
          thread_id: string | null
          thread_summary: string | null
          thread_summary_updated_at: string | null
          to_emails: string[] | null
          trashed_at: string | null
          undo_until: string | null
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "emails"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      set_mail_snooze: {
        Args: { _email_id: string; _until: string }
        Returns: undefined
      }
      update_team_member_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _role_id: string
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "owner" | "admin" | "agent" | "finance" | "viewer"
      document_type: "invoice" | "receipt" | "contract" | "offer" | "other"
      transaction_category:
        | "marketing"
        | "software"
        | "hardware"
        | "office"
        | "travel"
        | "food"
        | "utilities"
        | "salary"
        | "tax"
        | "insurance"
        | "other"
      transaction_type: "income" | "expense"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["owner", "admin", "agent", "finance", "viewer"],
      document_type: ["invoice", "receipt", "contract", "offer", "other"],
      transaction_category: [
        "marketing",
        "software",
        "hardware",
        "office",
        "travel",
        "food",
        "utilities",
        "salary",
        "tax",
        "insurance",
        "other",
      ],
      transaction_type: ["income", "expense"],
    },
  },
} as const
