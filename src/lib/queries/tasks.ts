import { createClient } from '@/lib/supabase/server';
import type {
  Group,
  Task,
  TaskAssignment,
  TaskAttachmentWithUrl,
  TaskFeedItem,
  TaskLink,
} from '@/types/database';

export type FeedTab = 'all' | 'todo' | 'due_soon' | 'completed' | 'overdue';

export interface TaskFeedFilterParams {
  tab?: FeedTab;
  q?: string;
  priority?: string;
  groupId?: string;
  createdRange?: 'all' | '7d' | '30d';
  page?: number;
  pageSize?: number;
}

export interface MemberKpiStats {
  totalAssigned: number;
  incomplete: number;
  dueSoon: number;
  completed: number;
  overdue: number;
}

async function signAttachmentsBatch(
  supabase: Awaited<ReturnType<typeof createClient>>,
  attachments: TaskAttachmentWithUrl[]
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (attachments.length === 0) return map;

  const uniquePaths = Array.from(new Set(attachments.map((a) => a.storage_path)));
  const { data } = await supabase.storage
    .from('task-attachments')
    .createSignedUrls(uniquePaths, 3600);

  if (data) {
    for (const row of data) {
      if (row.path && row.signedUrl) {
        map.set(row.path, row.signedUrl);
      }
    }
  }
  return map;
}

export async function fetchMemberDashboardAndFeed(
  userId: string,
  params: TaskFeedFilterParams = {}
): Promise<{
  stats: MemberKpiStats;
  items: TaskFeedItem[];
  groups: Group[];
  totalFiltered: number;
  page: number;
  pageSize: number;
}> {
  const supabase = await createClient();
  const tab: FeedTab = params.tab ?? 'all';
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(30, Math.max(5, params.pageSize ?? 12));

  // Fetch user's active assignments + visible published tasks + available groups in parallel
  const [{ data: myAssignments }, { data: groupsData }] = await Promise.all([
    supabase
      .from('task_assignments')
      .select('*')
      .eq('user_id', userId)
      .eq('is_active', true),
    supabase.from('groups').select('*').order('name', { ascending: true }),
  ]);

  const assignmentByTask = new Map<string, TaskAssignment>();
  for (const a of myAssignments ?? []) {
    assignmentByTask.set(a.task_id, a);
  }

  const assignedTaskIds = Array.from(assignmentByTask.keys());
  if (assignedTaskIds.length === 0) {
    return {
      stats: {
        totalAssigned: 0,
        incomplete: 0,
        dueSoon: 0,
        completed: 0,
        overdue: 0,
      },
      items: [],
      groups: groupsData ?? [],
      totalFiltered: 0,
      page,
      pageSize,
    };
  }

  const { data: rawTasks } = await supabase
    .from('tasks')
    .select('*')
    .in('id', assignedTaskIds)
    .eq('status', 'published')
    .eq('is_archived', false)
    .order('is_pinned', { ascending: false })
    .order('deadline', { ascending: true })
    .order('created_at', { ascending: false });

  const allAssignedTasks: Task[] = rawTasks ?? [];
  const nowMs = Date.now();
  const dueSoonWindowMs = 48 * 60 * 60 * 1000;

  // Compute exact 4 KPI stats + overdue counter across all assigned active tasks
  const stats: MemberKpiStats = {
    totalAssigned: allAssignedTasks.length,
    incomplete: 0,
    dueSoon: 0,
    completed: 0,
    overdue: 0,
  };

  for (const t of allAssignedTasks) {
    const myA = assignmentByTask.get(t.id);
    const isComp = Boolean(myA?.is_completed);
    const dlMs = new Date(t.deadline).getTime();
    if (isComp) {
      stats.completed += 1;
    } else {
      stats.incomplete += 1;
      if (dlMs <= nowMs) {
        stats.overdue += 1;
      } else if (dlMs - nowMs <= dueSoonWindowMs) {
        stats.dueSoon += 1;
      }
    }
  }

  // Filter according to tab & search/filter controls
  const qNorm = (params.q ?? '').trim().toLowerCase();
  const createdCutoffMs =
    params.createdRange === '7d'
      ? nowMs - 7 * 86_400_000
      : params.createdRange === '30d'
        ? nowMs - 30 * 86_400_000
        : 0;

  const filtered = allAssignedTasks.filter((t) => {
    const myA = assignmentByTask.get(t.id);
    const isComp = Boolean(myA?.is_completed);
    const dlMs = new Date(t.deadline).getTime();

    if (tab === 'todo' && isComp) return false;
    if (tab === 'completed' && !isComp) return false;
    if (tab === 'overdue' && (isComp || dlMs > nowMs)) return false;
    if (tab === 'due_soon' && (isComp || dlMs <= nowMs || dlMs - nowMs > dueSoonWindowMs)) {
      return false;
    }

    if (params.priority && params.priority !== 'all' && t.priority !== params.priority) {
      return false;
    }

    if (params.groupId && params.groupId !== 'all') {
      if (!t.assign_all && !t.selected_group_ids.includes(params.groupId)) {
        return false;
      }
    }

    if (createdCutoffMs > 0 && new Date(t.created_at).getTime() < createdCutoffMs) {
      return false;
    }

    if (qNorm) {
      const haystack = `${t.title} ${t.description_text} ${t.display_tags.join(' ')}`.toLowerCase();
      if (!haystack.includes(qNorm)) return false;
    }

    return true;
  });

  const totalFiltered = filtered.length;
  const offset = (page - 1) * pageSize;
  const pageTasks = filtered.slice(offset, offset + pageSize);
  const pageTaskIds = pageTasks.map((t) => t.id);

  if (pageTaskIds.length === 0) {
    return {
      stats,
      items: [],
      groups: groupsData ?? [],
      totalFiltered,
      page,
      pageSize,
    };
  }

  // Batch fetch links & attachments for current page only (0 N+1 queries)
  const [{ data: linksData }, { data: attachmentsData }] = await Promise.all([
    supabase
      .from('task_links')
      .select('*')
      .in('task_id', pageTaskIds)
      .order('sort_order', { ascending: true }),
    supabase
      .from('task_attachments')
      .select('*')
      .in('task_id', pageTaskIds)
      .order('created_at', { ascending: true }),
  ]);

  const signedMap = await signAttachmentsBatch(supabase, attachmentsData ?? []);

  const linksByTask = new Map<string, TaskLink[]>();
  for (const l of linksData ?? []) {
    const arr = linksByTask.get(l.task_id) ?? [];
    arr.push(l);
    linksByTask.set(l.task_id, arr);
  }

  const attachmentsByTask = new Map<string, TaskAttachmentWithUrl[]>();
  for (const att of attachmentsData ?? []) {
    const arr = attachmentsByTask.get(att.task_id) ?? [];
    arr.push({
      ...att,
      signed_url: signedMap.get(att.storage_path) ?? null,
    });
    attachmentsByTask.set(att.task_id, arr);
  }

  const items: TaskFeedItem[] = pageTasks.map((t) => ({
    ...t,
    my_assignment: assignmentByTask.get(t.id) ?? null,
    links: linksByTask.get(t.id) ?? [],
    attachments: attachmentsByTask.get(t.id) ?? [],
  }));

  return {
    stats,
    items,
    groups: groupsData ?? [],
    totalFiltered,
    page,
    pageSize,
  };
}

