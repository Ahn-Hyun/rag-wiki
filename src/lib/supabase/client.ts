'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let browserClient: SupabaseClient | null = null;

/**
 * 브라우저 전용 Supabase 클라이언트(SSO/OAuth용).
 * 환경변수가 없으면 즉시 에러를 던져 초기 설정 실수를 빠르게 발견한다.
 */
export function getSupabaseBrowserClient() {
  if (browserClient) return browserClient;
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Supabase 환경변수(NEXT_PUBLIC_SUPABASE_URL/ANON_KEY)가 필요합니다.');
  }
  browserClient = createBrowserClient(supabaseUrl, supabaseAnonKey);
  return browserClient;
}

