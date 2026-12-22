export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '17.2';
  };
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          entity_id: string | null;
          entity_type: string;
          id: string;
          metadata: NonNullable<Json>;
        };
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          entity_id?: string | null;
          entity_type: string;
          id?: string;
          metadata?: NonNullable<Json>;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          entity_id?: string | null;
          entity_type?: string;
          id?: string;
          metadata?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: 'audit_logs_actor_id_fkey';
            columns: ['actor_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      group_members: {
        Row: {
          added_by: string | null;
          created_at: string;
          group_id: string;
          id: string;
          user_id: string;
        };
        Insert: {
          added_by?: string | null;
          created_at?: string;
          group_id: string;
          id?: string;
          user_id: string;
        };
        Update: {
          added_by?: string | null;
          created_at?: string;
          group_id?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'group_members_added_by_fkey';
            columns: ['added_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'group_members_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'groups';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'group_members_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      groups: {
        Row: {
          created_at: string;
          created_by: string | null;
          description: string | null;
          group_tag: string;
          id: string;
          name: string;
          updated_at: string;
        };
        Insert: {
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          group_tag: string;
          id?: string;
          name: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          group_tag?: string;
          id?: string;
          name?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'groups_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      invite_codes: {
        Row: {
          auto_approve: boolean;
          code: string;
          created_at: string;
          created_by: string | null;
          description: string | null;
          expires_at: string | null;
          id: string;
          max_uses: number | null;
          revoked_at: string | null;
          used_count: number;
        };
        Insert: {
          auto_approve?: boolean;
          code: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          expires_at?: string | null;
          id?: string;
          max_uses?: number | null;
          revoked_at?: string | null;
          used_count?: number;
        };
        Update: {
          auto_approve?: boolean;
          code?: string;
          created_at?: string;
          created_by?: string | null;
          description?: string | null;
          expires_at?: string | null;
          id?: string;
          max_uses?: number | null;
          revoked_at?: string | null;
          used_count?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'invite_codes_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      notification_logs: {
        Row: {
          created_at: string;
          error_message: string | null;
          id: string;
          reminder_threshold: Database['public']['Enums']['reminder_threshold_type'];
          sent_at: string | null;
          status: Database['public']['Enums']['notification_delivery_status'];
          task_id: string;
          type: Database['public']['Enums']['notification_type'];
          user_id: string;
        };
        Insert: {
          created_at?: string;
          error_message?: string | null;
          id?: string;
          reminder_threshold?: Database['public']['Enums']['reminder_threshold_type'];
          sent_at?: string | null;
          status?: Database['public']['Enums']['notification_delivery_status'];
          task_id: string;
          type: Database['public']['Enums']['notification_type'];
          user_id: string;
        };
        Update: {
          created_at?: string;
          error_message?: string | null;
          id?: string;
          reminder_threshold?: Database['public']['Enums']['reminder_threshold_type'];
          sent_at?: string | null;
          status?: Database['public']['Enums']['notification_delivery_status'];
          task_id?: string;
          type?: Database['public']['Enums']['notification_type'];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notification_logs_task_id_fkey';
            columns: ['task_id'];
            isOneToOne: false;
            referencedRelation: 'tasks';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notification_logs_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      notifications: {
        Row: {
          body: string;
          created_at: string;
          id: string;
          is_read: boolean;
          read_at: string | null;
          task_id: string | null;
          title: string;
          type: Database['public']['Enums']['notification_type'];
          user_id: string;
        };
        Insert: {
          body: string;
          created_at?: string;
          id?: string;
          is_read?: boolean;
          read_at?: string | null;
          task_id?: string | null;
          title: string;
          type: Database['public']['Enums']['notification_type'];
          user_id: string;
        };
        Update: {
          body?: string;
          created_at?: string;
          id?: string;
          is_read?: boolean;
          read_at?: string | null;
          task_id?: string | null;
          title?: string;
          type?: Database['public']['Enums']['notification_type'];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notifications_task_id_fkey';
            columns: ['task_id'];
            isOneToOne: false;
            referencedRelation: 'tasks';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'notifications_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          account_status: Database['public']['Enums']['account_status'];
          avatar_url: string | null;
          created_at: string;
          display_name: string;
          email: string;
          id: string;
          personal_tag: string | null;
          role: Database['public']['Enums']['user_role'];
          updated_at: string;
          username: string;
        };
        Insert: {
          account_status?: Database['public']['Enums']['account_status'];
          avatar_url?: string | null;
          created_at?: string;
          display_name: string;
          email: string;
          id: string;
          personal_tag?: never;
          role?: Database['public']['Enums']['user_role'];
          updated_at?: string;
          username: string;
        };
        Update: {
          account_status?: Database['public']['Enums']['account_status'];
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string;
          email?: string;
          id?: string;
          personal_tag?: never;
          role?: Database['public']['Enums']['user_role'];
          updated_at?: string;
          username?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          auth_key: string;
          created_at: string;
          device_label: string | null;
          endpoint: string;
          id: string;
          is_active: boolean;
          p256dh: string;
          updated_at: string;
          user_agent: string | null;
          user_id: string;
        };
        Insert: {
          auth_key: string;
          created_at?: string;
          device_label?: string | null;
          endpoint: string;
          id?: string;
          is_active?: boolean;
          p256dh: string;
          updated_at?: string;
          user_agent?: string | null;
          user_id: string;
        };
        Update: {
          auth_key?: string;
          created_at?: string;
          device_label?: string | null;
          endpoint?: string;
          id?: string;
          is_active?: boolean;
          p256dh?: string;
          updated_at?: string;
          user_agent?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'push_subscriptions_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      system_settings: {
        Row: {
          key: string;
          updated_at: string;
          updated_by: string | null;
          value: NonNullable<Json>;
        };
        Insert: {
          key: string;
          updated_at?: string;
          updated_by?: string | null;
          value: NonNullable<Json>;
        };
        Update: {
          key?: string;
          updated_at?: string;
          updated_by?: string | null;
          value?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: 'system_settings_updated_by_fkey';
            columns: ['updated_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      task_assignments: {
        Row: {
          assigned_at: string;
          completed_at: string | null;
          completed_by: string | null;
          id: string;
          is_active: boolean;
          is_completed: boolean;
          task_id: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          assigned_at?: string;
          completed_at?: string | null;
          completed_by?: string | null;
          id?: string;
          is_active?: boolean;
          is_completed?: boolean;
          task_id: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          assigned_at?: string;
          completed_at?: string | null;
          completed_by?: string | null;
          id?: string;
          is_active?: boolean;
          is_completed?: boolean;
          task_id?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'task_assignments_completed_by_fkey';
            columns: ['completed_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'task_assignments_task_id_fkey';
            columns: ['task_id'];
            isOneToOne: false;
            referencedRelation: 'tasks';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'task_assignments_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      task_attachments: {
        Row: {
          created_at: string;
          file_name: string;
          height: number | null;
          id: string;
          mime_type: string;
          size_bytes: number;
          storage_path: string;
          task_id: string;
          uploaded_by: string | null;
          width: number | null;
        };
        Insert: {
          created_at?: string;
          file_name: string;
          height?: number | null;
          id?: string;
          mime_type: string;
          size_bytes: number;
          storage_path: string;
          task_id: string;
          uploaded_by?: string | null;
          width?: number | null;
        };
        Update: {
          created_at?: string;
          file_name?: string;
          height?: number | null;
          id?: string;
          mime_type?: string;
          size_bytes?: number;
          storage_path?: string;
          task_id?: string;
          uploaded_by?: string | null;
          width?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'task_attachments_task_id_fkey';
            columns: ['task_id'];
            isOneToOne: false;
            referencedRelation: 'tasks';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'task_attachments_uploaded_by_fkey';
            columns: ['uploaded_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      task_links: {
        Row: {
          created_at: string;
          id: string;
          sort_order: number;
          task_id: string;
          title: string;
          url: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          sort_order?: number;
          task_id: string;
          title: string;
          url: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          sort_order?: number;
          task_id?: string;
          title?: string;
          url?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'task_links_task_id_fkey';
            columns: ['task_id'];
            isOneToOne: false;
            referencedRelation: 'tasks';
            referencedColumns: ['id'];
          },
        ];
      };
      tasks: {
        Row: {
          archived_at: string | null;
          assign_all: boolean;
          assigned_count: number;
          author_avatar_url: string | null;
          author_name: string;
          completed_count: number;
          created_at: string;
          created_by: string | null;
          deadline: string;
          description_html: string;
          description_text: string;
          display_tags: string[];
          id: string;
          is_archived: boolean;
          is_pinned: boolean;
          priority: Database['public']['Enums']['task_priority'];
          published_at: string | null;
          selected_group_ids: string[];
          selected_user_ids: string[];
          status: Database['public']['Enums']['task_status'];
          title: string;
          updated_at: string;
        };
        Insert: {
          archived_at?: string | null;
          assign_all?: boolean;
          assigned_count?: number;
          author_avatar_url?: string | null;
          author_name?: string;
          completed_count?: number;
          created_at?: string;
          created_by?: string | null;
          deadline: string;
          description_html?: string;
          description_text?: string;
          display_tags?: string[];
          id?: string;
          is_archived?: boolean;
          is_pinned?: boolean;
          priority?: Database['public']['Enums']['task_priority'];
          published_at?: string | null;
          selected_group_ids?: string[];
          selected_user_ids?: string[];
          status?: Database['public']['Enums']['task_status'];
          title: string;
          updated_at?: string;
        };
        Update: {
          archived_at?: string | null;
          assign_all?: boolean;
          assigned_count?: number;
          author_avatar_url?: string | null;
          author_name?: string;
          completed_count?: number;
          created_at?: string;
          created_by?: string | null;
          deadline?: string;
          description_html?: string;
          description_text?: string;
          display_tags?: string[];
          id?: string;
          is_archived?: boolean;
          is_pinned?: boolean;
          priority?: Database['public']['Enums']['task_priority'];
          published_at?: string | null;
          selected_group_ids?: string[];
          selected_user_ids?: string[];
          status?: Database['public']['Enums']['task_status'];
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'tasks_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      archive_overdue_tasks: { Args: { p_days?: number }; Returns: number };
      check_bootstrap_status: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      check_username_available: {
        Args: { p_username: string };
        Returns: boolean;
      };
      claim_due_deadline_reminders: {
        Args: Record<PropertyKey, never>;
        Returns: Json;
      };
      deactivate_push_subscription: {
        Args: { p_subscription_id: string };
        Returns: undefined;
      };
      get_push_targets_for_users: {
        Args: { p_user_ids: string[] };
        Returns: {
          auth_key: string;
          endpoint: string;
          id: string;
          p256dh: string;
          user_id: string;
        }[];
      };
      preview_invite_code: { Args: { p_code: string }; Returns: Json };
      sync_task_assignments: {
        Args: {
          p_notify_type?: Database['public']['Enums']['notification_type'];
          p_prune_unselected?: boolean;
          p_task_id: string;
        };
        Returns: Json;
      };
      toggle_task_completion: {
        Args: {
          p_is_completed: boolean;
          p_target_user_id?: string;
          p_task_id: string;
        };
        Returns: Json;
      };
    };
    Enums: {
      account_status: 'pending' | 'active' | 'suspended';
      notification_delivery_status: 'pending' | 'sent' | 'skipped' | 'failed';
      notification_type:
        | 'task_assigned'
        | 'deadline_reminder'
        | 'task_updated'
        | 'task_cancelled';
      reminder_threshold_type: 'none' | '24h' | '3h';
      task_priority: 'low' | 'medium' | 'high' | 'urgent';
      task_status: 'draft' | 'published' | 'archived';
      user_role: 'admin' | 'member';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

export type UserRole = Database['public']['Enums']['user_role'];
export type AccountStatus = Database['public']['Enums']['account_status'];
export type TaskPriority = Database['public']['Enums']['task_priority'];
export type TaskStatus = Database['public']['Enums']['task_status'];
export type NotificationType = Database['public']['Enums']['notification_type'];
export type ReminderThresholdType = Database['public']['Enums']['reminder_threshold_type'];

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type InviteCode = Database['public']['Tables']['invite_codes']['Row'];
export type Group = Database['public']['Tables']['groups']['Row'];
export type GroupMember = Database['public']['Tables']['group_members']['Row'];
export type Task = Database['public']['Tables']['tasks']['Row'];
export type TaskAssignment = Database['public']['Tables']['task_assignments']['Row'];
export type TaskLink = Database['public']['Tables']['task_links']['Row'];
export type TaskAttachment = Database['public']['Tables']['task_attachments']['Row'];
export type PushSubscriptionRow = Database['public']['Tables']['push_subscriptions']['Row'];
export type AppNotification = Database['public']['Tables']['notifications']['Row'];
export type NotificationLog = Database['public']['Tables']['notification_logs']['Row'];
export type AuditLog = Database['public']['Tables']['audit_logs']['Row'];

export interface TaskAttachmentWithUrl extends TaskAttachment {
  signed_url?: string | null;
}

export interface TaskFeedItem extends Task {
  my_assignment?: TaskAssignment | null;
  links: TaskLink[];
  attachments: TaskAttachmentWithUrl[];
}
