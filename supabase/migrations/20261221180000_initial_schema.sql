-- ==============================================================================
-- Community Task Hub — Initial Production Schema, Triggers, RPCs & RLS Policies
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- Non-exposed schema for internal RLS helpers & bootstrap verification
CREATE SCHEMA IF NOT EXISTS app_private;
REVOKE ALL ON SCHEMA app_private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA app_private TO authenticated, service_role;

-- ==============================================================================
-- 1. ENUMS
-- ==============================================================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE public.user_role AS ENUM ('admin', 'member');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'account_status') THEN
    CREATE TYPE public.account_status AS ENUM ('pending', 'active', 'suspended');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'task_priority') THEN
    CREATE TYPE public.task_priority AS ENUM ('low', 'medium', 'high', 'urgent');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'task_status') THEN
    CREATE TYPE public.task_status AS ENUM ('draft', 'published', 'archived');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'notification_type') THEN
    CREATE TYPE public.notification_type AS ENUM (
      'task_assigned',
      'deadline_reminder',
      'task_updated',
      'task_cancelled'
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'reminder_threshold_type') THEN
    CREATE TYPE public.reminder_threshold_type AS ENUM ('none', '24h', '3h');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'notification_delivery_status') THEN
    CREATE TYPE public.notification_delivery_status AS ENUM ('pending', 'sent', 'skipped', 'failed');
  END IF;
END
$$;

-- ==============================================================================
-- 2. TABLES
-- ==============================================================================

CREATE TABLE IF NOT EXISTS app_private.bootstrap_config (
  key text PRIMARY KEY,
  secret_sha256 text NOT NULL,
  is_consumed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);
REVOKE ALL ON TABLE app_private.bootstrap_config FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  display_name text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(display_name)) BETWEEN 2 AND 100),
  avatar_url text,
  username text NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9_]{3,30}$' AND username <> 'all'),
  personal_tag text GENERATED ALWAYS AS ('@' || username) STORED UNIQUE,
  role public.user_role NOT NULL DEFAULT 'member',
  account_status public.account_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE TABLE IF NOT EXISTS public.invite_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9_-]{6,32}$'),
  description text,
  max_uses integer CHECK (max_uses IS NULL OR max_uses >= 1),
  used_count integer NOT NULL DEFAULT 0 CHECK (used_count >= 0 AND (max_uses IS NULL OR used_count <= max_uses)),
  auto_approve boolean NOT NULL DEFAULT false,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE TABLE IF NOT EXISTS public.groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(name)) BETWEEN 2 AND 100),
  group_tag text NOT NULL UNIQUE CHECK (group_tag ~ '^@[a-z0-9_]{2,40}$' AND group_tag <> '@all'),
  description text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE TABLE IF NOT EXISTS public.group_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  added_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT uq_group_members_group_user UNIQUE (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(title)) BETWEEN 3 AND 250),
  description_html text NOT NULL DEFAULT '',
  description_text text NOT NULL DEFAULT '',
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  author_name text NOT NULL DEFAULT 'Quản trị viên',
  author_avatar_url text,
  deadline timestamptz NOT NULL,
  priority public.task_priority NOT NULL DEFAULT 'medium',
  status public.task_status NOT NULL DEFAULT 'draft',
  is_pinned boolean NOT NULL DEFAULT false,
  is_archived boolean NOT NULL DEFAULT false,
  archived_at timestamptz,
  published_at timestamptz,
  assign_all boolean NOT NULL DEFAULT false,
  selected_group_ids uuid[] NOT NULL DEFAULT '{}',
  selected_user_ids uuid[] NOT NULL DEFAULT '{}',
  display_tags text[] NOT NULL DEFAULT '{}',
  assigned_count integer NOT NULL DEFAULT 0 CHECK (assigned_count >= 0),
  completed_count integer NOT NULL DEFAULT 0 CHECK (completed_count >= 0),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE TABLE IF NOT EXISTS public.task_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_active boolean NOT NULL DEFAULT true,
  is_completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  completed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT uq_task_assignments_task_user UNIQUE (task_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.task_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (pg_catalog.char_length(pg_catalog.btrim(title)) BETWEEN 1 AND 150),
  url text NOT NULL CHECK (url ~* '^https://[^\s/$.?#].[^\s]*$'),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE TABLE IF NOT EXISTS public.task_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  storage_path text NOT NULL UNIQUE,
  file_name text NOT NULL,
  mime_type text NOT NULL CHECK (mime_type IN ('image/webp', 'image/jpeg', 'image/png')),
  size_bytes integer NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 512000),
  width integer,
  height integer,
  uploaded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  endpoint text NOT NULL,
  p256dh text NOT NULL,
  auth_key text NOT NULL,
  user_agent text,
  device_label text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CONSTRAINT uq_push_subscriptions_user_endpoint UNIQUE (user_id, endpoint)
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  task_id uuid REFERENCES public.tasks(id) ON DELETE CASCADE,
  type public.notification_type NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE TABLE IF NOT EXISTS public.notification_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  type public.notification_type NOT NULL,
  reminder_threshold public.reminder_threshold_type NOT NULL DEFAULT 'none',
  status public.notification_delivery_status NOT NULL DEFAULT 'pending',
  error_message text,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  sent_at timestamptz,
  CONSTRAINT uq_notification_logs_idempotency UNIQUE (user_id, task_id, type, reminder_threshold)
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE TABLE IF NOT EXISTS public.system_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

