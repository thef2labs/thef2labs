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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      announcement_images: {
        Row: {
          byte_size: number
          content_hash: string
          created_at: string
          created_by: string
          height: number
          id: string
          ready: boolean
          storage_path: string
          width: number
        }
        ComputedFields: never
        Insert: {
          byte_size: number
          content_hash: string
          created_at?: string
          created_by: string
          height: number
          id: string
          ready?: boolean
          storage_path: string
          width: number
        }
        Update: {
          byte_size?: number
          content_hash?: string
          created_at?: string
          created_by?: string
          height?: number
          id?: string
          ready?: boolean
          storage_path?: string
          width?: number
        }
        Relationships: []
      }
      catalog_assets: {
        Row: {
          alt_text: string
          approved_at: string | null
          approved_by: string | null
          byte_size: number
          content_hash: string
          created_at: string
          created_by: string
          height: number
          id: string
          product_id: string
          provenance: string
          published_at: string | null
          ready: boolean
          storage_path: string
          width: number
        }
        ComputedFields: never
        Insert: {
          alt_text: string
          approved_at?: string | null
          approved_by?: string | null
          byte_size: number
          content_hash: string
          created_at?: string
          created_by: string
          height: number
          id: string
          product_id: string
          provenance: string
          published_at?: string | null
          ready?: boolean
          storage_path: string
          width: number
        }
        Update: {
          alt_text?: string
          approved_at?: string | null
          approved_by?: string | null
          byte_size?: number
          content_hash?: string
          created_at?: string
          created_by?: string
          height?: number
          id?: string
          product_id?: string
          provenance?: string
          published_at?: string | null
          ready?: boolean
          storage_path?: string
          width?: number
        }
        Relationships: [
          {
            foreignKeyName: "catalog_assets_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog_revisions: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          id: string
          product_id: string
          revision: number
          snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          id?: string
          product_id: string
          revision: number
          snapshot: NonNullable<Json>
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          id?: string
          product_id?: string
          revision?: number
          snapshot?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "catalog_revisions_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      collections: {
        Row: {
          created_at: string
          description: string
          display_order: number
          id: string
          is_active: boolean
          name: string
          row_version: number
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
          row_version?: number
          slug: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
          row_version?: number
          slug?: string
          updated_at?: string
        }
        Relationships: []
      }
      custom_print_estimates: {
        Row: {
          amount_paise: number
          inquiry_id: string
          lead_time: string
          notes: string
          row_version: number
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          amount_paise: number
          inquiry_id: string
          lead_time: string
          notes?: string
          row_version?: number
          updated_at?: string
          updated_by: string
        }
        Update: {
          amount_paise?: number
          inquiry_id?: string
          lead_time?: string
          notes?: string
          row_version?: number
          updated_at?: string
          updated_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "custom_print_estimates_inquiry_id_fkey"
            columns: ["inquiry_id"]
            isOneToOne: true
            referencedRelation: "inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_print_models: {
        Row: {
          byte_size: number
          content_hash: string
          created_at: string
          dimensions: Json | null
          email_hash: string
          expires_at: string
          file_name: string
          format: string
          id: string
          inquiry_id: string | null
          state: string
          storage_path: string
          submission_key: string
          triangles: number | null
          units: string
        }
        ComputedFields: never
        Insert: {
          byte_size: number
          content_hash: string
          created_at?: string
          dimensions?: Json | null
          email_hash: string
          expires_at?: string
          file_name: string
          format: string
          id?: string
          inquiry_id?: string | null
          state?: string
          storage_path: string
          submission_key: string
          triangles?: number | null
          units: string
        }
        Update: {
          byte_size?: number
          content_hash?: string
          created_at?: string
          dimensions?: Json | null
          email_hash?: string
          expires_at?: string
          file_name?: string
          format?: string
          id?: string
          inquiry_id?: string | null
          state?: string
          storage_path?: string
          submission_key?: string
          triangles?: number | null
          units?: string
        }
        Relationships: [
          {
            foreignKeyName: "custom_print_models_inquiry_id_fkey"
            columns: ["inquiry_id"]
            isOneToOne: true
            referencedRelation: "inquiries"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_profiles: {
        Row: {
          created_at: string
          full_name: string
          phone: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name?: string
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          full_name?: string
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      inquiries: {
        Row: {
          created_at: string
          email: string
          id: string
          inquiry_type: string
          message: string
          name: string
          organization: string | null
          phone: string | null
          quantity: number | null
          requested_date: string | null
          row_version: number
          status: string
          subject: string
          submission_key: string
          use_case: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          inquiry_type: string
          message: string
          name: string
          organization?: string | null
          phone?: string | null
          quantity?: number | null
          requested_date?: string | null
          row_version?: number
          status?: string
          subject?: string
          submission_key?: string
          use_case?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          inquiry_type?: string
          message?: string
          name?: string
          organization?: string | null
          phone?: string | null
          quantity?: number | null
          requested_date?: string | null
          row_version?: number
          status?: string
          subject?: string
          submission_key?: string
          use_case?: string | null
        }
        Relationships: []
      }
      inventory_adjustments: {
        Row: {
          actor_id: string
          created_at: string
          delta: number
          id: string
          kind: string
          linked_return: string | null
          on_hand_after: number
          reason: string
          reserved_after: number
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          delta: number
          id: string
          kind: string
          linked_return?: string | null
          on_hand_after: number
          reason: string
          reserved_after: number
          variant_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          delta?: number
          id?: string
          kind?: string
          linked_return?: string | null
          on_hand_after?: number
          reason?: string
          reserved_after?: number
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_adjustments_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "admin_inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_adjustments_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_restock_return"
            columns: ["linked_return"]
            isOneToOne: false
            referencedRelation: "order_resolution_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_reservations: {
        Row: {
          expires_at: string
          order_id: string
          quantity: number
          state: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          order_id: string
          quantity: number
          state?: string
          variant_id: string
        }
        Update: {
          expires_at?: string
          order_id?: string
          quantity?: number
          state?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_reservations_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_reservations_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "admin_inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_reservations_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_stock_events: {
        Row: {
          created_at: string
          id: string
          kind: string
          on_hand_after: number
          order_id: string
          quantity: number
          reserved_after: number
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          on_hand_after: number
          order_id: string
          quantity: number
          reserved_after: number
          variant_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          on_hand_after?: number
          order_id?: string
          quantity?: number
          reserved_after?: number
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_stock_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_stock_events_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "admin_inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_stock_events_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_consent_events: {
        Row: {
          consent: boolean
          consent_version: string
          created_at: string
          id: string
          source: string
          submission_key: string
          subscription_id: string
        }
        ComputedFields: never
        Insert: {
          consent: boolean
          consent_version: string
          created_at?: string
          id?: string
          source: string
          submission_key: string
          subscription_id: string
        }
        Update: {
          consent?: boolean
          consent_version?: string
          created_at?: string
          id?: string
          source?: string
          submission_key?: string
          subscription_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "newsletter_consent_events_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "newsletter_subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_subscriptions: {
        Row: {
          consent: boolean
          consent_version: string
          consented_at: string
          created_at: string
          email: string
          id: string
          source: string
          status: string
          submission_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          consent: boolean
          consent_version: string
          consented_at?: string
          created_at?: string
          email: string
          id?: string
          source: string
          status?: string
          submission_key: string
          updated_at?: string
        }
        Update: {
          consent?: boolean
          consent_version?: string
          consented_at?: string
          created_at?: string
          email?: string
          id?: string
          source?: string
          status?: string
          submission_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      order_internal_notes: {
        Row: {
          actor_id: string
          created_at: string
          id: string
          note: string
          order_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          created_at?: string
          id: string
          note: string
          order_id: string
        }
        Update: {
          actor_id?: string
          created_at?: string
          id?: string
          note?: string
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_internal_notes_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          id: string
          image: string
          order_id: string
          personalization: string
          personalization_paise: number
          product_id: string
          product_name: string
          product_slug: string
          quantity: number
          sku: string
          total_paise: number
          unit_paise: number
          variant_id: string
          variant_name: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          image: string
          order_id: string
          personalization?: string
          personalization_paise: number
          product_id: string
          product_name: string
          product_slug: string
          quantity: number
          sku: string
          total_paise: number
          unit_paise: number
          variant_id: string
          variant_name: string
        }
        Update: {
          id?: string
          image?: string
          order_id?: string
          personalization?: string
          personalization_paise?: number
          product_id?: string
          product_name?: string
          product_slug?: string
          quantity?: number
          sku?: string
          total_paise?: number
          unit_paise?: number
          variant_id?: string
          variant_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "admin_inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      order_operation_events: {
        Row: {
          actor_id: string | null
          created_at: string
          id: string
          kind: string
          next_state: string | null
          order_id: string
          previous_state: string | null
          request_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: string
          kind: string
          next_state?: string | null
          order_id: string
          previous_state?: string | null
          request_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: string
          kind?: string
          next_state?: string | null
          order_id?: string
          previous_state?: string | null
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_operation_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_operations: {
        Row: {
          cancellation_state: string
          carrier: string | null
          delivered_at: string | null
          order_id: string
          row_version: number
          shipped_at: string | null
          state: string
          tracking_reference: string | null
          tracking_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancellation_state?: string
          carrier?: string | null
          delivered_at?: string | null
          order_id: string
          row_version?: number
          shipped_at?: string | null
          state?: string
          tracking_reference?: string | null
          tracking_url?: string | null
          updated_at?: string
        }
        Update: {
          cancellation_state?: string
          carrier?: string | null
          delivered_at?: string | null
          order_id?: string
          row_version?: number
          shipped_at?: string | null
          state?: string
          tracking_reference?: string | null
          tracking_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_operations_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_resolution_requests: {
        Row: {
          actor_id: string | null
          created_at: string
          decision_reason: string | null
          disposition: string | null
          id: string
          kind: string
          order_id: string
          policy_snapshot: NonNullable<Json>
          reason: string
          row_version: number
          state: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          decision_reason?: string | null
          disposition?: string | null
          id: string
          kind: string
          order_id: string
          policy_snapshot: NonNullable<Json>
          reason: string
          row_version?: number
          state?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          decision_reason?: string | null
          disposition?: string | null
          id?: string
          kind?: string
          order_id?: string
          policy_snapshot?: NonNullable<Json>
          reason?: string
          row_version?: number
          state?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_resolution_requests_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          closure_reason: string | null
          created_at: string
          currency: string
          delivery_snapshot: NonNullable<Json>
          expires_at: string
          fulfillment_state: string
          id: string
          last_checked_at: string | null
          paid_at: string | null
          payment_mode: string
          payment_state: string
          provider_order_id: string | null
          provider_payment_id: string | null
          provider_state: string
          quote_snapshot: NonNullable<Json>
          quote_token: string
          receipt: string
          reference: string
          rules_snapshot: NonNullable<Json>
          shipping_paise: number
          subtotal_paise: number
          tax_mode: string
          tax_paise: number
          total_paise: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          closure_reason?: string | null
          created_at?: string
          currency?: string
          delivery_snapshot: NonNullable<Json>
          expires_at?: string
          fulfillment_state?: string
          id?: string
          last_checked_at?: string | null
          paid_at?: string | null
          payment_mode?: string
          payment_state?: string
          provider_order_id?: string | null
          provider_payment_id?: string | null
          provider_state?: string
          quote_snapshot: NonNullable<Json>
          quote_token: string
          receipt: string
          reference: string
          rules_snapshot: NonNullable<Json>
          shipping_paise: number
          subtotal_paise: number
          tax_mode: string
          tax_paise: number
          total_paise: number
          updated_at?: string
          user_id: string
        }
        Update: {
          closure_reason?: string | null
          created_at?: string
          currency?: string
          delivery_snapshot?: NonNullable<Json>
          expires_at?: string
          fulfillment_state?: string
          id?: string
          last_checked_at?: string | null
          paid_at?: string | null
          payment_mode?: string
          payment_state?: string
          provider_order_id?: string | null
          provider_payment_id?: string | null
          provider_state?: string
          quote_snapshot?: NonNullable<Json>
          quote_token?: string
          receipt?: string
          reference?: string
          rules_snapshot?: NonNullable<Json>
          shipping_paise?: number
          subtotal_paise?: number
          tax_mode?: string
          tax_paise?: number
          total_paise?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_events: {
        Row: {
          created_at: string
          event_key: string
          observed_state: string
          order_id: string
          payment_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_key: string
          observed_state: string
          order_id: string
          payment_id: string
        }
        Update: {
          created_at?: string
          event_key?: string
          observed_state?: string
          order_id?: string
          payment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_webhook_inbox: {
        Row: {
          attempts: number
          available_at: string
          body_hash: string
          created_at: string
          event_id: string
          kind: string
          payment_id: string | null
          payment_mode: string
          provider_order_id: string
          state: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          available_at?: string
          body_hash: string
          created_at?: string
          event_id: string
          kind: string
          payment_id?: string | null
          payment_mode?: string
          provider_order_id: string
          state?: string
        }
        Update: {
          attempts?: number
          available_at?: string
          body_hash?: string
          created_at?: string
          event_id?: string
          kind?: string
          payment_id?: string | null
          payment_mode?: string
          provider_order_id?: string
          state?: string
        }
        Relationships: []
      }
      product_media: {
        Row: {
          alt_text: string
          created_at: string
          display_order: number
          id: string
          placeholder_label: string | null
          product_id: string
          storage_path: string | null
        }
        ComputedFields: never
        Insert: {
          alt_text: string
          created_at?: string
          display_order?: number
          id?: string
          placeholder_label?: string | null
          product_id: string
          storage_path?: string | null
        }
        Update: {
          alt_text?: string
          created_at?: string
          display_order?: number
          id?: string
          placeholder_label?: string | null
          product_id?: string
          storage_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_media_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variant_media: {
        Row: {
          alt_text: string
          created_at: string
          display_order: number
          id: string
          placeholder_label: string | null
          storage_path: string | null
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          alt_text: string
          created_at?: string
          display_order?: number
          id?: string
          placeholder_label?: string | null
          storage_path?: string | null
          variant_id: string
        }
        Update: {
          alt_text?: string
          created_at?: string
          display_order?: number
          id?: string
          placeholder_label?: string | null
          storage_path?: string | null
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_variant_media_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "admin_inventory"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_variant_media_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variants: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          low_stock_threshold: number
          option_values: NonNullable<Json>
          price_adjustment_paise: number
          product_id: string
          reserved_quantity: number
          row_version: number
          sku: string
          stock_quantity: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          low_stock_threshold?: number
          option_values?: NonNullable<Json>
          price_adjustment_paise?: number
          product_id: string
          reserved_quantity?: number
          row_version?: number
          sku: string
          stock_quantity?: number
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          low_stock_threshold?: number
          option_values?: NonNullable<Json>
          price_adjustment_paise?: number
          product_id?: string
          reserved_quantity?: number
          row_version?: number
          sku?: string
          stock_quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          base_price_paise: number
          collection_id: string
          compare_at_price_paise: number | null
          created_at: string
          description: string
          draft_data: Json | null
          ever_published: boolean
          id: string
          is_active: boolean
          name: string
          personalization_max_length: number | null
          personalization_surcharge_paise: number
          row_version: number
          slug: string
          structured_details: NonNullable<Json>
          summary: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_price_paise: number
          collection_id: string
          compare_at_price_paise?: number | null
          created_at?: string
          description?: string
          draft_data?: Json | null
          ever_published?: boolean
          id?: string
          is_active?: boolean
          name: string
          personalization_max_length?: number | null
          personalization_surcharge_paise?: number
          row_version?: number
          slug: string
          structured_details?: NonNullable<Json>
          summary?: string
          updated_at?: string
        }
        Update: {
          base_price_paise?: number
          collection_id?: string
          compare_at_price_paise?: number | null
          created_at?: string
          description?: string
          draft_data?: Json | null
          ever_published?: boolean
          id?: string
          is_active?: boolean
          name?: string
          personalization_max_length?: number | null
          personalization_surcharge_paise?: number
          row_version?: number
          slug?: string
          structured_details?: NonNullable<Json>
          summary?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
        ]
      }
      refund_events: {
        Row: {
          created_at: string
          event_key: string
          refund_id: string
          state: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_key: string
          refund_id: string
          state: string
        }
        Update: {
          created_at?: string
          event_key?: string
          refund_id?: string
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "refund_events_refund_id_fkey"
            columns: ["refund_id"]
            isOneToOne: false
            referencedRelation: "refund_intents"
            referencedColumns: ["id"]
          },
        ]
      }
      refund_intents: {
        Row: {
          actor_id: string
          amount_paise: number
          created_at: string
          id: string
          last_checked_at: string | null
          order_id: string
          processed_at: string | null
          provider_refund_id: string | null
          reason: string
          receipt: string
          state: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          amount_paise: number
          created_at?: string
          id: string
          last_checked_at?: string | null
          order_id: string
          processed_at?: string | null
          provider_refund_id?: string | null
          reason: string
          receipt: string
          state?: string
        }
        Update: {
          actor_id?: string
          amount_paise?: number
          created_at?: string
          id?: string
          last_checked_at?: string | null
          order_id?: string
          processed_at?: string | null
          provider_refund_id?: string | null
          reason?: string
          receipt?: string
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "refund_intents_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_delivery_details: {
        Row: {
          address_line_1: string
          address_line_2: string | null
          city: string
          country_code: string
          created_at: string
          id: string
          is_default: boolean
          label: string
          phone: string
          postal_code: string
          recipient_name: string
          region: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address_line_1: string
          address_line_2?: string | null
          city: string
          country_code?: string
          created_at?: string
          id?: string
          is_default?: boolean
          label?: string
          phone: string
          postal_code: string
          recipient_name: string
          region: string
          updated_at?: string
          user_id: string
        }
        Update: {
          address_line_1?: string
          address_line_2?: string | null
          city?: string
          country_code?: string
          created_at?: string
          id?: string
          is_default?: boolean
          label?: string
          phone?: string
          postal_code?: string
          recipient_name?: string
          region?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      staff_audit_events: {
        Row: {
          action: string
          actor_user_id: string | null
          correlation_id: string
          created_at: string
          details: NonNullable<Json>
          id: string
          role_after: string | null
          role_before: string | null
          status_after: string | null
          status_before: string | null
          subject_user_id: string | null
          target_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          correlation_id?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          role_after?: string | null
          role_before?: string | null
          status_after?: string | null
          status_before?: string | null
          subject_user_id?: string | null
          target_id: string
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          correlation_id?: string
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          role_after?: string | null
          role_before?: string | null
          status_after?: string | null
          status_before?: string | null
          subject_user_id?: string | null
          target_id?: string
        }
        Relationships: []
      }
      staff_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          revoked_at: string | null
          role: string
          row_version: number
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          revoked_at?: string | null
          role: string
          row_version?: number
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          revoked_at?: string | null
          role?: string
          row_version?: number
        }
        Relationships: []
      }
      staff_memberships: {
        Row: {
          created_at: string
          role: string
          row_version: number
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          role: string
          row_version?: number
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          role?: string
          row_version?: number
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      storefront_announcement_settings: {
        Row: {
          enabled: boolean
          ends_at: string | null
          id: string
          image_alt: string
          image_id: string | null
          link_label: string
          link_path: string
          message: string
          placement: string
          row_version: number
          starts_at: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          ends_at?: string | null
          id?: string
          image_alt?: string
          image_id?: string | null
          link_label?: string
          link_path?: string
          message?: string
          placement?: string
          row_version?: number
          starts_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          enabled?: boolean
          ends_at?: string | null
          id?: string
          image_alt?: string
          image_id?: string | null
          link_label?: string
          link_path?: string
          message?: string
          placement?: string
          row_version?: number
          starts_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "storefront_announcement_settings_image_id_fkey"
            columns: ["image_id"]
            isOneToOne: false
            referencedRelation: "announcement_images"
            referencedColumns: ["id"]
          },
        ]
      }
      storefront_banners: {
        Row: {
          alt_text: string
          collection_id: string | null
          created_at: string
          description: string
          display_order: number
          id: string
          is_active: boolean
          placeholder_label: string | null
          placement: string
          storage_path: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alt_text: string
          collection_id?: string | null
          created_at?: string
          description?: string
          display_order?: number
          id?: string
          is_active?: boolean
          placeholder_label?: string | null
          placement: string
          storage_path?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          alt_text?: string
          collection_id?: string | null
          created_at?: string
          description?: string
          display_order?: number
          id?: string
          is_active?: boolean
          placeholder_label?: string | null
          placement?: string
          storage_path?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "storefront_banners_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
        ]
      }
      transactional_outbox: {
        Row: {
          created_at: string
          event_key: string
          id: string
          kind: string
          order_id: string
          snapshot: NonNullable<Json>
          state: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_key: string
          id?: string
          kind: string
          order_id: string
          snapshot: NonNullable<Json>
          state?: string
        }
        Update: {
          created_at?: string
          event_key?: string
          id?: string
          kind?: string
          order_id?: string
          snapshot?: NonNullable<Json>
          state?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactional_outbox_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      admin_inventory: {
        Row: {
          available: number | null
          id: string | null
          is_active: boolean | null
          low_stock: boolean | null
          low_stock_threshold: number | null
          option_name: string | null
          product_active: boolean | null
          product_id: string | null
          product_name: string | null
          reserved_quantity: number | null
          row_version: number | null
          sku: string | null
          stock_quantity: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      storefront_announcement: {
        Row: {
          ends_at: string | null
          id: string | null
          image_alt: string | null
          image_url: string | null
          link_label: string | null
          link_path: string | null
          message: string | null
          placement: string | null
          row_version: number | null
        }
        ComputedFields: never
        Insert: {
          ends_at?: string | null
          id?: string | null
          image_alt?: string | null
          image_url?: never
          link_label?: string | null
          link_path?: string | null
          message?: string | null
          placement?: string | null
          row_version?: number | null
        }
        Update: {
          ends_at?: string | null
          id?: string | null
          image_alt?: string | null
          image_url?: never
          link_label?: string | null
          link_path?: string | null
          message?: string | null
          placement?: string | null
          row_version?: number | null
        }
        Relationships: []
      }
      storefront_catalog: {
        Row: {
          product: Json | null
        }
        ComputedFields: never
        Relationships: []
      }
      storefront_collections: {
        Row: {
          description: string | null
          display_order: number | null
          name: string | null
          slug: string | null
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          display_order?: number | null
          name?: string | null
          slug?: string | null
        }
        Update: {
          description?: string | null
          display_order?: number | null
          name?: string | null
          slug?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      accept_staff_invitation: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      admin_activity: {
        Args: { include_test_repeats?: boolean; page_no?: number }
        Returns: Json
      }
      admin_adjust_inventory: {
        Args: {
          adjustment_kind: string
          delta: number
          expected_version: number
          reason: string
          request_id: string
          return_ref?: string
          threshold?: number
          variant_ref: string
        }
        Returns: Json
      }
      admin_archive_product: {
        Args: {
          expected_version: number
          product_ref: string
          request_id: string
        }
        Returns: Json
      }
      admin_catalog_detail: { Args: { product_ref: string }; Returns: Json }
      admin_finish_asset: {
        Args: { approve?: boolean; asset_ref: string }
        Returns: undefined
      }
      admin_inventory_threshold: {
        Args: {
          expected_version: number
          request_id: string
          threshold: number
          variant_ref: string
        }
        Returns: Json
      }
      admin_manage_staff: {
        Args: {
          p_action: string
          p_email?: string
          p_expected_version?: number
          p_request_id: string
          p_role?: string
          p_target_id?: string
        }
        Returns: Json
      }
      admin_order_action: {
        Args: {
          action: string
          expected_version: number
          order_ref: string
          payload: Json
          request_id: string
        }
        Returns: Json
      }
      admin_order_detail: { Args: { order_ref: string }; Returns: Json }
      admin_orders: {
        Args: {
          event_filter?: string
          fulfillment_filter?: string
          page_no?: number
          payment_filter?: string
          period_end?: string
          period_start?: string
          query_text?: string
        }
        Returns: Json
      }
      admin_orders_for_mode: {
        Args: {
          active_payment_mode: string
          event_filter?: string
          fulfillment_filter?: string
          page_no?: number
          payment_filter?: string
          period_end?: string
          period_start?: string
          query_text?: string
        }
        Returns: Json
      }
      admin_overview: {
        Args: { period_end: string; period_start: string }
        Returns: Json
      }
      admin_overview_for_mode: {
        Args: {
          active_payment_mode: string
          period_end: string
          period_start: string
        }
        Returns: Json
      }
      admin_publish_product: {
        Args: {
          expected_version: number
          product_ref: string
          request_id: string
          reviewed: boolean
        }
        Returns: Json
      }
      admin_register_asset: {
        Args: {
          alt_text: string
          asset_ref: string
          byte_size: number
          content_hash: string
          height: number
          product_ref: string
          provenance: string
          width: number
        }
        Returns: string
      }
      admin_request_refund: {
        Args: {
          amount: number
          confirmed: boolean
          order_ref: string
          reason: string
          request_id: string
        }
        Returns: Json
      }
      admin_save_announcement: {
        Args: {
          p_expected_version: number
          p_request_id: string
          p_settings: Json
        }
        Returns: Json
      }
      admin_save_collection: {
        Args: {
          active: boolean
          collection_name: string
          collection_ref: string
          description: string
          expected_version: number
          request_id: string
          slug: string
        }
        Returns: Json
      }
      admin_save_product: {
        Args: {
          draft: Json
          expected_version: number
          product_ref: string
          request_id: string
        }
        Returns: Json
      }
      admin_staff_directory: { Args: Record<PropertyKey, never>; Returns: Json }
      attach_checkout_provider_order: {
        Args: {
          order_ref: string
          provider_amount: number
          provider_currency: string
          provider_id: string
          provider_receipt: string
        }
        Returns: undefined
      }
      cancel_checkout: {
        Args: { customer_id: string; order_ref: string }
        Returns: undefined
      }
      checkout_quote: {
        Args: {
          cart: Json
          customer_id: string
          delivery: Json
          request_id: string
          settings: Json
        }
        Returns: Json
      }
      checkout_reserve: {
        Args: {
          cart: Json
          customer_id: string
          delivery: Json
          expected_quote: string
          request_id: string
          settings: Json
        }
        Returns: string
      }
      claim_checkout_provider_order: {
        Args: { order_ref: string }
        Returns: boolean
      }
      claim_checkout_reconciliation: {
        Args: { batch_size?: number }
        Returns: Json
      }
      claim_checkout_reconciliation_for_mode: {
        Args: { active_payment_mode: string; batch_size?: number }
        Returns: Json
      }
      claim_checkout_status: { Args: { order_ref: string }; Returns: boolean }
      claim_checkout_webhooks: { Args: { batch_size?: number }; Returns: Json }
      claim_checkout_webhooks_for_mode: {
        Args: { active_payment_mode: string; batch_size?: number }
        Returns: Json
      }
      claim_refund_intent: { Args: { refund_ref: string }; Returns: Json }
      claim_refund_intent_for_mode: {
        Args: { active_payment_mode: string; refund_ref: string }
        Returns: Json
      }
      claim_refund_reconciliation: {
        Args: { batch_size?: number }
        Returns: Json
      }
      claim_refund_reconciliation_for_mode: {
        Args: { active_payment_mode: string; batch_size?: number }
        Returns: Json
      }
      create_catalog_draft: {
        Args: {
          category_slug: string
          draft_id: string
          price_paise: number
          product_name: string
          product_slug: string
        }
        Returns: undefined
      }
      create_customer_resolution: {
        Args: {
          customer_ref: string
          kind: string
          order_ref: string
          policy: Json
          reason: string
          request_id: string
        }
        Returns: string
      }
      customer_refund_status: { Args: { order_ref: string }; Returns: Json }
      enqueue_checkout_webhook: {
        Args: {
          event_kind: string
          event_ref: string
          payload_hash: string
          provider_order_ref: string
          provider_payment_ref: string
        }
        Returns: string
      }
      enqueue_checkout_webhook_for_mode: {
        Args: {
          active_payment_mode: string
          event_kind: string
          event_ref: string
          payload_hash: string
          provider_order_ref: string
          provider_payment_ref: string
        }
        Returns: string
      }
      expire_checkout_reservations: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      expire_print_models: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          storage_path: string
        }[]
      }
      finish_checkout_webhook: {
        Args: { event_ref: string; outcome: string }
        Returns: undefined
      }
      mark_checkout_provider_uncertain: {
        Args: { order_ref: string }
        Returns: undefined
      }
      mark_refund_uncertain: {
        Args: { refund_ref: string }
        Returns: undefined
      }
      prepare_print_model: {
        Args: {
          p_byte_size: number
          p_content_hash: string
          p_email_hash: string
          p_file_name: string
          p_format: string
          p_ip_hash: string
          p_submission_id: string
          p_units: string
        }
        Returns: Json
      }
      record_verified_checkout_payment: {
        Args: {
          amount_paise: number
          event_ref: string
          is_captured: boolean
          order_is_paid: boolean
          order_ref: string
          payment_currency: string
          payment_id: string
          provider_order_ref: string
          provider_status: string
        }
        Returns: string
      }
      record_verified_refund: {
        Args: {
          amount: number
          currency: string
          payment_id: string
          provider_id: string
          receipt: string
          refund_ref: string
          status: string
        }
        Returns: string
      }
      save_print_estimate: {
        Args: {
          p_amount_paise: number
          p_expected_version: number
          p_inquiry_id: string
          p_lead_time: string
          p_notes: string
        }
        Returns: Json
      }
      set_inquiry_status: {
        Args: {
          expected_version: number
          inquiry_id: string
          new_status: string
        }
        Returns: undefined
      }
      submit_print_inquiry: {
        Args: {
          p_body_hash: string
          p_email_hash: string
          p_ip_hash: string
          p_model_id: string
          p_payload: Json
          p_submission_id: string
        }
        Returns: string
      }
      submit_storefront_form: {
        Args: {
          body_hash: string
          email_hash: string
          form_kind: string
          ip_hash: string
          payload: Json
          submission_id: string
        }
        Returns: string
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
    Enums: {},
  },
} as const