export async function fetchTaskDetailById(
  taskId: string,
  userId: string
): Promise<TaskFeedItem | null> {
  const supabase = await createClient();

  // RLS automatically blocks Members from reading unassigned tasks
  const { data: task, error } = await supabase
    .from('tasks')
    .select('*')
    .eq('id', taskId)
    .single();

  if (error || !task) {
    return null;
  }

  const [{ data: myAssignment }, { data: links }, { data: attachments }] =
    await Promise.all([
      supabase
        .from('task_assignments')
        .select('*')
        .eq('task_id', taskId)
        .eq('user_id', userId)
        .eq('is_active', true)
        .maybeSingle(),
      supabase
        .from('task_links')
        .select('*')
        .eq('task_id', taskId)
        .order('sort_order', { ascending: true }),
      supabase
        .from('task_attachments')
        .select('*')
        .eq('task_id', taskId)
        .order('created_at', { ascending: true }),
    ]);

  const signedMap = await signAttachmentsBatch(supabase, attachments ?? []);

  return {
    ...task,
    my_assignment: myAssignment ?? null,
    links: links ?? [],
    attachments: (attachments ?? []).map((a) => ({
      ...a,
      signed_url: signedMap.get(a.storage_path) ?? null,
    })),
  };
}

export interface CalendarTaskEntry {
  id: string;
  title: string;
  deadline: string;
  priority: Task['priority'];
  isCompleted: boolean;
  displayTags: string[];
}

export async function fetchUserCalendarTasks(
  userId: string
): Promise<CalendarTaskEntry[]> {
  const supabase = await createClient();

  const { data: assignments } = await supabase
    .from('task_assignments')
    .select('task_id, is_completed')
    .eq('user_id', userId)
    .eq('is_active', true);

  if (!assignments || assignments.length === 0) {
    return [];
  }

  const compMap = new Map<string, boolean>();
  for (const a of assignments) {
    compMap.set(a.task_id, a.is_completed);
  }

  const { data: tasks } = await supabase
    .from('tasks')
    .select('id, title, deadline, priority, display_tags, status, is_archived')
    .in('id', Array.from(compMap.keys()))
    .eq('status', 'published')
    .eq('is_archived', false)
    .order('deadline', { ascending: true });

  return (tasks ?? []).map((t) => ({
    id: t.id,
    title: t.title,
    deadline: t.deadline,
    priority: t.priority,
    isCompleted: Boolean(compMap.get(t.id)),
    displayTags: t.display_tags,
  }));
}