-- Seed default system settings
INSERT INTO public.system_settings (key, value)
VALUES
  ('community_name', '"Community Task Hub"'::jsonb),
  ('max_attachments_per_task', '6'::jsonb),
  ('auto_archive_days', '30'::jsonb),
  ('reminder_hours', '[24, 3]'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- ==============================================================================
-- 3. INDEXES (All Foreign Keys & Hot Query Paths)
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_profiles_role_status ON public.profiles(role, account_status);
CREATE INDEX IF NOT EXISTS idx_profiles_created_at ON public.profiles(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_invite_codes_created_by ON public.invite_codes(created_by);
CREATE INDEX IF NOT EXISTS idx_invite_codes_created_at ON public.invite_codes(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_groups_created_by ON public.groups(created_by);

CREATE INDEX IF NOT EXISTS idx_group_members_user_id ON public.group_members(user_id);
CREATE INDEX IF NOT EXISTS idx_group_members_added_by ON public.group_members(added_by);

CREATE INDEX IF NOT EXISTS idx_tasks_created_by ON public.tasks(created_by);
CREATE INDEX IF NOT EXISTS idx_tasks_feed ON public.tasks(status, is_archived, is_pinned DESC, deadline ASC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tasks_deadline ON public.tasks(deadline ASC);

CREATE INDEX IF NOT EXISTS idx_task_assignments_user_id ON public.task_assignments(user_id, is_completed);
CREATE INDEX IF NOT EXISTS idx_task_assignments_completed_by ON public.task_assignments(completed_by);

CREATE INDEX IF NOT EXISTS idx_task_links_task_id ON public.task_links(task_id, sort_order);

CREATE INDEX IF NOT EXISTS idx_task_attachments_task_id ON public.task_attachments(task_id);
CREATE INDEX IF NOT EXISTS idx_task_attachments_uploaded_by ON public.task_attachments(uploaded_by);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_endpoint ON public.push_subscriptions(endpoint);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_task_id ON public.notifications(task_id);

CREATE INDEX IF NOT EXISTS idx_notification_logs_task_id ON public.notification_logs(task_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id ON public.audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_system_settings_updated_by ON public.system_settings(updated_by);

-- ==============================================================================
-- 4. INTERNAL RLS HELPER FUNCTIONS (app_private — non-exposed schema)
-- ==============================================================================
CREATE OR REPLACE FUNCTION app_private.is_active_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
      AND p.account_status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION app_private.is_active_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.account_status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION app_private.is_assigned_to_task(p_task_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.task_assignments ta
    JOIN public.tasks t ON t.id = ta.task_id
    WHERE ta.task_id = p_task_id
      AND ta.user_id = (SELECT auth.uid())
      AND ta.is_active = true
      AND t.status IN ('published', 'archived')
  );
$$;

REVOKE ALL ON FUNCTION app_private.is_active_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION app_private.is_active_user() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION app_private.is_assigned_to_task(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION app_private.is_active_admin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION app_private.is_active_user() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION app_private.is_assigned_to_task(uuid) TO authenticated, service_role;

-- ==============================================================================
-- 5. TRIGGERS FOR INTEGRITY, SECURITY & DENORMALIZED COUNTERS
-- ==============================================================================

-- 5.1 Auto-update updated_at
CREATE OR REPLACE FUNCTION app_private.touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION app_private.touch_updated_at();

DROP TRIGGER IF EXISTS trg_groups_updated_at ON public.groups;
CREATE TRIGGER trg_groups_updated_at
  BEFORE UPDATE ON public.groups
  FOR EACH ROW EXECUTE FUNCTION app_private.touch_updated_at();

DROP TRIGGER IF EXISTS trg_tasks_updated_at ON public.tasks;
CREATE TRIGGER trg_tasks_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION app_private.touch_updated_at();

DROP TRIGGER IF EXISTS trg_task_assignments_updated_at ON public.task_assignments;
CREATE TRIGGER trg_task_assignments_updated_at
  BEFORE UPDATE ON public.task_assignments
  FOR EACH ROW EXECUTE FUNCTION app_private.touch_updated_at();

DROP TRIGGER IF EXISTS trg_push_subscriptions_updated_at ON public.push_subscriptions;
CREATE TRIGGER trg_push_subscriptions_updated_at
  BEFORE UPDATE ON public.push_subscriptions
  FOR EACH ROW EXECUTE FUNCTION app_private.touch_updated_at();

-- 5.2 Guard profile privilege escalation & protect last active Admin
CREATE OR REPLACE FUNCTION app_private.guard_profile_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_remaining_admins integer;
  v_is_privileged_db_role boolean;
BEGIN
  v_is_privileged_db_role := current_user IN ('postgres', 'supabase_admin', 'supabase_auth_admin')
    OR COALESCE(pg_catalog.current_setting('request.jwt.claim.role', true), '') = 'service_role';

  IF TG_OP = 'UPDATE' THEN
    IF NOT v_is_privileged_db_role AND NOT app_private.is_active_admin() THEN
      IF NEW.role IS DISTINCT FROM OLD.role
         OR NEW.account_status IS DISTINCT FROM OLD.account_status
         OR NEW.email IS DISTINCT FROM OLD.email THEN
        RAISE EXCEPTION 'FORBIDDEN_PROFILE_ESCALATION: Không được phép tự thay đổi vai trò, email hoặc trạng thái tài khoản.';
      END IF;
    END IF;

    -- Sync author_name/avatar on authored tasks when display_name or avatar_url changes
    IF NEW.display_name IS DISTINCT FROM OLD.display_name OR NEW.avatar_url IS DISTINCT FROM OLD.avatar_url THEN
      UPDATE public.tasks
      SET author_name = NEW.display_name,
          author_avatar_url = NEW.avatar_url
      WHERE created_by = NEW.id;
    END IF;

    -- Protect last active admin from demotion or suspension
    IF OLD.role = 'admin' AND OLD.account_status = 'active'
       AND (NEW.role <> 'admin' OR NEW.account_status <> 'active') THEN
      SELECT count(*) INTO v_remaining_admins
      FROM public.profiles
      WHERE role = 'admin'
        AND account_status = 'active'
        AND id <> OLD.id;

      IF v_remaining_admins = 0 THEN
        RAISE EXCEPTION 'LAST_ADMIN_PROTECTED: Không thể khóa hoặc hạ quyền tài khoản Admin đang hoạt động cuối cùng.';
      END IF;
    END IF;

    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.role = 'admin' AND OLD.account_status = 'active' THEN
      SELECT count(*) INTO v_remaining_admins
      FROM public.profiles
      WHERE role = 'admin'
        AND account_status = 'active'
        AND id <> OLD.id;

      IF v_remaining_admins = 0 THEN
        RAISE EXCEPTION 'LAST_ADMIN_PROTECTED: Không thể xóa tài khoản Admin đang hoạt động cuối cùng.';
      END IF;
    END IF;
    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_changes ON public.profiles;
CREATE TRIGGER trg_guard_profile_changes
  BEFORE UPDATE OR DELETE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION app_private.guard_profile_changes();

-- 5.3 Guard notification updates by Members (only is_read & read_at may change)
CREATE OR REPLACE FUNCTION app_private.guard_notification_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT app_private.is_active_admin() THEN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.task_id IS DISTINCT FROM OLD.task_id
       OR NEW.type IS DISTINCT FROM OLD.type
       OR NEW.title IS DISTINCT FROM OLD.title
       OR NEW.body IS DISTINCT FROM OLD.body THEN
      RAISE EXCEPTION 'FORBIDDEN_NOTIFICATION_EDIT: Chỉ được phép cập nhật trạng thái đã đọc.';
    END IF;
  END IF;
  IF NEW.is_read AND NOT OLD.is_read THEN
    NEW.read_at := COALESCE(NEW.read_at, pg_catalog.now());
  ELSIF NOT NEW.is_read THEN
    NEW.read_at := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_notification_update ON public.notifications;
CREATE TRIGGER trg_guard_notification_update
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION app_private.guard_notification_update();

-- 5.4 Guard task_assignments updates (enforce deadline for non-admins) & sync counters
CREATE OR REPLACE FUNCTION app_private.guard_task_assignment_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_task public.tasks%ROWTYPE;
  v_is_privileged boolean;
BEGIN
  v_is_privileged := current_user IN ('postgres', 'supabase_admin')
    OR COALESCE(pg_catalog.current_setting('request.jwt.claim.role', true), '') = 'service_role'
    OR app_private.is_active_admin();

  IF NOT v_is_privileged THEN
    IF NEW.task_id IS DISTINCT FROM OLD.task_id
       OR NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.assigned_at IS DISTINCT FROM OLD.assigned_at
       OR NEW.is_active IS DISTINCT FROM OLD.is_active THEN
      RAISE EXCEPTION 'FORBIDDEN_ASSIGNMENT_MUTATION: Không thể sửa thông tin phân công.';
    END IF;

    IF NOT OLD.is_active THEN
      RAISE EXCEPTION 'NOT_ASSIGNED: Người dùng không còn trong danh sách giao nhiệm vụ.';
    END IF;

    SELECT * INTO v_task FROM public.tasks WHERE id = OLD.task_id;
    IF NOT FOUND OR v_task.status <> 'published' OR v_task.is_archived THEN
      RAISE EXCEPTION 'TASK_NOT_ACTIVE: Nhiệm vụ đã lưu trữ hoặc chưa xuất bản.';
    END IF;

    IF v_task.deadline <= pg_catalog.now() THEN
      RAISE EXCEPTION 'DEADLINE_PASSED: Đã quá thời hạn deadline, thành viên không thể thay đổi trạng thái hoàn thành.';
    END IF;
  END IF;

  IF NEW.is_completed AND NOT OLD.is_completed THEN
    NEW.completed_at := COALESCE(NEW.completed_at, pg_catalog.now());
    NEW.completed_by := COALESCE((SELECT auth.uid()), NEW.user_id);
  ELSIF NOT NEW.is_completed AND OLD.is_completed THEN
    NEW.completed_at := NULL;
    NEW.completed_by := (SELECT auth.uid());
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_task_assignment_update ON public.task_assignments;
CREATE TRIGGER trg_guard_task_assignment_update
  BEFORE UPDATE ON public.task_assignments
  FOR EACH ROW EXECUTE FUNCTION app_private.guard_task_assignment_update();

CREATE OR REPLACE FUNCTION app_private.sync_task_progress_counters()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_task_id uuid;
BEGIN
  v_task_id := COALESCE(NEW.task_id, OLD.task_id);

  UPDATE public.tasks t
  SET assigned_count = (
        SELECT count(*)::integer FROM public.task_assignments ta WHERE ta.task_id = v_task_id AND ta.is_active = true
      ),
      completed_count = (
        SELECT count(*)::integer FROM public.task_assignments ta WHERE ta.task_id = v_task_id AND ta.is_active = true AND ta.is_completed = true
      )
  WHERE t.id = v_task_id;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_task_progress_counters ON public.task_assignments;
CREATE TRIGGER trg_sync_task_progress_counters
  AFTER INSERT OR DELETE OR UPDATE OF is_completed, is_active ON public.task_assignments
  FOR EACH ROW EXECUTE FUNCTION app_private.sync_task_progress_counters();

-- 5.5 Closed-Community Signup & Atomic Invite Code / First-Admin Bootstrap Trigger
CREATE OR REPLACE FUNCTION app_private.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_created_by_admin boolean;
  v_invite_code text;
  v_bootstrap_secret text;
  v_expected_hash text;
  v_provided_hash text;
  v_invite public.invite_codes%ROWTYPE;
  v_display_name text;
  v_username text;
  v_role public.user_role := 'member';
  v_status public.account_status := 'pending';
  v_base_username text;
  v_suffix integer := 0;
BEGIN
  v_created_by_admin := COALESCE((NEW.raw_app_meta_data->>'created_by_admin')::boolean, false);
  v_invite_code := pg_catalog.upper(pg_catalog.btrim(COALESCE(NEW.raw_user_meta_data->>'invite_code', '')));
  v_bootstrap_secret := COALESCE(NEW.raw_user_meta_data->>'bootstrap_secret', '');

  v_display_name := pg_catalog.btrim(COALESCE(
    NEW.raw_user_meta_data->>'display_name',
    NEW.raw_user_meta_data->>'full_name',
    pg_catalog.split_part(NEW.email, '@', 1)
  ));
  IF pg_catalog.char_length(v_display_name) < 2 THEN
    v_display_name := 'Thành viên mới';
  END IF;

  v_base_username := pg_catalog.lower(pg_catalog.regexp_replace(
    COALESCE(NEW.raw_user_meta_data->>'username', pg_catalog.split_part(NEW.email, '@', 1)),
    '[^a-zA-Z0-9_]',
    '',
    'g'
  ));
  IF pg_catalog.char_length(v_base_username) < 3 OR v_base_username = 'all' THEN
    v_base_username := 'user_' || pg_catalog.substr(pg_catalog.replace(NEW.id::text, '-', ''), 1, 6);
  END IF;
  v_base_username := pg_catalog.substr(v_base_username, 1, 24);
  v_username := v_base_username;

  -- Ensure unique username if collision occurs
  WHILE EXISTS (SELECT 1 FROM public.profiles p WHERE p.username = v_username) LOOP
    v_suffix := v_suffix + 1;
    v_username := v_base_username || '_' || v_suffix::text;
  END LOOP;

  IF v_created_by_admin THEN
    -- Trusted service_role / Admin creation flow
    v_role := COALESCE((NEW.raw_app_meta_data->>'initial_role')::public.user_role, 'member');
    v_status := COALESCE((NEW.raw_app_meta_data->>'initial_status')::public.account_status, 'active');

  ELSIF v_bootstrap_secret <> '' THEN
    -- First-Admin Bootstrap flow (serialized with EXCLUSIVE table lock)
    LOCK TABLE public.profiles IN EXCLUSIVE MODE;

    IF EXISTS (SELECT 1 FROM public.profiles p WHERE p.role = 'admin') THEN
      RAISE EXCEPTION 'BOOTSTRAP_ALREADY_COMPLETED: Hệ thống đã có Admin, không thể bootstrap lại.';
    END IF;

    SELECT bc.secret_sha256 INTO v_expected_hash
    FROM app_private.bootstrap_config bc
    WHERE bc.key = 'admin_bootstrap_secret'
      AND bc.is_consumed = false;

    IF v_expected_hash IS NULL OR v_expected_hash = '' THEN
      RAISE EXCEPTION 'BOOTSTRAP_NOT_CONFIGURED: Chưa cấu hình khóa bootstrap Admin trên hệ thống.';
    END IF;

    v_provided_hash := pg_catalog.encode(extensions.digest(v_bootstrap_secret::bytea, 'sha256'), 'hex');
    IF v_provided_hash <> v_expected_hash THEN
      RAISE EXCEPTION 'INVALID_BOOTSTRAP_SECRET: Mã bí mật khởi tạo Admin đầu tiên không chính xác.';
    END IF;

    -- Consume one-time bootstrap config & strip secret from user_metadata
    UPDATE app_private.bootstrap_config
    SET is_consumed = true,
        secret_sha256 = ''
    WHERE key = 'admin_bootstrap_secret';
    UPDATE auth.users
    SET raw_user_meta_data = raw_user_meta_data - 'bootstrap_secret'
    WHERE id = NEW.id;

    v_role := 'admin';
    v_status := 'active';

  ELSIF v_invite_code <> '' THEN
    -- Closed-community Invite Code flow (row-level lock prevents concurrent over-use)
    SELECT * INTO v_invite
    FROM public.invite_codes ic
    WHERE ic.code = v_invite_code
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'INVITE_INVALID: Mã mời không tồn tại.';
    END IF;

    IF v_invite.revoked_at IS NOT NULL THEN
      RAISE EXCEPTION 'INVITE_REVOKED: Mã mời đã bị thu hồi.';
    END IF;

    IF v_invite.expires_at IS NOT NULL AND v_invite.expires_at <= pg_catalog.now() THEN
      RAISE EXCEPTION 'INVITE_EXPIRED: Mã mời đã hết hạn sử dụng.';
    END IF;

    IF v_invite.max_uses IS NOT NULL AND v_invite.used_count >= v_invite.max_uses THEN
      RAISE EXCEPTION 'INVITE_EXHAUSTED: Mã mời đã hết lượt sử dụng.';
    END IF;

    UPDATE public.invite_codes
    SET used_count = used_count + 1
    WHERE id = v_invite.id;

    v_role := 'member';
    v_status := CASE WHEN v_invite.auto_approve THEN 'active'::public.account_status ELSE 'pending'::public.account_status END;

  ELSE
    RAISE EXCEPTION 'INVITE_REQUIRED: Hệ thống cộng đồng kín yêu cầu Mã mời hợp lệ để đăng ký.';
  END IF;

  INSERT INTO public.profiles (
    id,
    email,
    display_name,
    username,
    role,
    account_status
  ) VALUES (
    NEW.id,
    pg_catalog.lower(NEW.email),
    v_display_name,
    v_username,
    v_role,
    v_status
  );

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    NEW.id,
    CASE WHEN v_role = 'admin' THEN 'auth.bootstrap_admin' ELSE 'auth.register' END,
    'profile',
    NEW.id::text,
    pg_catalog.jsonb_build_object(
      'username', v_username,
      'role', v_role,
      'account_status', v_status,
      'used_invite', CASE WHEN v_invite_code <> '' THEN v_invite_code ELSE NULL END
    )
  );

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION app_private.handle_new_auth_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION app_private.handle_new_auth_user();

-- ==============================================================================
-- 6. SAFE PUBLIC RPC FUNCTIONS
-- ==============================================================================

-- 6.1 Check whether First-Admin bootstrap is still available (no PII leaked)
CREATE OR REPLACE FUNCTION public.check_bootstrap_status()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT pg_catalog.jsonb_build_object(
    'has_admin', EXISTS (SELECT 1 FROM public.profiles p WHERE p.role = 'admin'),
    'bootstrap_ready', EXISTS (
      SELECT 1 FROM app_private.bootstrap_config bc
      WHERE bc.key = 'admin_bootstrap_secret' AND bc.is_consumed = false AND bc.secret_sha256 <> ''
    )
  );
$$;
REVOKE ALL ON FUNCTION public.check_bootstrap_status() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_bootstrap_status() TO anon, authenticated;

-- 6.2 Pre-validate an Invite Code without exposing the invite_codes table
CREATE OR REPLACE FUNCTION public.preview_invite_code(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_inv public.invite_codes%ROWTYPE;
  v_norm text := pg_catalog.upper(pg_catalog.btrim(COALESCE(p_code, '')));
BEGIN
  IF v_norm = '' THEN
    RETURN pg_catalog.jsonb_build_object('valid', false, 'reason', 'Vui lòng nhập mã mời.');
  END IF;

  SELECT * INTO v_inv FROM public.invite_codes WHERE code = v_norm;
  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('valid', false, 'reason', 'Mã mời không tồn tại.');
  END IF;
  IF v_inv.revoked_at IS NOT NULL THEN
    RETURN pg_catalog.jsonb_build_object('valid', false, 'reason', 'Mã mời đã bị thu hồi.');
  END IF;
  IF v_inv.expires_at IS NOT NULL AND v_inv.expires_at <= pg_catalog.now() THEN
    RETURN pg_catalog.jsonb_build_object('valid', false, 'reason', 'Mã mời đã hết hạn.');
  END IF;
  IF v_inv.max_uses IS NOT NULL AND v_inv.used_count >= v_inv.max_uses THEN
    RETURN pg_catalog.jsonb_build_object('valid', false, 'reason', 'Mã mời đã hết số lượt sử dụng.');
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'valid', true,
    'auto_approve', v_inv.auto_approve
  );
END;
$$;
REVOKE ALL ON FUNCTION public.preview_invite_code(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.preview_invite_code(text) TO anon, authenticated;

-- 6.3 Check username availability without exposing profiles
CREATE OR REPLACE FUNCTION public.check_username_available(p_username text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT pg_catalog.lower(pg_catalog.btrim(COALESCE(p_username, ''))) ~ '^[a-z0-9_]{3,30}$'
    AND pg_catalog.lower(pg_catalog.btrim(COALESCE(p_username, ''))) <> 'all'
    AND NOT EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.username = pg_catalog.lower(pg_catalog.btrim(p_username))
        AND p.id IS DISTINCT FROM (SELECT auth.uid())
    );
$$;
REVOKE ALL ON FUNCTION public.check_username_available(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.check_username_available(text) TO anon, authenticated;

-- 6.4 Snapshot & Sync Task Assignments on Publish / Explicit Admin Sync
CREATE OR REPLACE FUNCTION public.sync_task_assignments(
  p_task_id uuid,
  p_prune_unselected boolean DEFAULT false,
  p_notify_type public.notification_type DEFAULT 'task_assigned'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_task public.tasks%ROWTYPE;
  v_target_user_ids uuid[];
  v_newly_assigned_ids uuid[];
  v_tags text[] := '{}';
  v_group_tags text[];
  v_user_tags text[];
  v_actor uuid := (SELECT auth.uid());
BEGIN
  IF v_actor IS NULL OR NOT app_private.is_active_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN: Chỉ Admin đang hoạt động mới có quyền phân phối nhiệm vụ.';
  END IF;

  SELECT * INTO v_task FROM public.tasks WHERE id = p_task_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Không tìm thấy nhiệm vụ.';
  END IF;

  -- Build human-readable display tags snapshot
  IF v_task.assign_all THEN
    v_tags := ARRAY['@all'];
  END IF;

  IF pg_catalog.cardinality(v_task.selected_group_ids) > 0 THEN
    SELECT COALESCE(pg_catalog.array_agg(g.group_tag ORDER BY g.group_tag), '{}')
    INTO v_group_tags
    FROM public.groups g
    WHERE g.id = ANY(v_task.selected_group_ids);
    v_tags := v_tags || v_group_tags;
  END IF;

  IF pg_catalog.cardinality(v_task.selected_user_ids) > 0 THEN
    SELECT COALESCE(pg_catalog.array_agg(p.personal_tag ORDER BY p.personal_tag), '{}')
    INTO v_user_tags
    FROM public.profiles p
    WHERE p.id = ANY(v_task.selected_user_ids);
    v_tags := v_tags || v_user_tags;
  END IF;

  -- Resolve deduplicated ACTIVE members snapshot at publish/sync moment
  IF v_task.status = 'draft' THEN
    UPDATE public.tasks
    SET display_tags = v_tags
    WHERE id = p_task_id;

    RETURN pg_catalog.jsonb_build_object(
      'newly_assigned_user_ids', '[]'::jsonb,
      'total_assigned', 0,
      'display_tags', pg_catalog.to_jsonb(v_tags)
    );
  END IF;

  IF v_task.assign_all THEN
    SELECT COALESCE(pg_catalog.array_agg(DISTINCT p.id), '{}')
    INTO v_target_user_ids
    FROM public.profiles p
    WHERE p.account_status = 'active';
  ELSE
    SELECT COALESCE(pg_catalog.array_agg(DISTINCT u.user_id), '{}')
    INTO v_target_user_ids
    FROM (
      SELECT p.id AS user_id
      FROM public.profiles p
      WHERE p.id = ANY(v_task.selected_user_ids)
        AND p.account_status = 'active'
      UNION
      SELECT gm.user_id
      FROM public.group_members gm
      JOIN public.profiles p ON p.id = gm.user_id
      WHERE gm.group_id = ANY(v_task.selected_group_ids)
        AND p.account_status = 'active'
    ) u;
  END IF;

  IF p_prune_unselected THEN
    UPDATE public.task_assignments ta
    SET is_active = false
    WHERE ta.task_id = p_task_id
      AND ta.is_completed = false
      AND ta.is_active = true
      AND NOT (ta.user_id = ANY(v_target_user_ids));
  END IF;

  WITH upserted AS (
    INSERT INTO public.task_assignments (task_id, user_id, is_active)
    SELECT p_task_id, uid, true
    FROM pg_catalog.unnest(v_target_user_ids) AS uid
    ON CONFLICT (task_id, user_id) DO UPDATE
      SET is_active = true
      WHERE public.task_assignments.is_active = false
    RETURNING user_id
  )
  SELECT COALESCE(pg_catalog.array_agg(user_id), '{}')
  INTO v_newly_assigned_ids
  FROM upserted;

  UPDATE public.tasks
  SET display_tags = v_tags,
      published_at = COALESCE(published_at, pg_catalog.now())
  WHERE id = p_task_id;

  -- Create in-app notifications & idempotency logs for newly assigned active members
  IF pg_catalog.cardinality(v_newly_assigned_ids) > 0 AND v_task.status = 'published' THEN
    INSERT INTO public.notifications (user_id, task_id, type, title, body)
    SELECT
      uid,
      p_task_id,
      p_notify_type,
      CASE
        WHEN p_notify_type = 'task_updated' THEN 'Nhiệm vụ được cập nhật'
        ELSE 'Nhiệm vụ mới được giao'
      END,
      'Bạn được giao nhiệm vụ: "' || v_task.title || '"'
    FROM pg_catalog.unnest(v_newly_assigned_ids) AS uid;

    INSERT INTO public.notification_logs (user_id, task_id, type, reminder_threshold, status, sent_at)
    SELECT
      uid,
      p_task_id,
      'task_assigned'::public.notification_type,
      'none'::public.reminder_threshold_type,
      'sent'::public.notification_delivery_status,
      pg_catalog.now()
    FROM pg_catalog.unnest(v_newly_assigned_ids) AS uid
    ON CONFLICT (user_id, task_id, type, reminder_threshold) DO NOTHING;
  END IF;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    v_actor,
    'task.sync_assignments',
    'task',
    p_task_id::text,
    pg_catalog.jsonb_build_object(
      'newly_assigned_count', pg_catalog.cardinality(v_newly_assigned_ids),
      'target_count', pg_catalog.cardinality(v_target_user_ids),
      'prune_unselected', p_prune_unselected
    )
  );

  RETURN pg_catalog.jsonb_build_object(
    'newly_assigned_user_ids', pg_catalog.to_jsonb(v_newly_assigned_ids),
    'total_assigned', (SELECT count(*) FROM public.task_assignments WHERE task_id = p_task_id AND is_active = true),
    'display_tags', pg_catalog.to_jsonb(v_tags)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.sync_task_assignments(uuid, boolean, public.notification_type) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_task_assignments(uuid, boolean, public.notification_type) TO authenticated;

-- 6.5 Toggle Task Completion (with Deadline enforcement & Audit Log)
CREATE OR REPLACE FUNCTION public.toggle_task_completion(
  p_task_id uuid,
  p_is_completed boolean,
  p_target_user_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := (SELECT auth.uid());
  v_is_admin boolean;
  v_target_uid uuid;
  v_task public.tasks%ROWTYPE;
  v_assignment public.task_assignments%ROWTYPE;
BEGIN
  IF v_actor IS NULL OR NOT app_private.is_active_user() THEN
    RAISE EXCEPTION 'ACCOUNT_INACTIVE: Tài khoản chưa được kích hoạt hoặc chưa đăng nhập.';
  END IF;

  v_is_admin := app_private.is_active_admin();
  v_target_uid := COALESCE(p_target_user_id, v_actor);

  IF v_target_uid <> v_actor AND NOT v_is_admin THEN
    RAISE EXCEPTION 'FORBIDDEN: Chỉ Admin mới có thể điều chỉnh trạng thái hoàn thành của thành viên khác.';
  END IF;

  SELECT * INTO v_task FROM public.tasks WHERE id = p_task_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Nhiệm vụ không tồn tại.';
  END IF;

  SELECT * INTO v_assignment
  FROM public.task_assignments
  WHERE task_id = p_task_id AND user_id = v_target_uid AND is_active = true
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_ASSIGNED: Người dùng không được giao nhiệm vụ này.';
  END IF;

  IF NOT v_is_admin THEN
    IF v_task.status <> 'published' OR v_task.is_archived THEN
      RAISE EXCEPTION 'TASK_NOT_ACTIVE: Nhiệm vụ đã lưu trữ, không thể cập nhật.';
    END IF;
    IF v_task.deadline <= pg_catalog.now() THEN
      RAISE EXCEPTION 'DEADLINE_PASSED: Đã quá hạn deadline, không thể thay đổi trạng thái hoàn thành.';
    END IF;
  END IF;

  UPDATE public.task_assignments
  SET is_completed = p_is_completed,
      completed_at = CASE WHEN p_is_completed THEN pg_catalog.now() ELSE NULL END,
      completed_by = v_actor
  WHERE id = v_assignment.id
  RETURNING * INTO v_assignment;

  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  VALUES (
    v_actor,
    CASE WHEN p_is_completed THEN 'task.complete' ELSE 'task.uncomplete' END,
    'task_assignment',
    v_assignment.id::text,
    pg_catalog.jsonb_build_object(
      'task_id', p_task_id,
      'target_user_id', v_target_uid,
      'admin_override', (v_target_uid <> v_actor OR v_task.deadline <= pg_catalog.now())
    )
  );

  SELECT * INTO v_task FROM public.tasks WHERE id = p_task_id;

  RETURN pg_catalog.jsonb_build_object(
    'task_id', p_task_id,
    'user_id', v_target_uid,
    'is_completed', v_assignment.is_completed,
    'completed_at', v_assignment.completed_at,
    'completed_count', v_task.completed_count,
    'assigned_count', v_task.assigned_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.toggle_task_completion(uuid, boolean, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.toggle_task_completion(uuid, boolean, uuid) TO authenticated;

-- 6.6 Admin-only Push Target Lookup & Cleanup (keeps push_subscriptions table RLS private to owner)
CREATE OR REPLACE FUNCTION public.get_push_targets_for_users(p_user_ids uuid[])
RETURNS TABLE (
  id uuid,
  user_id uuid,
  endpoint text,
  p256dh text,
  auth_key text
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT app_private.is_active_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN: Chỉ Admin mới được phép truy vấn danh sách nhận thông báo đẩy.';
  END IF;

  RETURN QUERY
  SELECT ps.id, ps.user_id, ps.endpoint, ps.p256dh, ps.auth_key
  FROM public.push_subscriptions ps
  JOIN public.profiles p ON p.id = ps.user_id
  WHERE ps.user_id = ANY(p_user_ids)
    AND ps.is_active = true
    AND p.account_status = 'active';
END;
$$;

REVOKE ALL ON FUNCTION public.get_push_targets_for_users(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_push_targets_for_users(uuid[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.deactivate_push_subscription(p_subscription_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT app_private.is_active_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  UPDATE public.push_subscriptions SET is_active = false WHERE id = p_subscription_id;
END;
$$;

REVOKE ALL ON FUNCTION public.deactivate_push_subscription(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.deactivate_push_subscription(uuid) TO authenticated;

-- 6.7 Admin-only Auto-Archive Overdue Tasks (preserves assignments, completions, stats & logs)
CREATE OR REPLACE FUNCTION public.archive_overdue_tasks(p_days integer DEFAULT 30)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_count integer := 0;
  v_actor uuid := (SELECT auth.uid());
BEGIN
  IF v_actor IS NULL OR NOT app_private.is_active_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  WITH archived AS (
    UPDATE public.tasks
    SET status = 'archived',
        is_archived = true,
        archived_at = pg_catalog.now(),
        is_pinned = false
    WHERE status = 'published'
      AND is_archived = false
      AND deadline < pg_catalog.now() - pg_catalog.make_interval(days => GREATEST(p_days, 1))
    RETURNING id
  )
  SELECT count(*)::integer INTO v_count FROM archived;

  IF v_count > 0 THEN
    INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    VALUES (
      v_actor,
      'task.bulk_archive',
      'task',
      NULL,
      pg_catalog.jsonb_build_object('archived_count', v_count, 'threshold_days', p_days)
    );
  END IF;

  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.archive_overdue_tasks(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.archive_overdue_tasks(integer) TO authenticated;

-- 6.8 Claim Due Deadline Reminders Atomically (Idempotent Window Scheduler)
CREATE OR REPLACE FUNCTION public.claim_due_deadline_reminders()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_is_service_role boolean;
  v_result jsonb;
BEGIN
  v_is_service_role := current_user IN ('postgres', 'supabase_admin')
    OR COALESCE(pg_catalog.current_setting('request.jwt.claim.role', true), '') = 'service_role';

  IF NOT v_is_service_role AND NOT app_private.is_active_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN: Chỉ tiến trình Cron hợp lệ hoặc Admin mới được kích hoạt quét nhắc hạn.';
  END IF;

  WITH candidates AS (
    SELECT
      ta.user_id,
      t.id AS task_id,
      t.title AS task_title,
      t.deadline,
      CASE
        WHEN t.deadline <= pg_catalog.now() + interval '3 hours 30 minutes'
          THEN '3h'::public.reminder_threshold_type
        ELSE '24h'::public.reminder_threshold_type
      END AS threshold
    FROM public.task_assignments ta
    JOIN public.tasks t ON t.id = ta.task_id
    JOIN public.profiles p ON p.id = ta.user_id
    WHERE ta.is_active = true
      AND ta.is_completed = false
      AND p.account_status = 'active'
      AND t.status = 'published'
      AND t.is_archived = false
      AND t.deadline > pg_catalog.now()
      AND t.deadline <= pg_catalog.now() + interval '24 hours 30 minutes'
  ),
  claimed AS (
    INSERT INTO public.notification_logs (user_id, task_id, type, reminder_threshold, status)
    SELECT c.user_id, c.task_id, 'deadline_reminder'::public.notification_type, c.threshold, 'pending'::public.notification_delivery_status
    FROM candidates c
    ON CONFLICT (user_id, task_id, type, reminder_threshold) DO NOTHING
    RETURNING id AS log_id, user_id, task_id, reminder_threshold
  ),
  enriched AS (
    SELECT cl.log_id, cl.user_id, cl.task_id, cl.reminder_threshold, t.title AS task_title, t.deadline
    FROM claimed cl
    JOIN public.tasks t ON t.id = cl.task_id
  ),
  inserted_in_app AS (
    INSERT INTO public.notifications (user_id, task_id, type, title, body)
    SELECT
      e.user_id,
      e.task_id,
      'deadline_reminder'::public.notification_type,
      CASE WHEN e.reminder_threshold = '3h' THEN 'Sắp hết hạn nhiệm vụ (< 3 giờ)' ELSE 'Nhắc hạn nhiệm vụ (< 24 giờ)' END,
      'Nhiệm vụ "' || e.task_title || '" sẽ hết hạn lúc ' ||
        pg_catalog.to_char(e.deadline AT TIME ZONE 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY HH24:MI') || '. Vui lòng hoàn thành đúng hạn.'
    FROM enriched e
    RETURNING id
  )
  SELECT pg_catalog.jsonb_build_object(
    'claimed_count', (SELECT count(*) FROM enriched),
    'items', COALESCE((
      SELECT pg_catalog.jsonb_agg(
        pg_catalog.jsonb_build_object(
          'log_id', e.log_id,
          'user_id', e.user_id,
          'task_id', e.task_id,
          'reminder_threshold', e.reminder_threshold,
          'task_title', e.task_title,
          'deadline', e.deadline,
          'subscriptions', COALESCE((
            SELECT pg_catalog.jsonb_agg(
              pg_catalog.jsonb_build_object('id', ps.id, 'endpoint', ps.endpoint, 'p256dh', ps.p256dh, 'auth_key', ps.auth_key)
            )
            FROM public.push_subscriptions ps
            WHERE ps.user_id = e.user_id AND ps.is_active = true
          ), '[]'::jsonb)
        )
      )
      FROM enriched e
    ), '[]'::jsonb)
  ) INTO v_result;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_due_deadline_reminders() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_due_deadline_reminders() TO authenticated, service_role;

-- ==============================================================================
-- 7. ROW LEVEL SECURITY (Single Permissive Policy Per Action Per Role)
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invite_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Explicit table grants for Data API (no TRUNCATE, no anon access, least-privilege DML)
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.invite_codes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.groups TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.group_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tasks TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.task_assignments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.task_links TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.task_attachments TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.notification_logs TO authenticated;
GRANT SELECT, INSERT ON public.audit_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.system_settings TO authenticated;

-- 7.1 profiles: Users can read their own profile (even if pending/suspended to show status screen); Admins read/update all
CREATE POLICY profiles_select_policy ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = (SELECT auth.uid())
    OR (SELECT app_private.is_active_admin())
  );

CREATE POLICY profiles_update_policy ON public.profiles
  FOR UPDATE TO authenticated
  USING (
    (id = (SELECT auth.uid()) AND (SELECT app_private.is_active_user()))
    OR (SELECT app_private.is_active_admin())
  )
  WITH CHECK (
    (id = (SELECT auth.uid()) AND (SELECT app_private.is_active_user()))
    OR (SELECT app_private.is_active_admin())
  );

-- 7.2 invite_codes: Admin only
CREATE POLICY invite_codes_select_policy ON public.invite_codes
  FOR SELECT TO authenticated
  USING ((SELECT app_private.is_active_admin()));

CREATE POLICY invite_codes_insert_policy ON public.invite_codes
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_private.is_active_admin()));

CREATE POLICY invite_codes_update_policy ON public.invite_codes
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_active_admin()))
  WITH CHECK ((SELECT app_private.is_active_admin()));

-- 7.3 groups: Active users can read groups (for group filter in Task Feed); Admin manages all
CREATE POLICY groups_select_policy ON public.groups
  FOR SELECT TO authenticated
  USING ((SELECT app_private.is_active_user()));

CREATE POLICY groups_insert_policy ON public.groups
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_private.is_active_admin()));

CREATE POLICY groups_update_policy ON public.groups
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_active_admin()))
  WITH CHECK ((SELECT app_private.is_active_admin()));

CREATE POLICY groups_delete_policy ON public.groups
  FOR DELETE TO authenticated
  USING ((SELECT app_private.is_active_admin()));

-- 7.4 group_members: Active users see ONLY their own group memberships; Admin manages all
CREATE POLICY group_members_select_policy ON public.group_members
  FOR SELECT TO authenticated
  USING (
    (user_id = (SELECT auth.uid()) AND (SELECT app_private.is_active_user()))
    OR (SELECT app_private.is_active_admin())
  );

CREATE POLICY group_members_insert_policy ON public.group_members
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_private.is_active_admin()));

CREATE POLICY group_members_update_policy ON public.group_members
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_active_admin()))
  WITH CHECK ((SELECT app_private.is_active_admin()));

CREATE POLICY group_members_delete_policy ON public.group_members
  FOR DELETE TO authenticated
  USING ((SELECT app_private.is_active_admin()));

-- 7.5 tasks: Active Members ONLY see published/archived tasks assigned to them; Admin manages all
CREATE POLICY tasks_select_policy ON public.tasks
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_active_admin())
    OR (
      (SELECT app_private.is_active_user())
      AND status IN ('published', 'archived')
      AND (SELECT app_private.is_assigned_to_task(id))
    )
  );

CREATE POLICY tasks_insert_policy ON public.tasks
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_private.is_active_admin()));

CREATE POLICY tasks_update_policy ON public.tasks
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_active_admin()))
  WITH CHECK ((SELECT app_private.is_active_admin()));

