import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * 망고투어 통합관리 ERP 공유 Supabase 연결 설정
 * - 방문자 통계(visitor_stats) 및 고객 이동 경로(visitor_journeys) 기록 전용 클라이언트
 */
export const ERP_SUPABASE_URL = 'https://pmadzvwquvguplghsona.supabase.co';
export const ERP_SUPABASE_ANON_KEY = '여기에_ANON_PUBLIC_KEY_입력';

const ANON_KEY_PLACEHOLDER = '여기에_ANON_PUBLIC_KEY_입력';
const ERP_CLIENT_SINGLETON_KEY = '__MANGO_ERP_ANALYTICS_SUPABASE_CLIENT__';

interface ErpClientStore {
  client: SupabaseClient | null;
  url: string;
  anonKey: string;
}

let hasWarnedMissingErpKey = false;

const getErpClientStore = (): ErpClientStore => {
  const g = globalThis as Record<string, unknown>;
  if (!g[ERP_CLIENT_SINGLETON_KEY]) {
    g[ERP_CLIENT_SINGLETON_KEY] = {
      client: null,
      url: '',
      anonKey: '',
    } as ErpClientStore;
  }
  return g[ERP_CLIENT_SINGLETON_KEY] as ErpClientStore;
};

export const resolveErpSupabaseCredentials = (): { url: string; anonKey: string } => {
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;

  const envErpUrl = (env?.VITE_ERP_SUPABASE_URL || '').trim();
  const url = envErpUrl || ERP_SUPABASE_URL;

  const inlineKey = (ERP_SUPABASE_ANON_KEY || '').trim();
  const validInlineKey = inlineKey && inlineKey !== ANON_KEY_PLACEHOLDER ? inlineKey : '';
  const envErpKey = (env?.VITE_ERP_SUPABASE_ANON_KEY || '').trim();

  let localErpKey = '';
  let localSbUrl = '';
  let localSbKey = '';
  try {
    if (typeof localStorage !== 'undefined') {
      localErpKey = (localStorage.getItem('erp_sb_anon_key') || '').trim();
      localSbUrl = (localStorage.getItem('sb_url') || '').trim();
      localSbKey = (localStorage.getItem('sb_anon_key') || '').trim();
    }
  } catch {
    // ignore storage restriction
  }

  const envMainUrl = (env?.VITE_SUPABASE_URL || '').trim();
  const envMainKey = (env?.VITE_SUPABASE_ANON_KEY || '').trim();
  const localMatchingKey =
    localSbUrl.includes('pmadzvwquvguplghsona.supabase.co') && localSbKey ? localSbKey : '';
  const envMatchingKey =
    (!envMainUrl || envMainUrl.includes('pmadzvwquvguplghsona.supabase.co')) && envMainKey
      ? envMainKey
      : '';

  const anonKey =
    validInlineKey ||
    envErpKey ||
    localErpKey ||
    localMatchingKey ||
    envMatchingKey ||
    '';

  return { url, anonKey };
};

export const isErpSupabaseConfigured = (): boolean => {
  const { url, anonKey } = resolveErpSupabaseCredentials();
  return Boolean(url && anonKey && url.startsWith('https://'));
};

export const getErpSupabaseClient = (): SupabaseClient | null => {
  const { url, anonKey } = resolveErpSupabaseCredentials();
  if (!url || !anonKey || !url.startsWith('https://')) {
    if (!hasWarnedMissingErpKey && typeof console !== 'undefined') {
      hasWarnedMissingErpKey = true;
      console.warn(
        '[ERP Supabase] VITE_ERP_SUPABASE_ANON_KEY가 설정되지 않아 ERP 방문자 통계/이동 경로 전송이 대기 중입니다.',
        { url }
      );
    }
    return null;
  }

  const store = getErpClientStore();
  if (store.client && store.url === url && store.anonKey === anonKey) {
    return store.client;
  }

  try {
    const client = createClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    store.client = client;
    store.url = url;
    store.anonKey = anonKey;
    return client;
  } catch (err) {
    console.error('[ERP Supabase] 전용 클라이언트 초기화 실패:', err);
    return null;
  }
};
