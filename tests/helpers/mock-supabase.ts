import crypto from 'node:crypto';
import type {
  AccountStatus,
  AppNotification,
  AuditLog,
  Group,
  GroupMember,
  InviteCode,
  NotificationLog,
  NotificationType,
  Profile,
  PushSubscriptionRow,
  ReminderThresholdType,
  Task,
  TaskAssignment,
  TaskAttachment,
  TaskLink,
  UserRole,
} from '@/types/database';

export interface MockAuthAccount {
  id: string;
  email: string;
  password: string;
}

export class StatefulSupabaseMock {
  public currentUserId: string | null = null;
  public authAccounts = new Map<string, MockAuthAccount>();
  public profiles = new Map<string, Profile>();
  public groups = new Map<string, Group>();
  public groupMembers: GroupMember[] = [];
  public inviteCodes = new Map<string, InviteCode>();
  public tasks = new Map<string, Task>();
  public taskAssignments: TaskAssignment[] = [];
  public taskLinks: TaskLink[] = [];
  public taskAttachments: TaskAttachment[] = [];
  public pushSubscriptions: PushSubscriptionRow[] = [];
  public notifications: AppNotification[] = [];
  public notificationLogs: NotificationLog[] = [];
  public auditLogs: AuditLog[] = [];
  public storageFiles = new Map<string, Uint8Array>();

  public seedUser(params: {
    id?: string;
    email: string;
    password?: string;
    displayName: string;
    username: string;
    role?: UserRole;
    status?: AccountStatus;
  }): Profile {
    const id = params.id ?? crypto.randomUUID();
    const now = new Date().toISOString();
    const email = params.email.toLowerCase();
    const username = params.username.toLowerCase();

    this.authAccounts.set(email, {
      id,
      email,
      password: params.password ?? 'Password123!',
    });

    const profile: Profile = {
      id,
      email,
      display_name: params.displayName,
      avatar_url: null,
      username,
      personal_tag: `@${username}`,
      role: params.role ?? 'member',
      account_status: params.status ?? 'active',
      created_at: now,
      updated_at: now,
    };
    this.profiles.set(id, profile);
    return profile;
  }

  public seedGroup(params: {
    id?: string;
    name: string;
    groupTag: string;
    memberIds?: string[];
    createdBy?: string | null;
  }): Group {
    const id = params.id ?? crypto.randomUUID();
    const now = new Date().toISOString();
    const group: Group = {
      id,
      name: params.name,
      group_tag: params.groupTag,
      description: null,
      created_by: params.createdBy ?? null,
      created_at: now,
      updated_at: now,
    };
    this.groups.set(id, group);

    for (const uid of params.memberIds ?? []) {
      this.groupMembers.push({
        id: crypto.randomUUID(),
        group_id: id,
        user_id: uid,
        added_by: params.createdBy ?? null,
        created_at: now,
      });
    }
    return group;
  }

  public seedInvite(params: {
    code: string;
    maxUses?: number | null;
    usedCount?: number;
    autoApprove?: boolean;
    expiresAt?: string | null;
    revokedAt?: string | null;
  }): InviteCode {
    const id = crypto.randomUUID();
    const inv: InviteCode = {
      id,
      code: params.code.toUpperCase(),
      description: 'Test invite',
      max_uses: params.maxUses === undefined ? 10 : params.maxUses,
      used_count: params.usedCount ?? 0,
      auto_approve: params.autoApprove ?? false,
      expires_at: params.expiresAt ?? null,
      revoked_at: params.revokedAt ?? null,
      created_by: null,
      created_at: new Date().toISOString(),
    };
    this.inviteCodes.set(inv.code, inv);
    return inv;
  }

  public setSessionUser(userId: string | null): void {
    this.currentUserId = userId;
  }

  private getActorProfile(): Profile | null {
    if (!this.currentUserId) return null;
    return this.profiles.get(this.currentUserId) ?? null;
  }

  private isActiveAdmin(): boolean {
    const p = this.getActorProfile();
    return Boolean(p && p.role === 'admin' && p.account_status === 'active');
  }

  private isActiveUser(): boolean {
    const p = this.getActorProfile();
    return Boolean(p && p.account_status === 'active');
  }

  private isAssignedToTask(taskId: string): boolean {
    if (!this.currentUserId) return false;
    const t = this.tasks.get(taskId);
    if (!t || (t.status !== 'published' && t.status !== 'archived')) return false;
    return this.taskAssignments.some(
      (ta) =>
        ta.task_id === taskId &&
        ta.user_id === this.currentUserId &&
        ta.is_active
    );
  }

  private recalculateTaskCounters(taskId: string): void {
    const t = this.tasks.get(taskId);
    if (!t) return;
    const active = this.taskAssignments.filter(
      (ta) => ta.task_id === taskId && ta.is_active
    );
    t.assigned_count = active.length;
    t.completed_count = active.filter((ta) => ta.is_completed).length;
  }