CREATE POLICY tasks_delete_policy ON public.tasks
  FOR DELETE TO authenticated
  USING ((SELECT app_private.is_active_admin()));

-- 7.6 task_assignments: Active Members ONLY see/update their own active assignment; Admin sees/manages all
CREATE POLICY task_assignments_select_policy ON public.task_assignments
  FOR SELECT TO authenticated
  USING (
    (user_id = (SELECT auth.uid()) AND is_active = true AND (SELECT app_private.is_active_user()))
    OR (SELECT app_private.is_active_admin())
  );

CREATE POLICY task_assignments_insert_policy ON public.task_assignments
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_private.is_active_admin()));

CREATE POLICY task_assignments_update_policy ON public.task_assignments
  FOR UPDATE TO authenticated
  USING (
    (user_id = (SELECT auth.uid()) AND is_active = true AND (SELECT app_private.is_active_user()))
    OR (SELECT app_private.is_active_admin())
  )
  WITH CHECK (
    (user_id = (SELECT auth.uid()) AND is_active = true AND (SELECT app_private.is_active_user()))
    OR (SELECT app_private.is_active_admin())
  );

-- 7.7 task_links: Active Members see links of assigned tasks; Admin manages all
CREATE POLICY task_links_select_policy ON public.task_links
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_active_admin())
    OR (
      (SELECT app_private.is_active_user())
      AND (SELECT app_private.is_assigned_to_task(task_id))
    )
  );

