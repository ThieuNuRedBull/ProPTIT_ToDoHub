import { createServerClient } from '@supabase/ssr';
import { createClient as createSupabaseJsClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import type { Database } from '@/types/database';
import { getSupabasePublicEnv, getSupabaseServiceRoleKey } from './env';

export async function createClient() {
  const cookieStore = await cookies();
  const { url, publishableKey } = getSupabasePublicEnv();

  return createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Bỏ qua khi setAll được gọi từ Server Component; Proxy đã xử lý làm mới phiên.
        }
      },
    },
  });
}

/**
 * Server-only Supabase Admin Client (Service Role).
 * CHỈ dùng trong Cron Job hoặc tác vụ hệ thống phía server; KHÔNG BAO GIỜ import ở client.
 */
export function createServiceRoleClient() {
  const { url } = getSupabasePublicEnv();
  const serviceKey = getSupabaseServiceRoleKey();
  if (!serviceKey) {
    return null;
  }

  return createSupabaseJsClient<Database>(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
