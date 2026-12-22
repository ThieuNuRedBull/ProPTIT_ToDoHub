import { format, subMonths, startOfMonth, endOfMonth } from 'date-fns';
import { createClient } from '@/lib/supabase/server';
import {
  calculateAttendanceMetrics,
  type AttendanceMetrics,
} from '@/lib/utils/cn';
import type { AccountStatus, Group, Profile, Task, UserRole } from '@/types/database';

export interface AdminOverviewData {
  kpis: {
    totalMembers: number;
    activeMembers: number;
    pendingMembers: number;
    totalTasks: number;
    incompleteTasks: number;
    overdueTasks: number;
    communityCompletionRate: number;
  };
  monthlyChart: { month: string; rate: number; total: number; completed: number }[];
  statusChart: { name: string; value: number; color: string }[];
  groupProgressChart: {
    groupName: string;
    groupTag: string;
    rate: number;
    completed: number;
    assigned: number;
  }[];
  topOnTimeMembers: {
    id: string;
    displayName: string;
    username: string;
    personalTag: string;
    avatarUrl: string | null;
    onTimeCount: number;
    onTimeRate: number;
  }[];
  hasAnyTaskData: boolean;
}

export async function fetchAdminOverviewData(): Promise<AdminOverviewData> {
  const supabase = await createClient();
  const now = new Date();
  const nowMs = now.getTime();

  const [
    { data: profiles },
    { data: tasks },
    { data: groups },
    { data: groupMembers },
    { data: assignments },
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, display_name, username, personal_tag, avatar_url, account_status, role'),
    supabase
      .from('tasks')
      .select('id, title, status, is_archived, deadline, assigned_count, completed_count, created_at'),
    supabase.from('groups').select('id, name, group_tag'),
    supabase.from('group_members').select('group_id, user_id'),
    supabase
      .from('task_assignments')
      .select('task_id, user_id, is_completed, completed_at, is_active')
      .eq('is_active', true),
  ]);

  const allProfiles = profiles ?? [];
  const allTasks = tasks ?? [];
  const allGroups = groups ?? [];
  const allGm = groupMembers ?? [];
  const allAssignments = assignments ?? [];

  const totalMembers = allProfiles.length;
  const activeMembers = allProfiles.filter((p) => p.account_status === 'active').length;
  const pendingMembers = allProfiles.filter((p) => p.account_status === 'pending').length;

  const publishedActiveTasks = allTasks.filter(
    (t) => t.status === 'published' && !t.is_archived
  );
  const totalTasks = allTasks.length;

  let incompleteTasks = 0;
  let overdueTasks = 0;
  let totalAssignedSlots = 0;
  let totalCompletedSlots = 0;

  const taskById = new Map<string, (typeof allTasks)[number]>();
  for (const t of allTasks) {
    taskById.set(t.id, t);
    if (t.status !== 'draft') {
      totalAssignedSlots += t.assigned_count;
      totalCompletedSlots += t.completed_count;
    }
  }

  for (const t of publishedActiveTasks) {
    const isFullyDone = t.assigned_count > 0 && t.completed_count >= t.assigned_count;
    if (!isFullyDone) {
      incompleteTasks += 1;
      if (new Date(t.deadline).getTime() <= nowMs) {
        overdueTasks += 1;
      }
    }
  }

  const communityCompletionRate =
    totalAssignedSlots === 0
      ? 0
      : Math.round((totalCompletedSlots / totalAssignedSlots) * 1000) / 10;

  // 1. Monthly completion rate (last 6 months based on task deadline month)
  const monthlyBuckets = Array.from({ length: 6 }, (_, idx) => {
    const d = subMonths(now, 5 - idx);
    return {
      key: format(d, 'yyyy-MM'),
      label: format(d, 'MM/yyyy'),
      assigned: 0,
      completed: 0,
    };
  });
  const bucketMap = new Map(monthlyBuckets.map((b) => [b.key, b]));

  for (const t of allTasks) {
    if (t.status === 'draft') continue;
    const key = format(new Date(t.deadline), 'yyyy-MM');
    const b = bucketMap.get(key);
    if (b) {
      b.assigned += t.assigned_count;
      b.completed += t.completed_count;
    }
  }

  const monthlyChart = monthlyBuckets.map((b) => ({
    month: b.label,
    total: b.assigned,
    completed: b.completed,
    rate: b.assigned === 0 ? 0 : Math.round((b.completed / b.assigned) * 1000) / 10,
  }));

  // 2. Tasks by status
  const draftCount = allTasks.filter((t) => t.status === 'draft').length;
  const archivedCount = allTasks.filter((t) => t.is_archived || t.status === 'archived').length;
  const activeOnTrackCount = Math.max(0, publishedActiveTasks.length - overdueTasks);

  const statusChart = [
    { name: 'Đang triển khai', value: activeOnTrackCount, color: '#4F46E5' },
    { name: 'Quá hạn', value: overdueTasks, color: '#E11D48' },
    { name: 'Bản nháp', value: draftCount, color: '#F59E0B' },
    { name: 'Lưu trữ', value: archivedCount, color: '#64748B' },
  ].filter((s) => s.value > 0);

  // 3. Group progress
  const assignmentsByUser = new Map<string, (typeof allAssignments)[number][]>();
  for (const a of allAssignments) {
    const arr = assignmentsByUser.get(a.user_id) ?? [];
    arr.push(a);
    assignmentsByUser.set(a.user_id, arr);
  }

  const groupProgressChart = allGroups.map((g) => {
    const memberIds = allGm
      .filter((gm) => gm.group_id === g.id)
      .map((gm) => gm.user_id);

    let assigned = 0;
    let completed = 0;
    for (const uid of memberIds) {
      const uAssigns = assignmentsByUser.get(uid) ?? [];
      assigned += uAssigns.length;
      completed += uAssigns.filter((a) => a.is_completed).length;
    }

    return {
      groupName: g.name,
      groupTag: g.group_tag,
      assigned,
      completed,
      rate: assigned === 0 ? 0 : Math.round((completed / assigned) * 1000) / 10,
    };
  });

  // 4. Top members on-time completion
  const topOnTimeMembers = allProfiles
    .filter((p) => p.account_status === 'active')
    .map((p) => {
      const uAssigns = assignmentsByUser.get(p.id) ?? [];
      const records = uAssigns
        .map((a) => {
          const task = taskById.get(a.task_id);
          if (!task || task.status === 'draft') return null;
          return {
            deadline: task.deadline,
            is_completed: a.is_completed,
            completed_at: a.completed_at,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      let onTimeAny = 0;
      for (const r of records) {
        if (r.is_completed) {
          const dl = new Date(r.deadline).getTime();
          const ca = r.completed_at ? new Date(r.completed_at).getTime() : dl;
          if (ca <= dl) onTimeAny += 1;
        }
      }

      const metrics = calculateAttendanceMetrics(records, now);
      return {
        id: p.id,
        displayName: p.display_name,
        username: p.username,
        personalTag: p.personal_tag ?? `@${p.username}`,
        avatarUrl: p.avatar_url,
        onTimeCount: onTimeAny,
        onTimeRate:
          metrics.deadlineReachedCount > 0
            ? metrics.onTimeCompletionRate
            : metrics.completionRate,
      };
    })
    .filter((m) => m.onTimeCount > 0)
    .sort((a, b) => b.onTimeCount - a.onTimeCount || b.onTimeRate - a.onTimeRate)
    .slice(0, 6);

  return {
    kpis: {
      totalMembers,
      activeMembers,
      pendingMembers,
      totalTasks,
      incompleteTasks,
      overdueTasks,
      communityCompletionRate,
    },
    monthlyChart,
    statusChart,
    groupProgressChart,
    topOnTimeMembers,
    hasAnyTaskData: allTasks.length > 0,
  };
}

export interface AdminMemberRow extends Profile {
  groups: { id: string; name: string; group_tag: string }[];
  assignedCount: number;
  completedCount: number;
  completionRate: number;
  recentHistory: {
    taskId: string;
    title: string;
    deadline: string;
    isCompleted: boolean;
    completedAt: string | null;
  }[];
}

export async function fetchAdminMembersPage(params: {
  q?: string;
  status?: AccountStatus | 'all';
  role?: UserRole | 'all';
  groupId?: string;
  page?: number;
  pageSize?: number;
}): Promise<{
  members: AdminMemberRow[];
  allGroups: Group[];
  totalCount: number;
  page: number;
  pageSize: number;
}> {
  const supabase = await createClient();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, params.pageSize ?? 15));

  const [
    { data: profilesData },
    { data: groupsData },
    { data: gmData },
    { data: assignmentsData },
    { data: tasksData },
  ] = await Promise.all([
    supabase.from('profiles').select('*').order('created_at', { ascending: false }),
    supabase.from('groups').select('*').order('name', { ascending: true }),
    supabase.from('group_members').select('group_id, user_id'),
    supabase
      .from('task_assignments')
      .select('task_id, user_id, is_completed, completed_at, is_active')
      .eq('is_active', true),
    supabase.from('tasks').select('id, title, deadline, status'),
  ]);

  const allGroups = groupsData ?? [];
  const groupById = new Map(allGroups.map((g) => [g.id, g]));
  const taskById = new Map((tasksData ?? []).map((t) => [t.id, t]));

  const groupsByUser = new Map<string, { id: string; name: string; group_tag: string }[]>();
  for (const gm of gmData ?? []) {
    const g = groupById.get(gm.group_id);
    if (!g) continue;
    const arr = groupsByUser.get(gm.user_id) ?? [];
    arr.push({ id: g.id, name: g.name, group_tag: g.group_tag });
    groupsByUser.set(gm.user_id, arr);
  }

  const assignsByUser = new Map<string, NonNullable<typeof assignmentsData>>();
  for (const a of assignmentsData ?? []) {
    const arr = assignsByUser.get(a.user_id) ?? [];
    arr.push(a);
    assignsByUser.set(a.user_id, arr);
  }

  const qNorm = (params.q ?? '').trim().toLowerCase();

  const filteredProfiles = (profilesData ?? []).filter((p) => {
    if (params.status && params.status !== 'all' && p.account_status !== params.status) {
      return false;
    }
    if (params.role && params.role !== 'all' && p.role !== params.role) {
      return false;
    }
    if (params.groupId && params.groupId !== 'all') {
      const uGroups = groupsByUser.get(p.id) ?? [];
      if (!uGroups.some((g) => g.id === params.groupId)) return false;
    }
    if (qNorm) {
      const hay = `${p.display_name} ${p.username} ${p.email} ${p.personal_tag ?? ''}`.toLowerCase();
      if (!hay.includes(qNorm)) return false;
    }
    return true;
  });

  const totalCount = filteredProfiles.length;
  const offset = (page - 1) * pageSize;
  const pageProfiles = filteredProfiles.slice(offset, offset + pageSize);

  const members: AdminMemberRow[] = pageProfiles.map((p) => {
    const uAssigns = (assignsByUser.get(p.id) ?? []).filter((a) => {
      const t = taskById.get(a.task_id);
      return Boolean(t && t.status !== 'draft');
    });
    const assignedCount = uAssigns.length;
    const completedCount = uAssigns.filter((a) => a.is_completed).length;
    const completionRate =
      assignedCount === 0 ? 0 : Math.round((completedCount / assignedCount) * 1000) / 10;

    const recentHistory = uAssigns
      .map((a) => {
        const t = taskById.get(a.task_id)!;
        return {
          taskId: a.task_id,
          title: t.title,
          deadline: t.deadline,
          isCompleted: a.is_completed,
          completedAt: a.completed_at,
        };
      })
      .sort((x, y) => new Date(y.deadline).getTime() - new Date(x.deadline).getTime())
      .slice(0, 15);

    return {
      ...p,
      groups: groupsByUser.get(p.id) ?? [],
      assignedCount,
      completedCount,
      completionRate,
      recentHistory,
    };
  });

  return {
    members,
    allGroups,
    totalCount,
    page,
    pageSize,
  };
}