CREATE POLICY task_links_insert_policy ON public.task_links
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_private.is_active_admin()));

CREATE POLICY task_links_update_policy ON public.task_links
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_active_admin()))
  WITH CHECK ((SELECT app_private.is_active_admin()));

CREATE POLICY task_links_delete_policy ON public.task_links
  FOR DELETE TO authenticated
  USING ((SELECT app_private.is_active_admin()));

-- 7.8 task_attachments: Active Members see attachment metadata of assigned tasks; Admin manages all
CREATE POLICY task_attachments_select_policy ON public.task_attachments
  FOR SELECT TO authenticated
  USING (
    (SELECT app_private.is_active_admin())
    OR (
      (SELECT app_private.is_active_user())
      AND (SELECT app_private.is_assigned_to_task(task_id))
    )
  );

CREATE POLICY task_attachments_insert_policy ON public.task_attachments
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_private.is_active_admin()));

CREATE POLICY task_attachments_update_policy ON public.task_attachments
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_active_admin()))
  WITH CHECK ((SELECT app_private.is_active_admin()));

CREATE POLICY task_attachments_delete_policy ON public.task_attachments
  FOR DELETE TO authenticated
  USING ((SELECT app_private.is_active_admin()));

-- 7.9 push_subscriptions: Strictly owner-only
CREATE POLICY push_subscriptions_select_policy ON public.push_subscriptions
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) AND (SELECT app_private.is_active_user()));