  public createClientInstance(isServiceRole: boolean = false) {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const db = this;

    return {
      auth: {
        getUser: async () => {
          if (!db.currentUserId) {
            return { data: { user: null }, error: { message: 'Not authenticated' } };
          }
          const profile = db.profiles.get(db.currentUserId);
          return {
            data: {
              user: {
                id: db.currentUserId,
                email: profile?.email ?? 'unknown@community.vn',
              },
            },
            error: null,
          };
        },
        signInWithPassword: async ({
          email,
          password,
        }: {
          email: string;
          password: string;
        }) => {
          const acc = db.authAccounts.get(email.trim().toLowerCase());
          if (!acc || acc.password !== password) {
            return {
              data: { user: null, session: null },
              error: { message: 'Invalid login credentials' },
            };
          }
          db.currentUserId = acc.id;
          return {
            data: {
              user: { id: acc.id, email: acc.email },
              session: { access_token: 'mock-jwt' },
            },
            error: null,
          };
        },
        signOut: async () => {
          db.currentUserId = null;
          return { error: null };
        },
        signUp: async ({
          email,
          password,
          options,
        }: {
          email: string;
          password: string;
          options?: { data?: Record<string, string | undefined> };
        }) => {
          const normEmail = email.trim().toLowerCase();
          if (db.authAccounts.has(normEmail)) {
            return {
              data: { user: null, session: null },
              error: { message: 'User already registered' },
            };
          }
          const meta = options?.data ?? {};
          const inviteCode = (meta.invite_code ?? '').trim().toUpperCase();
          if (!inviteCode && !meta.bootstrap_secret) {
            return {
              data: { user: null, session: null },
              error: { message: 'INVITE_REQUIRED' },
            };
          }
          let status: AccountStatus = 'pending';
          let role: UserRole = 'member';

          if (inviteCode) {
            const inv = db.inviteCodes.get(inviteCode);
            if (!inv) {
              return { data: { user: null, session: null }, error: { message: 'INVITE_INVALID' } };
            }
            if (inv.revoked_at) {
              return { data: { user: null, session: null }, error: { message: 'INVITE_REVOKED' } };
            }
            if (inv.expires_at && new Date(inv.expires_at).getTime() <= Date.now()) {
              return { data: { user: null, session: null }, error: { message: 'INVITE_EXPIRED' } };
            }
            if (inv.max_uses !== null && inv.used_count >= inv.max_uses) {
              return { data: { user: null, session: null }, error: { message: 'INVITE_EXHAUSTED' } };
            }
            inv.used_count += 1;
            status = inv.auto_approve ? 'active' : 'pending';
          } else {
            const hasAdmin = Array.from(db.profiles.values()).some((p) => p.role === 'admin');
            if (hasAdmin) {
              return {
                data: { user: null, session: null },
                error: { message: 'BOOTSTRAP_ALREADY_COMPLETED' },
              };
            }
            role = 'admin';
            status = 'active';
          }

          const created = db.seedUser({
            email: normEmail,
            password,
            displayName: meta.display_name ?? 'Thành viên mới',
            username: meta.username ?? normEmail.split('@')[0],
            role,
            status,
          });
          db.currentUserId = created.id;
          return {
            data: {
              user: { id: created.id, email: created.email },
              session: { access_token: 'mock-session' },
            },
            error: null,
          };
        },
        resetPasswordForEmail: async () => ({ data: {}, error: null }),
        updateUser: async ({ password }: { password: string }) => {
          if (!db.currentUserId) {
            return { data: { user: null }, error: { message: 'Not authenticated' } };
          }
          const profile = db.profiles.get(db.currentUserId);
          if (profile) {
            const acc = db.authAccounts.get(profile.email);
            if (acc) acc.password = password;
          }
          return { data: { user: { id: db.currentUserId } }, error: null };
        },
      },

      storage: {
        from: (bucket: string) => ({
          upload: async (storagePath: string, bytes: Uint8Array) => {
            if (!isServiceRole) {
              if (bucket === 'task-attachments' && !db.isActiveAdmin()) {
                return { data: null, error: { message: 'RLS_STORAGE_FORBIDDEN' } };
              }
              if (bucket === 'avatars' && !db.isActiveUser()) {
                return { data: null, error: { message: 'RLS_STORAGE_FORBIDDEN' } };
              }
            }
            db.storageFiles.set(`${bucket}:${storagePath}`, bytes);
            return { data: { path: storagePath }, error: null };
          },
          createSignedUrl: async (storagePath: string) => ({
            data: { signedUrl: `https://signed.example.test/${bucket}/${storagePath}` },
            error: null,
          }),
          createSignedUrls: async (paths: string[]) => ({
            data: paths.map((p) => ({
              path: p,
              signedUrl: `https://signed.example.test/${bucket}/${p}`,
            })),
            error: null,
          }),
          getPublicUrl: (storagePath: string) => ({
            data: { publicUrl: `https://public.example.test/${bucket}/${storagePath}` },
          }),
        }),
      },

      rpc: async (fnName: string, args: Record<string, unknown> = {}) => {
        if (fnName === 'check_username_available') {
          const uname = String(args.p_username ?? '').trim().toLowerCase();
          const validFormat = /^[a-z0-9_]{3,30}$/.test(uname) && uname !== 'all';
          const taken = Array.from(db.profiles.values()).some(
            (p) => p.username === uname && p.id !== db.currentUserId
          );
          return { data: validFormat && !taken, error: null };
        }

        if (fnName === 'preview_invite_code') {
          const code = String(args.p_code ?? '').trim().toUpperCase();
          const inv = db.inviteCodes.get(code);
          if (!inv) {
            return { data: { valid: false, reason: 'Mã mời không tồn tại.' }, error: null };
          }
          if (inv.revoked_at) {
            return { data: { valid: false, reason: 'Mã mời đã bị thu hồi.' }, error: null };
          }
          if (inv.expires_at && new Date(inv.expires_at).getTime() <= Date.now()) {
            return { data: { valid: false, reason: 'Mã mời đã hết hạn.' }, error: null };
          }
          if (inv.max_uses !== null && inv.used_count >= inv.max_uses) {
            return {
              data: { valid: false, reason: 'Mã mời đã hết số lượt sử dụng.' },
              error: null,
            };
          }
          return { data: { valid: true, auto_approve: inv.auto_approve }, error: null };
        }

        if (fnName === 'sync_task_assignments') {
          if (!isServiceRole && !db.isActiveAdmin()) {
            return {
              data: null,
              error: { message: 'FORBIDDEN: Chỉ Admin đang hoạt động mới có quyền phân phối nhiệm vụ.' },
            };
          }
          const taskId = String(args.p_task_id);
          const pruneUnselected = Boolean(args.p_prune_unselected);
          const notifyType = (args.p_notify_type as NotificationType) ?? 'task_assigned';
          const task = db.tasks.get(taskId);
          if (!task) {
            return { data: null, error: { message: 'NOT_FOUND' } };
          }

          const tags: string[] = [];
          if (task.assign_all) tags.push('@all');
          for (const gid of task.selected_group_ids) {
            const g = db.groups.get(gid);
            if (g) tags.push(g.group_tag);
          }
          for (const uid of task.selected_user_ids) {
            const p = db.profiles.get(uid);
            if (p?.personal_tag) tags.push(p.personal_tag);
          }
          task.display_tags = tags;

          if (task.status === 'draft') {
            return {
              data: {
                newly_assigned_user_ids: [],
                total_assigned: 0,
                display_tags: tags,
              },
              error: null,
            };
          }

          const targetSet = new Set<string>();
          if (task.assign_all) {
            for (const p of db.profiles.values()) {
              if (p.account_status === 'active') targetSet.add(p.id);
            }
          } else {
            for (const uid of task.selected_user_ids) {
              const p = db.profiles.get(uid);
              if (p && p.account_status === 'active') targetSet.add(p.id);
            }
            for (const gm of db.groupMembers) {
              if (task.selected_group_ids.includes(gm.group_id)) {
                const p = db.profiles.get(gm.user_id);
                if (p && p.account_status === 'active') targetSet.add(p.id);
              }
            }
          }

          if (pruneUnselected) {
            for (const ta of db.taskAssignments) {
              if (
                ta.task_id === taskId &&
                !ta.is_completed &&
                ta.is_active &&
                !targetSet.has(ta.user_id)
              ) {
                ta.is_active = false;
              }
            }
          }

          const newlyAssigned: string[] = [];
          const nowIso = new Date().toISOString();

          for (const uid of targetSet) {
            const existing = db.taskAssignments.find(
              (ta) => ta.task_id === taskId && ta.user_id === uid
            );
            if (!existing) {
              db.taskAssignments.push({
                id: crypto.randomUUID(),
                task_id: taskId,
                user_id: uid,
                is_active: true,
                is_completed: false,
                completed_at: null,
                completed_by: null,
                assigned_at: nowIso,
                updated_at: nowIso,
              });
              newlyAssigned.push(uid);
            } else if (!existing.is_active) {
              existing.is_active = true;
              existing.updated_at = nowIso;
              newlyAssigned.push(uid);
            }
          }

          task.published_at = task.published_at ?? nowIso;
          db.recalculateTaskCounters(taskId);

          if (newlyAssigned.length > 0 && task.status === 'published') {
            for (const uid of newlyAssigned) {
              db.notifications.push({
                id: crypto.randomUUID(),
                user_id: uid,
                task_id: taskId,
                type: notifyType,
                title:
                  notifyType === 'task_updated'
                    ? 'Nhiệm vụ được cập nhật'
                    : 'Nhiệm vụ mới được giao',
                body: `Bạn được giao nhiệm vụ: "${task.title}"`,
                is_read: false,
                read_at: null,
                created_at: nowIso,
              });

              const dupLog = db.notificationLogs.some(
                (l) =>
                  l.user_id === uid &&
                  l.task_id === taskId &&
                  l.type === 'task_assigned' &&
                  l.reminder_threshold === 'none'
              );
              if (!dupLog) {
                db.notificationLogs.push({
                  id: crypto.randomUUID(),
                  user_id: uid,
                  task_id: taskId,
                  type: 'task_assigned',
                  reminder_threshold: 'none',
                  status: 'sent',
                  error_message: null,
                  created_at: nowIso,
                  sent_at: nowIso,
                });
              }
            }
          }

          return {
            data: {
              newly_assigned_user_ids: newlyAssigned,
              total_assigned: task.assigned_count,
              display_tags: tags,
            },
            error: null,
          };
        }

        if (fnName === 'toggle_task_completion') {
          if (!db.currentUserId || !db.isActiveUser()) {
            return { data: null, error: { message: 'ACCOUNT_INACTIVE' } };
          }
          const isAdmin = db.isActiveAdmin();
          const taskId = String(args.p_task_id);
          const isCompleted = Boolean(args.p_is_completed);
          const targetUid = args.p_target_user_id
            ? String(args.p_target_user_id)
            : db.currentUserId;

          if (targetUid !== db.currentUserId && !isAdmin) {
            return { data: null, error: { message: 'FORBIDDEN' } };
          }

          const task = db.tasks.get(taskId);
          if (!task) {
            return { data: null, error: { message: 'NOT_FOUND' } };
          }

          const assignment = db.taskAssignments.find(
            (ta) => ta.task_id === taskId && ta.user_id === targetUid && ta.is_active
          );
          if (!assignment) {
            return { data: null, error: { message: 'NOT_ASSIGNED' } };
          }

          if (!isAdmin) {
            if (task.status !== 'published' || task.is_archived) {
              return { data: null, error: { message: 'TASK_NOT_ACTIVE' } };
            }
            if (new Date(task.deadline).getTime() <= Date.now()) {
              return { data: null, error: { message: 'DEADLINE_PASSED' } };
            }
          }

          const nowIso = new Date().toISOString();
          assignment.is_completed = isCompleted;
          assignment.completed_at = isCompleted ? nowIso : null;
          assignment.completed_by = db.currentUserId;
          assignment.updated_at = nowIso;

          db.recalculateTaskCounters(taskId);

          return {
            data: {
              task_id: taskId,
              user_id: targetUid,
              is_completed: assignment.is_completed,
              completed_at: assignment.completed_at,
              completed_count: task.completed_count,
              assigned_count: task.assigned_count,
            },
            error: null,
          };
        }

        if (fnName === 'get_push_targets_for_users') {
          if (!isServiceRole && !db.isActiveAdmin()) {
            return { data: null, error: { message: 'FORBIDDEN' } };
          }
          const userIds = (args.p_user_ids as string[]) ?? [];
          const rows = db.pushSubscriptions
            .filter((ps) => {
              const p = db.profiles.get(ps.user_id);
              return (
                userIds.includes(ps.user_id) &&
                ps.is_active &&
                p?.account_status === 'active'
              );
            })
            .map((ps) => ({
              id: ps.id,
              user_id: ps.user_id,
              endpoint: ps.endpoint,
              p256dh: ps.p256dh,
              auth_key: ps.auth_key,
            }));
          return { data: rows, error: null };
        }

        if (fnName === 'deactivate_push_subscription') {
          if (!isServiceRole && !db.isActiveAdmin()) {
            return { data: null, error: { message: 'FORBIDDEN' } };
          }
          const subId = String(args.p_subscription_id);
          const sub = db.pushSubscriptions.find((s) => s.id === subId);
          if (sub) sub.is_active = false;
          return { data: null, error: null };
        }

        if (fnName === 'claim_due_deadline_reminders') {
          if (!isServiceRole && !db.isActiveAdmin()) {
            return { data: null, error: { message: 'FORBIDDEN' } };
          }
          const nowMs = Date.now();
          const h3m30 = (3 * 60 + 30) * 60_000;
          const h24m30 = (24 * 60 + 30) * 60_000;
          const nowIso = new Date(nowMs).toISOString();

          const claimedItems: {
            log_id: string;
            user_id: string;
            task_id: string;
            reminder_threshold: ReminderThresholdType;
            task_title: string;
            deadline: string;
            subscriptions: {
              id: string;
              endpoint: string;
              p256dh: string;
              auth_key: string;
            }[];
          }[] = [];

          for (const ta of db.taskAssignments) {
            if (!ta.is_active || ta.is_completed) continue;
            const p = db.profiles.get(ta.user_id);
            const t = db.tasks.get(ta.task_id);
            if (!p || p.account_status !== 'active') continue;
            if (!t || t.status !== 'published' || t.is_archived) continue;

            const dlMs = new Date(t.deadline).getTime();
            const diff = dlMs - nowMs;
            if (diff <= 0 || diff > h24m30) continue;

            const threshold: ReminderThresholdType = diff <= h3m30 ? '3h' : '24h';

            // Enforce uq_notification_logs_idempotency (user_id, task_id, type, reminder_threshold)
            const alreadyLogged = db.notificationLogs.some(
              (l) =>
                l.user_id === ta.user_id &&
                l.task_id === t.id &&
                l.type === 'deadline_reminder' &&
                l.reminder_threshold === threshold
            );
            if (alreadyLogged) continue;

            const logId = crypto.randomUUID();
            db.notificationLogs.push({
              id: logId,
              user_id: ta.user_id,
              task_id: t.id,
              type: 'deadline_reminder',
              reminder_threshold: threshold,
              status: 'pending',
              error_message: null,
              created_at: nowIso,
              sent_at: null,
            });

            db.notifications.push({
              id: crypto.randomUUID(),
              user_id: ta.user_id,
              task_id: t.id,
              type: 'deadline_reminder',
              title:
                threshold === '3h'
                  ? 'Sắp hết hạn nhiệm vụ (< 3 giờ)'
                  : 'Nhắc hạn nhiệm vụ (< 24 giờ)',
              body: `Nhiệm vụ "${t.title}" sắp hết hạn.`,
              is_read: false,
              read_at: null,
              created_at: nowIso,
            });

            const subs = db.pushSubscriptions
              .filter((ps) => ps.user_id === ta.user_id && ps.is_active)
              .map((ps) => ({
                id: ps.id,
                endpoint: ps.endpoint,
                p256dh: ps.p256dh,
                auth_key: ps.auth_key,
              }));

            claimedItems.push({
              log_id: logId,
              user_id: ta.user_id,
              task_id: t.id,
              reminder_threshold: threshold,
              task_title: t.title,
              deadline: t.deadline,
              subscriptions: subs,
            });
          }

          return {
            data: {
              claimed_count: claimedItems.length,
              items: claimedItems,
            },
            error: null,
          };
        }

        if (fnName === 'archive_overdue_tasks') {
          if (!isServiceRole && !db.isActiveAdmin()) {
            return { data: null, error: { message: 'FORBIDDEN' } };
          }
          const days = Math.max(1, Number(args.p_days ?? 30));
          const cutoffMs = Date.now() - days * 86_400_000;
          let count = 0;
          for (const t of db.tasks.values()) {
            if (
              t.status === 'published' &&
              !t.is_archived &&
              new Date(t.deadline).getTime() < cutoffMs
            ) {
              t.status = 'archived';
              t.is_archived = true;
              t.archived_at = new Date().toISOString();
              t.is_pinned = false;
              count += 1;
            }
          }
          return { data: count, error: null };
        }

        return { data: null, error: { message: `Unknown RPC: ${fnName}` } };
      },

      from: (table: string) => db.createQueryBuilder(table, isServiceRole),
    };
  }