export interface AttendanceMemberStatRow {
  id: string;
  displayName: string;
  username: string;
  personalTag: string;
  email: string;
  avatarUrl: string | null;
  groupNames: string[];
  metrics: AttendanceMetrics;
}

export async function fetchAttendanceStatistics(params: {
  month?: string; // 'YYYY-MM' or 'all'
  groupId?: string;
  q?: string;
}): Promise<{
  rows: AttendanceMemberStatRow[];
  groups: Group[];
  selectedMonth: string;
}> {
  const supabase = await createClient();
  const now = new Date();
  const selectedMonth = params.month ?? format(now, 'yyyy-MM');

  let rangeStartMs: number | null = null;
  let rangeEndMs: number | null = null;
  if (selectedMonth !== 'all' && /^\d{4}-\d{2}$/.test(selectedMonth)) {
    const baseDate = new Date(`${selectedMonth}-01T00:00:00+07:00`);
    rangeStartMs = startOfMonth(baseDate).getTime();
    rangeEndMs = endOfMonth(baseDate).getTime();
  }

  const [
    { data: profilesData },
    { data: groupsData },
    { data: gmData },
    { data: tasksData },
    { data: assignmentsData },
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select('*')
      .eq('account_status', 'active')
      .order('display_name', { ascending: true }),
    supabase.from('groups').select('*').order('name', { ascending: true }),
    supabase.from('group_members').select('group_id, user_id'),
    supabase.from('tasks').select('id, deadline, status'),
    supabase
      .from('task_assignments')
      .select('task_id, user_id, is_completed, completed_at, is_active')
      .eq('is_active', true),
  ]);

  const groups = groupsData ?? [];
  const groupById = new Map(groups.map((g) => [g.id, g]));
  const userGroupIds = new Map<string, string[]>();
  const userGroupNames = new Map<string, string[]>();

  for (const gm of gmData ?? []) {
    const g = groupById.get(gm.group_id);
    if (!g) continue;
    userGroupIds.set(gm.user_id, [...(userGroupIds.get(gm.user_id) ?? []), g.id]);
    userGroupNames.set(gm.user_id, [...(userGroupNames.get(gm.user_id) ?? []), g.name]);
  }

  const validTaskDeadline = new Map<string, string>();
  for (const t of tasksData ?? []) {
    if (t.status === 'draft') continue;
    const dlMs = new Date(t.deadline).getTime();
    if (rangeStartMs !== null && rangeEndMs !== null) {
      if (dlMs < rangeStartMs || dlMs > rangeEndMs) continue;
    }
    validTaskDeadline.set(t.id, t.deadline);
  }

  const recordsByUser = new Map<
    string,
    { deadline: string; is_completed: boolean; completed_at: string | null }[]
  >();
  for (const a of assignmentsData ?? []) {
    const dl = validTaskDeadline.get(a.task_id);
    if (!dl) continue;
    const arr = recordsByUser.get(a.user_id) ?? [];
    arr.push({
      deadline: dl,
      is_completed: a.is_completed,
      completed_at: a.completed_at,
    });
    recordsByUser.set(a.user_id, arr);
  }

  const qNorm = (params.q ?? '').trim().toLowerCase();

  const rows: AttendanceMemberStatRow[] = (profilesData ?? [])
    .filter((p) => {
      if (params.groupId && params.groupId !== 'all') {
        const gIds = userGroupIds.get(p.id) ?? [];
        if (!gIds.includes(params.groupId)) return false;
      }
      if (qNorm) {
        const hay = `${p.display_name} ${p.username} ${p.email}`.toLowerCase();
        if (!hay.includes(qNorm)) return false;
      }
      return true;
    })
    .map((p) => ({
      id: p.id,
      displayName: p.display_name,
      username: p.username,
      personalTag: p.personal_tag ?? `@${p.username}`,
      email: p.email,
      avatarUrl: p.avatar_url,
      groupNames: userGroupNames.get(p.id) ?? [],
      metrics: calculateAttendanceMetrics(recordsByUser.get(p.id) ?? [], now),
    }));

  return {
    rows,
    groups,
    selectedMonth,
  };
}

export async function fetchAdminTasksList(params: {
  q?: string;
  status?: Task['status'] | 'all';
  page?: number;
  pageSize?: number;
}): Promise<{
  tasks: Task[];
  totalCount: number;
  page: number;
  pageSize: number;
}> {
  const supabase = await createClient();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, params.pageSize ?? 15));

  let query = supabase
    .from('tasks')
    .select('*', { count: 'exact' })
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false });

  if (params.status && params.status !== 'all') {
    query = query.eq('status', params.status);
  }

  if (params.q && params.q.trim()) {
    const term = params.q.trim().replace(/[%_]/g, '');
    query = query.ilike('title', `%${term}%`);
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const { data, count } = await query.range(from, to);

  return {
    tasks: data ?? [],
    totalCount: count ?? 0,
    page,
    pageSize,
  };
}