CREATE POLICY push_subscriptions_insert_policy ON public.push_subscriptions
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND (SELECT app_private.is_active_user()));

CREATE POLICY push_subscriptions_update_policy ON public.push_subscriptions
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()) AND (SELECT app_private.is_active_user()))
  WITH CHECK (user_id = (SELECT auth.uid()) AND (SELECT app_private.is_active_user()));

CREATE POLICY push_subscriptions_delete_policy ON public.push_subscriptions
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()) AND (SELECT app_private.is_active_user()));

-- 7.10 notifications: Active user sees/marks-read own notifications; Admin can insert/manage
CREATE POLICY notifications_select_policy ON public.notifications
  FOR SELECT TO authenticated
  USING (
    (user_id = (SELECT auth.uid()) AND (SELECT app_private.is_active_user()))
    OR (SELECT app_private.is_active_admin())
  );

CREATE POLICY notifications_insert_policy ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_private.is_active_admin()));

CREATE POLICY notifications_update_policy ON public.notifications
  FOR UPDATE TO authenticated
  USING (
    (user_id = (SELECT auth.uid()) AND (SELECT app_private.is_active_user()))
    OR (SELECT app_private.is_active_admin())
  )
  WITH CHECK (
    (user_id = (SELECT auth.uid()) AND (SELECT app_private.is_active_user()))
    OR (SELECT app_private.is_active_admin())
  );