  private getVisibleRows(table: string, isServiceRole: boolean): Record<string, unknown>[] {
    const isAdmin = isServiceRole || this.isActiveAdmin();
    const isActive = isServiceRole || this.isActiveUser();

    switch (table) {
      case 'profiles':
        return Array.from(this.profiles.values()).filter(
          (p) => isAdmin || p.id === this.currentUserId
        ) as unknown as Record<string, unknown>[];

      case 'groups':
        return (isActive ? Array.from(this.groups.values()) : []) as unknown as Record<
          string,
          unknown
        >[];

      case 'group_members':
        return this.groupMembers.filter(
          (gm) => isAdmin || (isActive && gm.user_id === this.currentUserId)
        ) as unknown as Record<string, unknown>[];

      case 'invite_codes':
        return (isAdmin ? Array.from(this.inviteCodes.values()) : []) as unknown as Record<
          string,
          unknown
        >[];

      case 'tasks':
        return Array.from(this.tasks.values()).filter(
          (t) =>
            isAdmin ||
            (isActive &&
              (t.status === 'published' || t.status === 'archived') &&
              this.isAssignedToTask(t.id))
        ) as unknown as Record<string, unknown>[];

      case 'task_assignments':
        return this.taskAssignments
          .filter(
            (ta) =>
              isAdmin ||
              (isActive && ta.user_id === this.currentUserId && ta.is_active)
          )
          .map((ta) => ({
            ...ta,
            profiles: this.profiles.get(ta.user_id) ?? null,
          })) as unknown as Record<string, unknown>[];

      case 'task_links':
        return this.taskLinks.filter(
          (l) => isAdmin || (isActive && this.isAssignedToTask(l.task_id))
        ) as unknown as Record<string, unknown>[];

      case 'task_attachments':
        return this.taskAttachments.filter(
          (a) => isAdmin || (isActive && this.isAssignedToTask(a.task_id))
        ) as unknown as Record<string, unknown>[];

      case 'push_subscriptions':
        return this.pushSubscriptions.filter(
          (ps) => isServiceRole || (isActive && ps.user_id === this.currentUserId)
        ) as unknown as Record<string, unknown>[];

      case 'notifications':
        return this.notifications.filter(
          (n) => isAdmin || (isActive && n.user_id === this.currentUserId)
        ) as unknown as Record<string, unknown>[];

      case 'notification_logs':
        return (isAdmin ? this.notificationLogs : []) as unknown as Record<
          string,
          unknown
        >[];

      case 'audit_logs':
        return (isAdmin ? this.auditLogs : []) as unknown as Record<string, unknown>[];

      default:
        return [];
    }
  }

