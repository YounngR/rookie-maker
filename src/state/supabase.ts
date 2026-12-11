/* Supabase 클라이언트는 여기서만 만든다.
   환경 변수가 없으면 null → 게임은 localStorage만으로 돈다.
   여기에는 공개용(publishable) 키만 쓴다. secret / service_role 키는 절대 넣지 않는다. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { PREFIX } from './save';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: PREFIX + 'rm-auth' },
      })
    : null;

/** 로그인돼 있지 않으면 익명으로 로그인. 실패하면 null (오프라인으로 계속) */
export async function ensureUser(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session.user.id;
  const r = await supabase.auth.signInAnonymously();
  if (r.error || !r.data.user) throw r.error || new Error('익명 로그인 실패');
  return r.data.user.id;
}