CREATE POLICY notifications_delete_policy ON public.notifications
  FOR DELETE TO authenticated
  USING (
    (user_id = (SELECT auth.uid()) AND (SELECT app_private.is_active_user()))
    OR (SELECT app_private.is_active_admin())
  );

-- 7.11 notification_logs: Admin only (Cron runs via service_role)
CREATE POLICY notification_logs_select_policy ON public.notification_logs
  FOR SELECT TO authenticated
  USING ((SELECT app_private.is_active_admin()));

CREATE POLICY notification_logs_insert_policy ON public.notification_logs
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_private.is_active_admin()));

CREATE POLICY notification_logs_update_policy ON public.notification_logs
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_active_admin()))
  WITH CHECK ((SELECT app_private.is_active_admin()));

-- 7.12 audit_logs: Active users may write own non-forged actor log; Admin reads all
CREATE POLICY audit_logs_select_policy ON public.audit_logs
  FOR SELECT TO authenticated
  USING ((SELECT app_private.is_active_admin()));

CREATE POLICY audit_logs_insert_policy ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (
    actor_id = (SELECT auth.uid())
    AND (SELECT app_private.is_active_user())
  );

-- 7.13 system_settings: Active users read; Admin updates
CREATE POLICY system_settings_select_policy ON public.system_settings
  FOR SELECT TO authenticated
  USING ((SELECT app_private.is_active_user()));