  private createQueryBuilder(table: string, isServiceRole: boolean) {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const db = this;
    const isAdmin = isServiceRole || this.isActiveAdmin();
    const isActive = isServiceRole || this.isActiveUser();

    type FilterFn = (row: Record<string, unknown>) => boolean;
    const filters: FilterFn[] = [];
    let pendingOp: 'select' | 'insert' | 'update' | 'delete' | 'upsert' = 'select';
    let mutationPayload: unknown = null;
    let expectSingle = false;
    let expectMaybeSingle = false;

    const execute = async (): Promise<{
      data: unknown;
      error: { message: string; code?: string } | null;
      count?: number;
    }> => {
      const matchesFilters = (row: Record<string, unknown>) =>
        filters.every((fn) => fn(row));

      if (pendingOp === 'select') {
        const rows = db.getVisibleRows(table, isServiceRole).filter(matchesFilters);
        if (expectSingle) {
          if (rows.length === 0) {
            return { data: null, error: { message: 'JSON object requested, multiple (or no) rows returned', code: 'PGRST116' } };
          }
          return { data: rows[0], error: null };
        }
        if (expectMaybeSingle) {
          return { data: rows[0] ?? null, error: null };
        }
        return { data: rows, error: null, count: rows.length };
      }

      if (pendingOp === 'insert') {
        const items = Array.isArray(mutationPayload)
          ? (mutationPayload as Record<string, unknown>[])
          : [mutationPayload as Record<string, unknown>];
        const nowIso = new Date().toISOString();
        const insertedRows: Record<string, unknown>[] = [];

        if (table === 'tasks') {
          if (!isAdmin) return { data: null, error: { message: 'RLS_FORBIDDEN' } };
          for (const item of items) {
            const id = (item.id as string | undefined) ?? crypto.randomUUID();
            const row: Task = {
              id,
              title: String(item.title),
              description_html: String(item.description_html ?? ''),
              description_text: String(item.description_text ?? ''),
              created_by: (item.created_by as string | null) ?? null,
              author_name: String(item.author_name ?? 'Admin'),
              author_avatar_url: (item.author_avatar_url as string | null) ?? null,
              deadline: String(item.deadline),
              priority: (item.priority as Task['priority']) ?? 'medium',
              status: (item.status as Task['status']) ?? 'draft',
              is_pinned: Boolean(item.is_pinned),
              is_archived: Boolean(item.is_archived),
              archived_at: null,
              published_at: null,
              assign_all: Boolean(item.assign_all),
              selected_group_ids: (item.selected_group_ids as string[]) ?? [],
              selected_user_ids: (item.selected_user_ids as string[]) ?? [],
              display_tags: (item.display_tags as string[]) ?? [],
              assigned_count: 0,
              completed_count: 0,
              created_at: nowIso,
              updated_at: nowIso,
            };
            db.tasks.set(id, row);
            insertedRows.push(row as unknown as Record<string, unknown>);
          }
        } else if (table === 'task_links') {
          if (!isAdmin) return { data: null, error: { message: 'RLS_FORBIDDEN' } };
          for (const item of items) {
            const row: TaskLink = {
              id: crypto.randomUUID(),
              task_id: String(item.task_id),
              title: String(item.title),
              url: String(item.url),
              sort_order: Number(item.sort_order ?? 0),
              created_at: nowIso,
            };
            db.taskLinks.push(row);
            insertedRows.push(row as unknown as Record<string, unknown>);
          }
        } else if (table === 'task_attachments') {
          if (!isAdmin) return { data: null, error: { message: 'RLS_FORBIDDEN' } };
          for (const item of items) {
            const row: TaskAttachment = {
              id: crypto.randomUUID(),
              task_id: String(item.task_id),
              storage_path: String(item.storage_path),
              file_name: String(item.file_name),
              mime_type: String(item.mime_type),
              size_bytes: Number(item.size_bytes),
              width: (item.width as number | null) ?? null,
              height: (item.height as number | null) ?? null,
              uploaded_by: (item.uploaded_by as string | null) ?? null,
              created_at: nowIso,
            };
            db.taskAttachments.push(row);
            insertedRows.push(row as unknown as Record<string, unknown>);
          }
        } else if (table === 'groups') {
          if (!isAdmin) return { data: null, error: { message: 'RLS_FORBIDDEN' } };
          for (const item of items) {
            const dup = Array.from(db.groups.values()).some(
              (g) => g.group_tag === item.group_tag
            );
            if (dup) {
              return { data: null, error: { message: 'duplicate key', code: '23505' } };
            }
            const g = db.seedGroup({
              name: String(item.name),
              groupTag: String(item.group_tag),
              createdBy: (item.created_by as string | null) ?? null,
            });
            insertedRows.push(g as unknown as Record<string, unknown>);
          }
        } else if (table === 'group_members') {
          if (!isAdmin) return { data: null, error: { message: 'RLS_FORBIDDEN' } };
          for (const item of items) {
            const dup = db.groupMembers.some(
              (gm) => gm.group_id === item.group_id && gm.user_id === item.user_id
            );
            if (dup) {
              return { data: null, error: { message: 'duplicate key', code: '23505' } };
            }
            const row: GroupMember = {
              id: crypto.randomUUID(),
              group_id: String(item.group_id),
              user_id: String(item.user_id),
              added_by: (item.added_by as string | null) ?? null,
              created_at: nowIso,
            };
            db.groupMembers.push(row);
            insertedRows.push(row as unknown as Record<string, unknown>);
          }
        } else if (table === 'invite_codes') {
          if (!isAdmin) return { data: null, error: { message: 'RLS_FORBIDDEN' } };
          for (const item of items) {
            const code = String(item.code).toUpperCase();
            if (db.inviteCodes.has(code)) {
              return { data: null, error: { message: 'duplicate key', code: '23505' } };
            }
            const inv = db.seedInvite({
              code,
              maxUses: (item.max_uses as number | null) ?? null,
              autoApprove: Boolean(item.auto_approve),
              expiresAt: (item.expires_at as string | null) ?? null,
            });
            insertedRows.push(inv as unknown as Record<string, unknown>);
          }
        } else if (table === 'notifications') {
          if (!isAdmin) return { data: null, error: { message: 'RLS_FORBIDDEN' } };
          for (const item of items) {
            const row: AppNotification = {
              id: crypto.randomUUID(),
              user_id: String(item.user_id),
              task_id: (item.task_id as string | null) ?? null,
              type: item.type as NotificationType,
              title: String(item.title),
              body: String(item.body),
              is_read: false,
              read_at: null,
              created_at: nowIso,
            };
            db.notifications.push(row);
            insertedRows.push(row as unknown as Record<string, unknown>);
          }
        } else if (table === 'audit_logs') {
          for (const item of items) {
            if (!isServiceRole && (!isActive || item.actor_id !== db.currentUserId)) {
              return { data: null, error: { message: 'RLS_FORBIDDEN' } };
            }
            const row: AuditLog = {
              id: crypto.randomUUID(),
              actor_id: (item.actor_id as string | null) ?? null,
              action: String(item.action),
              entity_type: String(item.entity_type),
              entity_id: (item.entity_id as string | null) ?? null,
              metadata: (item.metadata as AuditLog['metadata']) ?? {},
              created_at: nowIso,
            };
            db.auditLogs.push(row);
            insertedRows.push(row as unknown as Record<string, unknown>);
          }
        }

        if (expectSingle) {
          return { data: insertedRows[0] ?? null, error: null };
        }
        return { data: insertedRows, error: null };
      }

      if (pendingOp === 'upsert') {
        const payload = mutationPayload as Record<string, unknown>;
        const nowIso = new Date().toISOString();

        if (table === 'push_subscriptions') {
          if (!isServiceRole && (!isActive || payload.user_id !== db.currentUserId)) {
            return { data: null, error: { message: 'RLS_FORBIDDEN' } };
          }
          let sub = db.pushSubscriptions.find(
            (s) =>
              s.user_id === payload.user_id && s.endpoint === payload.endpoint
          );
          if (sub) {
            sub.p256dh = String(payload.p256dh);
            sub.auth_key = String(payload.auth_key);
            sub.device_label = (payload.device_label as string | null) ?? sub.device_label;
            sub.is_active = Boolean(payload.is_active ?? true);
            sub.updated_at = nowIso;
          } else {
            sub = {
              id: crypto.randomUUID(),
              user_id: String(payload.user_id),
              endpoint: String(payload.endpoint),
              p256dh: String(payload.p256dh),
              auth_key: String(payload.auth_key),
              user_agent: (payload.user_agent as string | null) ?? null,
              device_label: (payload.device_label as string | null) ?? null,
              is_active: Boolean(payload.is_active ?? true),
              created_at: nowIso,
              updated_at: nowIso,
            };
            db.pushSubscriptions.push(sub);
          }
          return { data: expectSingle ? sub : [sub], error: null };
        }

        return { data: null, error: null };
      }

      if (pendingOp === 'update') {
        const patch = mutationPayload as Record<string, unknown>;

        if (table === 'profiles') {
          const matching = Array.from(db.profiles.values()).filter((p) =>
            matchesFilters(p as unknown as Record<string, unknown>)
          );
          for (const p of matching) {
            if (!isAdmin && (!isActive || p.id !== db.currentUserId)) {
              return { data: null, error: { message: 'RLS_FORBIDDEN' } };
            }
            if (
              !isAdmin &&
              ((patch.role !== undefined && patch.role !== p.role) ||
                (patch.account_status !== undefined &&
                  patch.account_status !== p.account_status))
            ) {
              return { data: null, error: { message: 'FORBIDDEN_PROFILE_ESCALATION' } };
            }
            const nextRole = (patch.role as UserRole | undefined) ?? p.role;
            const nextStatus =
              (patch.account_status as AccountStatus | undefined) ?? p.account_status;
            if (
              p.role === 'admin' &&
              p.account_status === 'active' &&
              (nextRole !== 'admin' || nextStatus !== 'active')
            ) {
              const otherAdmins = Array.from(db.profiles.values()).filter(
                (other) =>
                  other.id !== p.id &&
                  other.role === 'admin' &&
                  other.account_status === 'active'
              );
              if (otherAdmins.length === 0) {
                return { data: null, error: { message: 'LAST_ADMIN_PROTECTED' } };
              }
            }
            Object.assign(p, patch);
            if (patch.username) {
              p.personal_tag = `@${String(patch.username)}`;
            }
          }
          return { data: matching, error: null };
        }

        if (table === 'tasks') {
          if (!isAdmin) return { data: null, error: { message: 'RLS_FORBIDDEN' } };
          for (const t of db.tasks.values()) {
            if (matchesFilters(t as unknown as Record<string, unknown>)) {
              Object.assign(t, patch);
            }
          }
          return { data: null, error: null };
        }

        if (table === 'invite_codes') {
          if (!isAdmin) return { data: null, error: { message: 'RLS_FORBIDDEN' } };
          for (const inv of db.inviteCodes.values()) {
            if (matchesFilters(inv as unknown as Record<string, unknown>)) {
              Object.assign(inv, patch);
            }
          }
          return { data: null, error: null };
        }

        if (table === 'push_subscriptions') {
          for (const ps of db.pushSubscriptions) {
            if (matchesFilters(ps as unknown as Record<string, unknown>)) {
              if (!isServiceRole && (!isActive || ps.user_id !== db.currentUserId)) {
                return { data: null, error: { message: 'RLS_FORBIDDEN' } };
              }
              Object.assign(ps, patch);
            }
          }
          return { data: null, error: null };
        }

        if (table === 'notification_logs') {
          if (!isAdmin) return { data: null, error: { message: 'RLS_FORBIDDEN' } };
          for (const nl of db.notificationLogs) {
            if (matchesFilters(nl as unknown as Record<string, unknown>)) {
              Object.assign(nl, patch);
            }
          }
          return { data: null, error: null };
        }

        if (table === 'notifications') {
          for (const n of db.notifications) {
            if (matchesFilters(n as unknown as Record<string, unknown>)) {
              if (!isAdmin && (!isActive || n.user_id !== db.currentUserId)) {
                return { data: null, error: { message: 'RLS_FORBIDDEN' } };
              }
              Object.assign(n, patch);
            }
          }
          return { data: null, error: null };
        }

        return { data: null, error: null };
      }

      if (pendingOp === 'delete') {
        if (table === 'tasks') {
          if (!isAdmin) return { data: null, error: { message: 'RLS_FORBIDDEN' } };
          for (const [id, t] of db.tasks.entries()) {
            if (matchesFilters(t as unknown as Record<string, unknown>)) {
              db.tasks.delete(id);
              db.taskAssignments = db.taskAssignments.filter((a) => a.task_id !== id);
              db.taskLinks = db.taskLinks.filter((l) => l.task_id !== id);
              db.taskAttachments = db.taskAttachments.filter((a) => a.task_id !== id);
            }
          }
          return { data: null, error: null };
        }

        if (table === 'task_links') {
          if (!isAdmin) return { data: null, error: { message: 'RLS_FORBIDDEN' } };
          db.taskLinks = db.taskLinks.filter(
            (l) => !matchesFilters(l as unknown as Record<string, unknown>)
          );
          return { data: null, error: null };
        }

        if (table === 'task_attachments') {
          if (!isAdmin) return { data: null, error: { message: 'RLS_FORBIDDEN' } };
          db.taskAttachments = db.taskAttachments.filter(
            (a) => !matchesFilters(a as unknown as Record<string, unknown>)
          );
          return { data: null, error: null };
        }

        if (table === 'push_subscriptions') {
          db.pushSubscriptions = db.pushSubscriptions.filter((ps) => {
            const matched = matchesFilters(ps as unknown as Record<string, unknown>);
            if (!matched) return true;
            if (!isServiceRole && (!isActive || ps.user_id !== db.currentUserId)) {
              return true;
            }
            return false;
          });
          return { data: null, error: null };
        }

        return { data: null, error: null };
      }

      return { data: null, error: null };
    };

    const builder = {
      select: () => builder,
      insert: (payload: unknown) => {
        pendingOp = 'insert';
        mutationPayload = payload;
        return builder;
      },
      update: (payload: unknown) => {
        pendingOp = 'update';
        mutationPayload = payload;
        return builder;
      },
      upsert: (payload: unknown) => {
        pendingOp = 'upsert';
        mutationPayload = payload;
        return builder;
      },
      delete: () => {
        pendingOp = 'delete';
        return builder;
      },
      eq: (col: string, val: unknown) => {
        filters.push((row) => row[col] === val);
        return builder;
      },
      in: (col: string, vals: unknown[]) => {
        filters.push((row) => vals.includes(row[col]));
        return builder;
      },
      ilike: (col: string, pattern: string) => {
        const needle = pattern.replace(/%/g, '').toLowerCase();
        filters.push((row) => String(row[col] ?? '').toLowerCase().includes(needle));
        return builder;
      },
      order: () => builder,
      range: () => builder,
      limit: () => builder,
      single: () => {
        expectSingle = true;
        return execute();
      },
      maybeSingle: () => {
        expectMaybeSingle = true;
        return execute();
      },
      then: <TResult1 = unknown, TResult2 = never>(
        onfulfilled?:
          | ((value: {
              data: unknown;
              error: { message: string; code?: string } | null;
              count?: number;
            }) => TResult1 | PromiseLike<TResult1>)
          | null,
        onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null
      ) => execute().then(onfulfilled, onrejected),
    };

    return builder;
  }
}