CREATE POLICY system_settings_insert_policy ON public.system_settings
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT app_private.is_active_admin()));

CREATE POLICY system_settings_update_policy ON public.system_settings
  FOR UPDATE TO authenticated
  USING ((SELECT app_private.is_active_admin()))
  WITH CHECK ((SELECT app_private.is_active_admin()));

-- ==============================================================================
-- 8. STORAGE BUCKETS & STORAGE RLS POLICIES
-- ==============================================================================

-- Private bucket for task attachments (max 500KB, safe image MIME types only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'task-attachments',
  'task-attachments',
  false,
  512000,
  ARRAY['image/webp', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = 512000,
    allowed_mime_types = ARRAY['image/webp', 'image/jpeg', 'image/png'];

-- Public-read (authenticated-upload) bucket for user avatars (max 500KB)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  true,
  512000,
  ARRAY['image/webp', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE
SET public = true,
    file_size_limit = 512000,
    allowed_mime_types = ARRAY['image/webp', 'image/jpeg', 'image/png'];

DROP POLICY IF EXISTS storage_objects_select_policy ON storage.objects;
CREATE POLICY storage_objects_select_policy ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'avatars'
    OR (
      bucket_id = 'task-attachments'
      AND (
        (SELECT app_private.is_active_admin())
        OR (
          (SELECT app_private.is_active_user())
          AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
          AND (SELECT app_private.is_assigned_to_task(((storage.foldername(name))[1])::uuid))
        )
      )
    )
  );

DROP POLICY IF EXISTS storage_objects_insert_policy ON storage.objects;
CREATE POLICY storage_objects_insert_policy ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    (
      bucket_id = 'avatars'
      AND (SELECT app_private.is_active_user())
      AND (storage.foldername(name))[1] = ((SELECT auth.uid()))::text
    )
    OR (
      bucket_id = 'task-attachments'
      AND (SELECT app_private.is_active_admin())
    )
  );

DROP POLICY IF EXISTS storage_objects_update_policy ON storage.objects;
CREATE POLICY storage_objects_update_policy ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    (
      bucket_id = 'avatars'
      AND (SELECT app_private.is_active_user())
      AND (storage.foldername(name))[1] = ((SELECT auth.uid()))::text
    )
    OR (
      bucket_id = 'task-attachments'
      AND (SELECT app_private.is_active_admin())
    )
  )
  WITH CHECK (
    (
      bucket_id = 'avatars'
      AND (SELECT app_private.is_active_user())
      AND (storage.foldername(name))[1] = ((SELECT auth.uid()))::text
    )
    OR (
      bucket_id = 'task-attachments'
      AND (SELECT app_private.is_active_admin())
    )
  );

DROP POLICY IF EXISTS storage_objects_delete_policy ON storage.objects;
CREATE POLICY storage_objects_delete_policy ON storage.objects
  FOR DELETE TO authenticated
  USING (
    (
      bucket_id = 'avatars'
      AND (SELECT app_private.is_active_user())
      AND (storage.foldername(name))[1] = ((SELECT auth.uid()))::text
    )
    OR (
      bucket_id = 'task-attachments'
      AND (SELECT app_private.is_active_admin())
    )
  );
